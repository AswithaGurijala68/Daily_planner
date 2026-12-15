import type { RowDataPacket } from 'mysql2/promise';
import { v4 as uuidv4 } from 'uuid';
import webpush from 'web-push';
import { pool } from '../config/db.js';
import { env } from '../config/env.js';
import { getNowInTimezone, isTimeInQuietHours, timeToMinutes } from '../utils/dateUtils.js';
import { getExpandedTasksInRange, type ExpandedTaskOccurrence } from './recurrenceService.js';

interface VapidKeys {
  publicKey: string;
  privateKey: string;
}

interface NotifPrefRow extends RowDataPacket {
  user_id: string;
  browser_enabled: number;
  push_enabled: number;
  remind_before_session: number;
  remind_before_minutes: number;
  remind_on_start: number;
  remind_on_ending: number;
  remind_ending_minutes: number;
  remind_on_end: number;
  remind_next_session: number;
  lunch_reminders: number;
  break_reminders: number;
  daily_celebration_enabled: number;
  sound_enabled: number;
  quiet_hours_enabled: number;
  quiet_hours_start: string;
  quiet_hours_end: string;
  timezone: string;
}

interface PushSubRow extends RowDataPacket {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

let cachedVapidKeys: VapidKeys | null = null;
let schedulerTimer: NodeJS.Timeout | null = null;

export async function ensureVapidKeys(): Promise<VapidKeys> {
  if (cachedVapidKeys) return cachedVapidKeys;

  if (env.vapidPublicKey && env.vapidPrivateKey) {
    const envKeys: VapidKeys = {
      publicKey: env.vapidPublicKey,
      privateKey: env.vapidPrivateKey,
    };
    cachedVapidKeys = envKeys;
    webpush.setVapidDetails(env.vapidSubject, envKeys.publicKey, envKeys.privateKey);
    return envKeys;
  }

  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT config_key, config_value FROM system_config WHERE config_key IN ('vapid_public_key', 'vapid_private_key')`,
  );

  const map = new Map<string, string>(
    rows.map((r) => [String(r.config_key), String(r.config_value)]),
  );
  const existingPublicKey = map.get('vapid_public_key');
  const existingPrivateKey = map.get('vapid_private_key');

  let resolvedKeys: VapidKeys;
  if (existingPublicKey && existingPrivateKey) {
    resolvedKeys = {
      publicKey: existingPublicKey,
      privateKey: existingPrivateKey,
    };
  } else {
    const generated = webpush.generateVAPIDKeys();
    resolvedKeys = {
      publicKey: generated.publicKey,
      privateKey: generated.privateKey,
    };
    await pool.query(
      `INSERT INTO system_config (config_key, config_value) VALUES ('vapid_public_key', ?), ('vapid_private_key', ?)
       ON DUPLICATE KEY UPDATE config_value = VALUES(config_value)`,
      [resolvedKeys.publicKey, resolvedKeys.privateKey],
    );
    console.log('[web-push] Generated and persisted VAPID keys in MySQL');
  }

  cachedVapidKeys = resolvedKeys;
  webpush.setVapidDetails(env.vapidSubject, resolvedKeys.publicKey, resolvedKeys.privateKey);
  return resolvedKeys;
}

function buildReminderCopy(
  type: 'before_start' | 'session_start' | 'session_ending' | 'session_end' | 'next_session',
  task: ExpandedTaskOccurrence,
  minutesValue?: number,
): { title: string; body: string } {
  const kind = task.sessionKind;
  if (kind === 'lunch') {
    if (type === 'before_start') {
      return {
        title: 'Doraemon Lunch Reminder',
        body: `Lunch (${task.title}) starts in ${minutesValue ?? task.reminderMinutesBefore} minutes!`,
      };
    }
    if (type === 'session_start') {
      return {
        title: "It's time for your lunch!",
        body: "It's time for your lunch! Take rest and recharge! 😋",
      };
    }
    if (type === 'session_ending') {
      return {
        title: 'Lunch wrapping up soon',
        body: `${minutesValue ?? 10} minutes left for lunch. Get ready to ease back in!`,
      };
    }
    return {
      title: 'Lunch break finished',
      body: 'Hope you enjoyed your meal! Ready for your next session.',
    };
  }

  if (kind === 'break') {
    if (type === 'before_start') {
      return {
        title: 'Upcoming Break',
        body: `Doraemon says: ${task.title} starts in ${minutesValue ?? task.reminderMinutesBefore} minutes.`,
      };
    }
    if (type === 'session_start') {
      return {
        title: 'Break Time!',
        body: 'Doraemon says: Take a small break. Your brain deserves some rest! 💙',
      };
    }
    if (type === 'session_ending') {
      return {
        title: 'Break ending soon',
        body: 'Time to stretch and refresh yourself! Break wraps up soon.',
      };
    }
    return {
      title: 'Break completed!',
      body: 'Break time finished! Come back with fresh energy!',
    };
  }

  // Standard study/work task
  switch (type) {
    case 'before_start':
      return {
        title: `Upcoming: ${task.title}`,
        body: `Doraemon says: Your ${task.title} session starts in ${minutesValue ?? task.reminderMinutesBefore} minutes! 💙`,
      };
    case 'session_start':
      return {
        title: `Time to focus: ${task.title}`,
        body: `Time to focus! Your ${task.title} session starts now.`,
      };
    case 'session_ending':
      return {
        title: `Almost done: ${task.title}`,
        body: `Only ${minutesValue ?? 10} minutes left for ${task.title}! Keep going!`,
      };
    case 'session_end':
      return {
        title: `Session completed: ${task.title}`,
        body: `Session completed! Great job finishing ${task.title}! 🎉`,
      };
    case 'next_session':
      return {
        title: `Next session starting: ${task.title}`,
        body: `Next up now: ${task.title} (${task.startTime} – ${task.endTime}).`,
      };
  }
}

export interface EvaluatedReminder {
  taskId: string;
  occurrenceDate: string;
  type: 'before_start' | 'session_start' | 'session_ending' | 'session_end' | 'next_session';
  scheduleSignature: string;
  title: string;
  body: string;
  sessionKind: 'work' | 'lunch' | 'break';
}

export function evaluateDueRemindersForDay(
  tasks: ExpandedTaskOccurrence[],
  prefs: NotifPrefRow,
  currentMinutes: number,
  todayStr: string,
): EvaluatedReminder[] {
  if (prefs.quiet_hours_enabled) {
    if (isTimeInQuietHours(currentMinutes, prefs.quiet_hours_start, prefs.quiet_hours_end)) {
      return [];
    }
  }

  const due: EvaluatedReminder[] = [];

  for (let i = 0; i < tasks.length; i += 1) {
    const task = tasks[i];
    if (task.occurrenceDate !== todayStr) continue;
    if (task.completed) continue;
    if (!task.reminderEnabled) continue;
    if (task.sessionKind === 'lunch' && !prefs.lunch_reminders) continue;
    if (task.sessionKind === 'break' && !prefs.break_reminders) continue;

    const startMin = timeToMinutes(task.startTime);
    const endMin = timeToMinutes(task.endTime);
    const duration = endMin - startMin;
    const signature = `${task.startTime}-${task.endTime}`;

    const beforeMin = task.reminderMinutesBefore ?? prefs.remind_before_minutes ?? 5;
    if (prefs.remind_before_session && beforeMin > 0) {
      const triggerAt = startMin - beforeMin;
      if (currentMinutes >= triggerAt && currentMinutes < startMin && currentMinutes - triggerAt <= 2) {
        const copy = buildReminderCopy('before_start', task, beforeMin);
        due.push({
          taskId: task.taskId,
          occurrenceDate: todayStr,
          type: 'before_start',
          scheduleSignature: signature,
          ...copy,
          sessionKind: task.sessionKind,
        });
      }
    }

    if (prefs.remind_on_start) {
      if (currentMinutes >= startMin && currentMinutes - startMin <= 1) {
        const prevTask = i > 0 ? tasks[i - 1] : null;
        const isBackToBack = prevTask && timeToMinutes(prevTask.endTime) === startMin;
        const notifType = isBackToBack && prefs.remind_next_session ? 'next_session' : 'session_start';
        const copy = buildReminderCopy(notifType, task);
        due.push({
          taskId: task.taskId,
          occurrenceDate: todayStr,
          type: notifType,
          scheduleSignature: signature,
          ...copy,
          sessionKind: task.sessionKind,
        });
      }
    }

    const endingOffset = prefs.remind_ending_minutes || 10;
    if (prefs.remind_on_ending && duration >= endingOffset + 5) {
      const endingAt = endMin - endingOffset;
      if (currentMinutes >= endingAt && currentMinutes < endMin && currentMinutes - endingAt <= 1) {
        const copy = buildReminderCopy('session_ending', task, endingOffset);
        due.push({
          taskId: task.taskId,
          occurrenceDate: todayStr,
          type: 'session_ending',
          scheduleSignature: signature,
          ...copy,
          sessionKind: task.sessionKind,
        });
      }
    }

    if (prefs.remind_on_end) {
      if (currentMinutes >= endMin && currentMinutes - endMin <= 2) {
        const copy = buildReminderCopy('session_end', task);
        due.push({
          taskId: task.taskId,
          occurrenceDate: todayStr,
          type: 'session_end',
          scheduleSignature: signature,
          ...copy,
          sessionKind: task.sessionKind,
        });
      }
    }
  }

  return due;
}

async function claimNotificationSlot(
  userId: string,
  reminder: EvaluatedReminder,
): Promise<boolean> {
  try {
    await pool.query(
      `INSERT INTO sent_notifications (id, user_id, task_id, occurrence_date, notification_type, schedule_signature)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        uuidv4(),
        userId,
        reminder.taskId,
        reminder.occurrenceDate,
        reminder.type,
        reminder.scheduleSignature,
      ],
    );
    return true;
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === 'ER_DUP_ENTRY') {
      return false;
    }
    throw err;
  }
}

