import type { Pool, PoolConnection, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/db.js';
import {
  addDaysToPlainDate,
  enumeratePlainDates,
  formatTimeHHMM,
  getDayOfWeek,
  timeToMinutes,
} from '../utils/dateUtils.js';

export interface ExpandedTaskOccurrence {
  occurrenceId: string; // `${taskId}__${occurrenceDate}`
  taskId: string;
  userId: string;
  occurrenceDate: string;
  title: string;
  description: string | null;
  startDate: string;
  endDate: string;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  categoryId: string | null;
  categoryName: string | null;
  color: string;
  sessionKind: 'work' | 'lunch' | 'break';
  reminderEnabled: boolean;
  reminderMinutesBefore: number;
  isRecurring: boolean;
  recurrenceRuleId: string | null;
  recurrenceDaysOfWeek: number[];
  recurrenceEndDate: string | null;
  isException: boolean;
  completed: boolean;
  completedAt: string | null;
  allowOverlap: boolean;
}

interface TaskRow extends RowDataPacket {
  id: string;
  user_id: string;
  category_id: string | null;
  category_name: string | null;
  title: string;
  description: string | null;
  start_date: string;
  end_date: string;
  start_time: string;
  end_time: string;
  color: string;
  session_kind: 'work' | 'lunch' | 'break';
  reminder_enabled: number;
  reminder_minutes_before: number;
  is_recurring: number;
  recurrence_rule_id: string | null;
  recurrence_parent_date: string | null;
  is_deleted_occurrence: number;
  allow_overlap: number;
  rule_days_of_week: string | number[] | null;
  rule_start_date: string | null;
  rule_end_date: string | null;
}

interface CompletionRow extends RowDataPacket {
  task_id: string;
  occurrence_date: string;
  completed: number;
  completed_at: string | null;
}

function parseDaysJson(raw: string | number[] | null): number[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map(Number);
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(Number) : [];
  } catch {
    return [];
  }
}

export async function getExpandedTasksInRange(
  userId: string,
  rangeStart: string,
  rangeEnd: string,
  connOrPool: Pool | PoolConnection = pool,
): Promise<ExpandedTaskOccurrence[]> {
  // 1. Fetch non-recurring tasks (both standalone and recurring exceptions) in range,
  //    plus all recurring templates whose rule overlaps the range.
  const [taskRows] = await connOrPool.query<TaskRow[]>(
    `SELECT t.*, c.name AS category_name,
            rr.days_of_week AS rule_days_of_week,
            rr.start_date AS rule_start_date,
            rr.end_date AS rule_end_date
     FROM tasks t
     LEFT JOIN task_categories c ON t.category_id = c.id
     LEFT JOIN recurring_rules rr ON t.recurrence_rule_id = rr.id
     WHERE t.user_id = ?
       AND (
         (t.is_recurring = FALSE AND t.start_date <= ? AND t.end_date >= ?)
         OR (t.is_recurring = FALSE AND t.recurrence_parent_date BETWEEN ? AND ?)
         OR (t.is_recurring = TRUE AND COALESCE(rr.start_date, t.start_date) <= ? AND (rr.end_date IS NULL OR rr.end_date >= ?))
       )
     ORDER BY t.start_date ASC, t.start_time ASC`,
    [userId, rangeEnd, rangeStart, rangeStart, rangeEnd, rangeEnd, rangeStart],
  );

  // 2. Fetch completions in range
  const [completionRows] = await connOrPool.query<CompletionRow[]>(
    `SELECT task_id, occurrence_date, completed, completed_at
     FROM task_occurrence_completions
     WHERE user_id = ? AND occurrence_date BETWEEN ? AND ?`,
    [userId, rangeStart, rangeEnd],
  );

  const completionMap = new Map<string, { completed: boolean; completedAt: string | null }>();
  for (const row of completionRows) {
    completionMap.set(`${row.task_id}__${row.occurrence_date}`, {
      completed: Boolean(row.completed),
      completedAt: row.completed_at,
    });
  }

  // Track recurring overrides/deletions keyed by `${recurrenceRuleId}__${parentDate}`
  const exceptionMap = new Map<string, TaskRow>();
  for (const row of taskRows) {
    if (!row.is_recurring && row.recurrence_rule_id && row.recurrence_parent_date) {
      exceptionMap.set(`${row.recurrence_rule_id}__${row.recurrence_parent_date}`, row);
    }
  }

  const result: ExpandedTaskOccurrence[] = [];
  const allDays = enumeratePlainDates(rangeStart, rangeEnd);

  for (const row of taskRows) {
    if (!row.is_recurring) {
      // Skip deleted exceptions
      if (row.is_deleted_occurrence) continue;
      // Only include if its actual start_date/end_date falls in [rangeStart, rangeEnd]
      if (row.end_date < rangeStart || row.start_date > rangeEnd) continue;

      const comp = completionMap.get(`${row.id}__${row.start_date}`);
      result.push({
        occurrenceId: `${row.id}__${row.start_date}`,
        taskId: row.id,
        userId: row.user_id,
        occurrenceDate: row.start_date,
        title: row.title,
        description: row.description,
        startDate: row.start_date,
        endDate: row.end_date,
        startTime: formatTimeHHMM(row.start_time),
        endTime: formatTimeHHMM(row.end_time),
        categoryId: row.category_id,
        categoryName: row.category_name,
        color: row.color,
        sessionKind: row.session_kind,
        reminderEnabled: Boolean(row.reminder_enabled),
        reminderMinutesBefore: row.reminder_minutes_before,
        isRecurring: false,
        recurrenceRuleId: row.recurrence_rule_id,
        recurrenceDaysOfWeek: [],
        recurrenceEndDate: null,
        isException: Boolean(row.recurrence_parent_date),
        completed: comp?.completed ?? false,
        completedAt: comp?.completedAt ?? null,
        allowOverlap: Boolean(row.allow_overlap),
      });
    } else {
      // Expand recurring template
      const daysOfWeek = parseDaysJson(row.rule_days_of_week);
      const effectiveStart = row.rule_start_date && row.rule_start_date > row.start_date
        ? row.rule_start_date
        : row.start_date;
      const effectiveEnd = row.rule_end_date;

      for (const dateStr of allDays) {
        if (dateStr < effectiveStart) continue;
        if (effectiveEnd && dateStr > effectiveEnd) continue;
        const dow = getDayOfWeek(dateStr);
        if (!daysOfWeek.includes(dow)) continue;

        // If an exception exists for this rule on this date, skip generating the template occurrence
        if (row.recurrence_rule_id && exceptionMap.has(`${row.recurrence_rule_id}__${dateStr}`)) {
          continue;
        }

        const comp = completionMap.get(`${row.id}__${dateStr}`);
        result.push({
          occurrenceId: `${row.id}__${dateStr}`,
          taskId: row.id,
          userId: row.user_id,
          occurrenceDate: dateStr,
          title: row.title,
          description: row.description,
          startDate: dateStr,
          endDate: dateStr,
          startTime: formatTimeHHMM(row.start_time),
          endTime: formatTimeHHMM(row.end_time),
          categoryId: row.category_id,
          categoryName: row.category_name,
          color: row.color,
          sessionKind: row.session_kind,
          reminderEnabled: Boolean(row.reminder_enabled),
          reminderMinutesBefore: row.reminder_minutes_before,
          isRecurring: true,
          recurrenceRuleId: row.recurrence_rule_id,
          recurrenceDaysOfWeek: daysOfWeek,
          recurrenceEndDate: effectiveEnd,
          isException: false,
          completed: comp?.completed ?? false,
          completedAt: comp?.completedAt ?? null,
          allowOverlap: Boolean(row.allow_overlap),
        });
      }
    }
  }

  result.sort((a, b) => {
    if (a.occurrenceDate !== b.occurrenceDate) {
      return a.occurrenceDate.localeCompare(b.occurrenceDate);
    }
    return a.startTime.localeCompare(b.startTime);
  });

  return result;
}

