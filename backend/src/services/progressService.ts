import type { Pool, PoolConnection, RowDataPacket } from 'mysql2/promise';
import { v4 as uuidv4 } from 'uuid';
import { pool } from '../config/db.js';
import { addDaysToPlainDate, enumeratePlainDates, timeToMinutes } from '../utils/dateUtils.js';
import { getExpandedTasksInRange, type ExpandedTaskOccurrence } from './recurrenceService.js';

export interface DailyProgressSummary {
  date: string;
  totalApplicable: number;
  completedApplicable: number;
  pendingApplicable: number;
  missedApplicable: number;
  breaksTotal: number;
  breaksCompleted: number;
  totalTasks: number;
  completedTasks: number;
  percentage: number;
  allCompleted: boolean;
  celebrated: boolean;
  shouldCelebrateNow: boolean;
  quoteIndex: number | null;
}

export interface WeeklyProgressSummary {
  weekStart: string;
  weekEnd: string;
  totalApplicable: number;
  completedApplicable: number;
  pendingApplicable: number;
  missedApplicable: number;
  breaksCount: number;
  percentage: number;
  streakDays: number;
  days: Array<{
    date: string;
    totalApplicable: number;
    completedApplicable: number;
    percentage: number;
  }>;
}

interface DailyCompRow extends RowDataPacket {
  celebrated_at: string | null;
  quote_index: number | null;
}

/**
 * Evaluates daily stats. Lunch & Break sessions do not penalize the user
 * (missed counts & mandatory completion gate apply to work/study tasks; if a day
 * only has breaks/lunch, those count as applicable so 100% can still be achieved).
 */
export function computeDayCounts(
  tasks: ExpandedTaskOccurrence[],
  dateStr: string,
  todayStr: string,
  nowMinutes: number,
) {
  const dayTasks = tasks.filter((t) => t.occurrenceDate === dateStr);
  const workTasks = dayTasks.filter((t) => t.sessionKind === 'work');
  const breakTasks = dayTasks.filter((t) => t.sessionKind !== 'work');

  // Do not penalize user for taking breaks: base percentage on work tasks when present;
  // if only break/lunch tasks exist that day, track those.
  const applicable = workTasks.length > 0 ? workTasks : dayTasks;
  const completedApplicable = applicable.filter((t) => t.completed).length;
  const totalApplicable = applicable.length;

  let missedApplicable = 0;
  let pendingApplicable = 0;

  for (const t of applicable) {
    if (t.completed) continue;
    const endMin = timeToMinutes(t.endTime);
    const isPast = dateStr < todayStr || (dateStr === todayStr && nowMinutes > endMin);
    if (isPast) {
      missedApplicable += 1;
    } else {
      pendingApplicable += 1;
    }
  }

  const percentage =
    totalApplicable === 0 ? 0 : Math.round((completedApplicable / totalApplicable) * 100);
  const allCompleted = totalApplicable > 0 && completedApplicable === totalApplicable;

  return {
    totalApplicable,
    completedApplicable,
    pendingApplicable,
    missedApplicable,
    breaksTotal: breakTasks.length,
    breaksCompleted: breakTasks.filter((t) => t.completed).length,
    totalTasks: dayTasks.length,
    completedTasks: dayTasks.filter((t) => t.completed).length,
    percentage,
    allCompleted,
  };
}

export async function syncDailyCompletionRecord(
  userId: string,
  dateStr: string,
  todayStr: string,
  nowMinutes: number,
  connOrPool: Pool | PoolConnection = pool,
): Promise<DailyProgressSummary> {
  const tasks = await getExpandedTasksInRange(userId, dateStr, dateStr, connOrPool);
  const counts = computeDayCounts(tasks, dateStr, todayStr, nowMinutes);

  const [existingRows] = await connOrPool.query<DailyCompRow[]>(
    `SELECT celebrated_at, quote_index FROM daily_completions WHERE user_id = ? AND completion_date = ?`,
    [userId, dateStr],
  );
  const existing = existingRows[0];

  // If a task was added or unchecked after celebration, reset celebrated_at so future completion can celebrate again
  const celebratedAt = counts.allCompleted ? existing?.celebrated_at ?? null : null;

  await connOrPool.query(
    `INSERT INTO daily_completions (id, user_id, completion_date, completed_count, total_count, all_completed, celebrated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       completed_count = VALUES(completed_count),
       total_count = VALUES(total_count),
       all_completed = VALUES(all_completed),
       celebrated_at = IF(VALUES(all_completed) = FALSE, NULL, celebrated_at)`,
    [
      uuidv4(),
      userId,
      dateStr,
      counts.completedApplicable,
      counts.totalApplicable,
      counts.allCompleted,
      celebratedAt,
    ],
  );

  const alreadyCelebrated = Boolean(counts.allCompleted && celebratedAt);
  return {
    date: dateStr,
    ...counts,
    celebrated: alreadyCelebrated,
    shouldCelebrateNow: counts.allCompleted && !alreadyCelebrated && dateStr === todayStr,
    quoteIndex: existing?.quote_index ?? null,
  };
}