export interface EvaluatedPersonalReminder {
  personalTaskId: string;
  dueDate: string;
  reminderTime: string;
  reminderSignature: string;
  title: string;
  body: string;
}

interface PersonalDueRow extends RowDataPacket {
  id: string;
  title: string;
  description: string | null;
  due_date: string;
  reminder_time: string;
}

export async function evaluatePersonalDueReminders(
  userId: string,
  prefs: NotifPrefRow,
  currentMinutes: number,
  todayStr: string,
): Promise<EvaluatedPersonalReminder[]> {
  if (prefs.quiet_hours_enabled) {
    if (isTimeInQuietHours(currentMinutes, prefs.quiet_hours_start, prefs.quiet_hours_end)) {
      return [];
    }
  }

  const [rows] = await pool.query<PersonalDueRow[]>(
    `SELECT id, title, description, due_date, reminder_time
     FROM personal_tasks
     WHERE user_id = ? AND status = 'pending' AND reminder_enabled = TRUE AND due_date = ?`,
    [userId, todayStr],
  );

  const due: EvaluatedPersonalReminder[] = [];
  for (const row of rows) {
    const remTime = row.reminder_time.slice(0, 5);
    const remMin = timeToMinutes(remTime);
    if (currentMinutes >= remMin && currentMinutes - remMin <= 3) {
      due.push({
        personalTaskId: row.id,
        dueDate: row.due_date,
        reminderTime: remTime,
        reminderSignature: `${row.due_date}_${remTime}`,
        title: `Personal Reminder: ${row.title}`,
        body: row.description
          ? `${row.description} — MissPravs & Doraemon`
          : `Reminder for "${row.title}" at ${remTime} 💙`,
      });
    }
  }

  return due;
}