export async function findOverlappingTask(
  userId: string,
  dateStr: string,
  startTime: string,
  endTime: string,
  excludeTaskIds: string[] = [],
  connOrPool: Pool | PoolConnection = pool,
): Promise<ExpandedTaskOccurrence | null> {
  const occurrences = await getExpandedTasksInRange(userId, dateStr, dateStr, connOrPool);
  const newStart = timeToMinutes(startTime);
  const newEnd = timeToMinutes(endTime);

  for (const occ of occurrences) {
    if (excludeTaskIds.includes(occ.taskId)) continue;
    const occStart = timeToMinutes(occ.startTime);
    const occEnd = timeToMinutes(occ.endTime);
    if (newStart < occEnd && newEnd > occStart) {
      return occ;
    }
  }
  return null;
}

export async function findRecurringOverlaps(
  userId: string,
  startDate: string,
  endDate: string | null,
  daysOfWeek: number[],
  startTime: string,
  endTime: string,
  excludeTaskIds: string[] = [],
  connOrPool: Pool | PoolConnection = pool,
): Promise<ExpandedTaskOccurrence | null> {
  // Check next 8 weeks from startDate (or until endDate) for conflicts
  const horizonEnd = endDate && endDate < addDaysToPlainDate(startDate, 56)
    ? endDate
    : addDaysToPlainDate(startDate, 56);
  const occurrences = await getExpandedTasksInRange(userId, startDate, horizonEnd, connOrPool);
  const newStart = timeToMinutes(startTime);
  const newEnd = timeToMinutes(endTime);

  for (const occ of occurrences) {
    if (excludeTaskIds.includes(occ.taskId)) continue;
    if (!daysOfWeek.includes(getDayOfWeek(occ.occurrenceDate))) continue;
    const occStart = timeToMinutes(occ.startTime);
    const occEnd = timeToMinutes(occ.endTime);
    if (newStart < occEnd && newEnd > occStart) {
      return occ;
    }
  }
  return null;
}
