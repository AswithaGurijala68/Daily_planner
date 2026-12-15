import { Router } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { pool } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { getExpandedTasksInRange } from '../services/recurrenceService.js';
import {
  dispatchPushToUser,
  ensureVapidKeys,
  evaluateDueRemindersForDay,
  evaluatePersonalDueReminders,
} from '../services/schedulerService.js';
import { getNowInTimezone, isValidTimezone, normalizeTimeHHMMSS } from '../utils/dateUtils.js';
import { notificationPrefsSchema, pushSubscriptionSchema } from '../utils/validation.js';

const router = Router();
router.use(requireAuth);

interface PrefRow extends RowDataPacket {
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

function toPrefsDto(row: PrefRow, subscriptionCount: number) {
  return {
    browserEnabled: Boolean(row.browser_enabled),
    pushEnabled: Boolean(row.push_enabled),
    remindBeforeSession: Boolean(row.remind_before_session),
    remindBeforeMinutes: row.remind_before_minutes,
    remindOnStart: Boolean(row.remind_on_start),
    remindOnEnding: Boolean(row.remind_on_ending),
    remindEndingMinutes: row.remind_ending_minutes,
    remindOnEnd: Boolean(row.remind_on_end),
    remindNextSession: Boolean(row.remind_next_session),
    lunchReminders: Boolean(row.lunch_reminders),
    breakReminders: Boolean(row.break_reminders),
    dailyCelebrationEnabled: Boolean(row.daily_celebration_enabled),
    soundEnabled: Boolean(row.sound_enabled),
    quietHoursEnabled: Boolean(row.quiet_hours_enabled),
    quietHoursStart: row.quiet_hours_start.slice(0, 5),
    quietHoursEnd: row.quiet_hours_end.slice(0, 5),
    timezone: row.timezone,
    subscriptionCount,
  };
}

async function getPrefsRow(userId: string): Promise<PrefRow> {
  const [rows] = await pool.query<PrefRow[]>(
    'SELECT * FROM notification_preferences WHERE user_id = ?',
    [userId],
  );
  if (rows.length > 0) return rows[0];
  await pool.query('INSERT INTO notification_preferences (user_id) VALUES (?)', [userId]);
  const [fresh] = await pool.query<PrefRow[]>(
    'SELECT * FROM notification_preferences WHERE user_id = ?',
    [userId],
  );
  return fresh[0];
}

router.get('/preferences', async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const row = await getPrefsRow(userId);
    const [subs] = await pool.query<RowDataPacket[]>(
      'SELECT COUNT(*) AS cnt FROM push_subscriptions WHERE user_id = ?',
      [userId],
    );
    res.json({ preferences: toPrefsDto(row, Number(subs[0]?.cnt || 0)) });
  } catch (err) {
    next(err);
  }
});

router.put('/preferences', async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const data = notificationPrefsSchema.parse(req.body);
    if (data.timezone && !isValidTimezone(data.timezone)) {
      throw new HttpError(400, 'Invalid IANA timezone');
    }

    await getPrefsRow(userId);

    const fields: string[] = [];
    const params: unknown[] = [];

    const mapping: Array<[keyof typeof data, string, ((v: unknown) => unknown)?]> = [
      ['browserEnabled', 'browser_enabled'],
      ['pushEnabled', 'push_enabled'],
      ['remindBeforeSession', 'remind_before_session'],
      ['remindBeforeMinutes', 'remind_before_minutes'],
      ['remindOnStart', 'remind_on_start'],
      ['remindOnEnding', 'remind_on_ending'],
      ['remindEndingMinutes', 'remind_ending_minutes'],
      ['remindOnEnd', 'remind_on_end'],
      ['remindNextSession', 'remind_next_session'],
      ['lunchReminders', 'lunch_reminders'],
      ['breakReminders', 'break_reminders'],
      ['dailyCelebrationEnabled', 'daily_celebration_enabled'],
      ['soundEnabled', 'sound_enabled'],
      ['quietHoursEnabled', 'quiet_hours_enabled'],
      ['quietHoursStart', 'quiet_hours_start', (v) => normalizeTimeHHMMSS(String(v))],
      ['quietHoursEnd', 'quiet_hours_end', (v) => normalizeTimeHHMMSS(String(v))],
      ['timezone', 'timezone'],
    ];

    for (const [key, col, transform] of mapping) {
      if (data[key] !== undefined) {
        fields.push(`${col} = ?`);
        params.push(transform ? transform(data[key]) : data[key]);
      }
    }

    if (fields.length > 0) {
      params.push(userId);
      await pool.query(`UPDATE notification_preferences SET ${fields.join(', ')} WHERE user_id = ?`, params);
    }

    if (data.timezone) {
      await pool.query('UPDATE user_profiles SET timezone = ? WHERE user_id = ?', [
        data.timezone,
        userId,
      ]);
    }

    const updated = await getPrefsRow(userId);
    const [subs] = await pool.query<RowDataPacket[]>(
      'SELECT COUNT(*) AS cnt FROM push_subscriptions WHERE user_id = ?',
      [userId],
    );
    res.json({ preferences: toPrefsDto(updated, Number(subs[0]?.cnt || 0)) });
  } catch (err) {
    next(err);
  }
});