async function claimPersonalNotificationSlot(
  userId: string,
  reminder: EvaluatedPersonalReminder,
): Promise<boolean> {
  try {
    await pool.query(
      `INSERT INTO personal_sent_notifications (id, user_id, personal_task_id, reminder_signature)
       VALUES (?, ?, ?, ?)`,
      [uuidv4(), userId, reminder.personalTaskId, reminder.reminderSignature],
    );
    return true;
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === 'ER_DUP_ENTRY') {
      return false;
    }
    throw err;
  }
}

export async function dispatchPushToUser(
  userId: string,
  payload: {
    title: string;
    body: string;
    tag: string;
    url?: string;
    kind?: 'scheduled' | 'personal';
    personalTaskId?: string;
    actions?: Array<{ action: string; title: string }>;
  },
): Promise<{ sent: number; failed: number }> {
  await ensureVapidKeys();
  const [subs] = await pool.query<PushSubRow[]>(
    `SELECT id, user_id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ?`,
    [userId],
  );

  let sent = 0;
  let failed = 0;

  for (const sub of subs) {
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        },
        JSON.stringify({
          title: payload.title,
          body: payload.body,
          tag: payload.tag,
          url: payload.url || '/weekly',
          kind: payload.kind || 'scheduled',
          personalTaskId: payload.personalTaskId,
          actions: payload.actions,
        }),
      );
      sent += 1;
    } catch (err: unknown) {
      failed += 1;
      const statusCode = (err as { statusCode?: number })?.statusCode;
      if (statusCode === 404 || statusCode === 410) {
        await pool.query('DELETE FROM push_subscriptions WHERE id = ?', [sub.id]);
      }
    }
  }

  return { sent, failed };
}