export async function calculateStreakDays(userId: string, todayStr: string): Promise<number> {
  const lookbackStart = addDaysToPlainDate(todayStr, -90);
  const tasks = await getExpandedTasksInRange(userId, lookbackStart, todayStr);

  const byDate = new Map<string, ExpandedTaskOccurrence[]>();
  for (const t of tasks) {
    const arr = byDate.get(t.occurrenceDate) || [];
    arr.push(t);
    byDate.set(t.occurrenceDate, arr);
  }

  let streak = 0;
  let cursor = todayStr;

  // If today has tasks and is 100% done, include today; if today is still in progress, check starting from yesterday
  const todayTasks = byDate.get(todayStr) || [];
  const todayWork = todayTasks.filter((t) => t.sessionKind === 'work');
  const todayApplicable = todayWork.length > 0 ? todayWork : todayTasks;
  if (todayApplicable.length > 0 && todayApplicable.every((t) => t.completed)) {
    streak += 1;
  }
  cursor = addDaysToPlainDate(todayStr, -1);

  for (let i = 0; i < 90; i += 1) {
    const dayTasks = byDate.get(cursor) || [];
    const dayWork = dayTasks.filter((t) => t.sessionKind === 'work');
    const applicable = dayWork.length > 0 ? dayWork : dayTasks;
    if (applicable.length === 0) {
      // Rest day without scheduled work tasks does not break streak if prior days exist,
      // wait: stop if there's an empty gap > 1 or keep going? Let's stop on uncompleted scheduled days, skip empty rest days up to 2 days, or stop cleanly.
      // Simplest encouraging rule: count consecutive scheduled days that were 100% completed; skip unscheduled days.
      cursor = addDaysToPlainDate(cursor, -1);
      continue;
    }
    if (applicable.every((t) => t.completed)) {
      streak += 1;
      cursor = addDaysToPlainDate(cursor, -1);
    } else {
      break;
    }
  }

  return streak;
}

export async function getWeeklyProgressSummary(
  userId: string,
  weekStart: string,
  weekEnd: string,
  todayStr: string,
  nowMinutes: number,
): Promise<WeeklyProgressSummary> {
  const tasks = await getExpandedTasksInRange(userId, weekStart, weekEnd);
  const dates = enumeratePlainDates(weekStart, weekEnd);

  let totalApplicable = 0;
  let completedApplicable = 0;
  let pendingApplicable = 0;
  let missedApplicable = 0;
  let breaksCount = 0;

  const days = dates.map((d) => {
    const c = computeDayCounts(tasks, d, todayStr, nowMinutes);
    totalApplicable += c.totalApplicable;
    completedApplicable += c.completedApplicable;
    pendingApplicable += c.pendingApplicable;
    missedApplicable += c.missedApplicable;
    breaksCount += c.breaksTotal;
    return {
      date: d,
      totalApplicable: c.totalApplicable,
      completedApplicable: c.completedApplicable,
      percentage: c.percentage,
    };
  });

  const percentage =
    totalApplicable === 0 ? 0 : Math.round((completedApplicable / totalApplicable) * 100);
  const streakDays = await calculateStreakDays(userId, todayStr);

  return {
    weekStart,
    weekEnd,
    totalApplicable,
    completedApplicable,
    pendingApplicable,
    missedApplicable,
    breaksCount,
    percentage,
    streakDays,
    days,
  };
}