router.get('/vapid-public-key', async (_req, res, next) => {
  try {
    const keys = await ensureVapidKeys();
    res.json({ publicKey: keys.publicKey });
  } catch (err) {
    next(err);
  }
});

router.post('/push/subscribe', async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const sub = pushSubscriptionSchema.parse(req.body);
    const userAgent = String(req.headers['user-agent'] || '').slice(0, 255) || null;

    await pool.query(
      `INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, user_agent)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         p256dh = VALUES(p256dh),
         auth = VALUES(auth),
         user_agent = VALUES(user_agent)`,
      [uuidv4(), userId, sub.endpoint, sub.keys.p256dh, sub.keys.auth, userAgent],
    );

    await pool.query(
      'UPDATE notification_preferences SET push_enabled = TRUE, browser_enabled = TRUE WHERE user_id = ?',
      [userId],
    );

    res.status(201).json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/push/unsubscribe', async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const body = z.object({ endpoint: z.string().url().optional() }).parse(req.body || {});

    if (body.endpoint) {
      await pool.query('DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint = ?', [
        userId,
        body.endpoint,
      ]);
    } else {
      await pool.query('DELETE FROM push_subscriptions WHERE user_id = ?', [userId]);
    }

    const [subs] = await pool.query<RowDataPacket[]>(
      'SELECT COUNT(*) AS cnt FROM push_subscriptions WHERE user_id = ?',
      [userId],
    );
    if (Number(subs[0]?.cnt || 0) === 0) {
      await pool.query('UPDATE notification_preferences SET push_enabled = FALSE WHERE user_id = ?', [
        userId,
      ]);
    }

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/test', async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const [subs] = await pool.query<RowDataPacket[]>(
      'SELECT COUNT(*) AS cnt FROM push_subscriptions WHERE user_id = ?',
      [userId],
    );
    const subscriptionCount = Number(subs[0]?.cnt || 0);

    let pushResult = { sent: 0, failed: 0 };
    if (subscriptionCount > 0) {
      pushResult = await dispatchPushToUser(userId, {
        title: 'MissPravs Doraemon Bell 🔔',
        body: 'Doraemon says: Your reminders and Web Push notifications are working smoothly! 💙',
        tag: `test-${Date.now()}`,
        url: '/settings',
      });
    }

    res.json({
      ok: true,
      subscriptionCount,
      pushSent: pushResult.sent,
      pushFailed: pushResult.failed,
      message:
        pushResult.sent > 0
          ? 'Test push notification sent to your subscribed browser!'
          : 'No active Web Push subscription found on server; browser/in-page test ready if permitted.',
    });
  } catch (err) {
    next(err);
  }
});

router.get('/due', async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const prefs = await getPrefsRow(userId);
    const { date, minutes } = getNowInTimezone(prefs.timezone || 'UTC');
    const tasks = await getExpandedTasksInRange(userId, date, date);
    const due = evaluateDueRemindersForDay(tasks, prefs, minutes, date);
    const personalReminders = await evaluatePersonalDueReminders(userId, prefs, minutes, date);
    res.json({ reminders: due, personalReminders, now: { date, minutes } });
  } catch (err) {
    next(err);
  }
});

export default router;