export async function runSchedulerTick(): Promise<void> {
  try {
    await ensureVapidKeys();
    const [prefsRows] = await pool.query<NotifPrefRow[]>(
      `SELECT np.*
       FROM notification_preferences np
       WHERE np.push_enabled = TRUE
         AND EXISTS (SELECT 1 FROM push_subscriptions ps WHERE ps.user_id = np.user_id)`,
    );

    for (const prefs of prefsRows) {
      const { date, minutes } = getNowInTimezone(prefs.timezone || 'UTC');
      const tasks = await getExpandedTasksInRange(prefs.user_id, date, date);
      const due = evaluateDueRemindersForDay(tasks, prefs, minutes, date);

      for (const item of due) {
        const claimed = await claimNotificationSlot(prefs.user_id, item);
        if (!claimed) continue;

        await dispatchPushToUser(prefs.user_id, {
          title: item.title,
          body: item.body,
          tag: `${item.taskId}-${item.occurrenceDate}-${item.type}`,
          url: '/weekly',
          kind: 'scheduled',
        });
      }

      const personalDue = await evaluatePersonalDueReminders(prefs.user_id, prefs, minutes, date);
      for (const pItem of personalDue) {
        const claimed = await claimPersonalNotificationSlot(prefs.user_id, pItem);
        if (!claimed) continue;

        await dispatchPushToUser(prefs.user_id, {
          title: pItem.title,
          body: pItem.body,
          tag: `personal-${pItem.personalTaskId}-${pItem.reminderSignature}`,
          url: `/personal?taskId=${pItem.personalTaskId}`,
          kind: 'personal',
          personalTaskId: pItem.personalTaskId,
          actions: [
            { action: 'complete', title: 'Mark as Completed' },
            { action: 'snooze', title: 'Remind Me Again' },
          ],
        });
      }
    }
  } catch (err) {
    console.error('[scheduler] Tick error:', err);
  }
}

export function startScheduler(): void {
  if (schedulerTimer) return;
  // Run immediately once and then every 20 seconds
  void runSchedulerTick();
  schedulerTimer = setInterval(() => {
    void runSchedulerTick();
  }, 20_000);
  console.log('[scheduler] Reminder scheduler started (20s interval)');
}

export function stopScheduler(): void {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
}

export async function clearStaleSentNotifications(taskId: string): Promise<void> {
  await pool.query('DELETE FROM sent_notifications WHERE task_id = ?', [taskId]);
}
