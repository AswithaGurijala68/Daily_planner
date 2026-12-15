import { Router } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { pool } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { syncDailyCompletionRecord } from '../services/progressService.js';
import { getNextCelebrationForUser } from '../services/celebrationService.js';
import {
  findOverlappingTask,
  findRecurringOverlaps,
  getExpandedTasksInRange,
} from '../services/recurrenceService.js';
import { clearStaleSentNotifications } from '../services/schedulerService.js';
import {
  getDayOfWeek,
  getNowInTimezone,
  normalizeTimeHHMMSS,
  timeToMinutes,
} from '../utils/dateUtils.js';
import { taskCreateSchema, taskUpdateSchema, toggleCompletionSchema } from '../utils/validation.js';

const router = Router();
router.use(requireAuth);

interface TaskDbRow extends RowDataPacket {
  id: string;
  user_id: string;
  category_id: string | null;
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
}

async function getUserTimezone(userId: string): Promise<string> {
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT timezone FROM notification_preferences WHERE user_id = ?',
    [userId],
  );
  return String(rows[0]?.timezone || 'UTC');
}

function assertValidTimeWindow(startDate: string, endDate: string, startTime: string, endTime: string) {
  if (endDate < startDate) {
    throw new HttpError(400, 'End date cannot be earlier than start date');
  }
  if (endDate === startDate && timeToMinutes(endTime) <= timeToMinutes(startTime)) {
    throw new HttpError(400, 'End time must be after start time');
  }
}

router.get('/range', async (req, res, next) => {
  try {
    const querySchema = z.object({
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    });
    const { startDate, endDate } = querySchema.parse(req.query);
    const tasks = await getExpandedTasksInRange(req.user!.userId, startDate, endDate);
    res.json({ tasks });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const data = taskCreateSchema.parse(req.body);
    const endDate = data.endDate || data.startDate;
    assertValidTimeWindow(data.startDate, endDate, data.startTime, data.endTime);

    let sessionKind = data.sessionKind;
    let color = data.color;
    if (data.categoryId) {
      const [cats] = await pool.query<RowDataPacket[]>(
        'SELECT id, color, kind FROM task_categories WHERE id = ? AND user_id = ?',
        [data.categoryId, userId],
      );
      if (cats.length === 0) {
        throw new HttpError(404, 'Selected category not found');
      }
      if (!req.body.color) color = String(cats[0].color);
      if (!req.body.sessionKind) sessionKind = cats[0].kind as 'work' | 'lunch' | 'break';
    }

    const startTimeNorm = normalizeTimeHHMMSS(data.startTime);
    const endTimeNorm = normalizeTimeHHMMSS(data.endTime);
    const taskId = uuidv4();

    if (data.isRecurring) {
      const days =
        data.recurrenceDaysOfWeek && data.recurrenceDaysOfWeek.length > 0
          ? Array.from(new Set(data.recurrenceDaysOfWeek)).sort()
          : [getDayOfWeek(data.startDate)];

      if (!data.allowOverlap) {
        const conflict = await findRecurringOverlaps(
          userId,
          data.startDate,
          data.recurrenceEndDate || null,
          days,
          data.startTime,
          data.endTime,
        );
        if (conflict) {
          throw new HttpError(
            409,
            `Overlaps with "${conflict.title}" on ${conflict.occurrenceDate} (${conflict.startTime}–${conflict.endTime})`,
          );
        }
      }

      const ruleId = uuidv4();
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        await conn.query(
          `INSERT INTO recurring_rules (id, user_id, frequency, days_of_week, start_date, end_date)
           VALUES (?, ?, 'WEEKLY', ?, ?, ?)`,
          [ruleId, userId, JSON.stringify(days), data.startDate, data.recurrenceEndDate || null],
        );
        await conn.query(
          `INSERT INTO tasks (
            id, user_id, category_id, title, description, start_date, end_date, start_time, end_time,
            color, session_kind, reminder_enabled, reminder_minutes_before, is_recurring,
            recurrence_rule_id, allow_overlap
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE, ?, ?)`,
          [
            taskId,
            userId,
            data.categoryId ?? null,
            data.title,
            data.description ?? null,
            data.startDate,
            endDate,
            startTimeNorm,
            endTimeNorm,
            color,
            sessionKind,
            data.reminderEnabled,
            data.reminderMinutesBefore,
            ruleId,
            data.allowOverlap,
          ],
        );
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    } else {
      if (!data.allowOverlap) {
        const conflict = await findOverlappingTask(userId, data.startDate, data.startTime, data.endTime);
        if (conflict) {
          throw new HttpError(
            409,
            `Overlaps with "${conflict.title}" (${conflict.startTime}–${conflict.endTime})`,
          );
        }
      }

      await pool.query(
        `INSERT INTO tasks (
          id, user_id, category_id, title, description, start_date, end_date, start_time, end_time,
          color, session_kind, reminder_enabled, reminder_minutes_before, is_recurring, allow_overlap
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, FALSE, ?)`,
        [
          taskId,
          userId,
          data.categoryId ?? null,
          data.title,
          data.description ?? null,
          data.startDate,
          endDate,
          startTimeNorm,
          endTimeNorm,
          color,
          sessionKind,
          data.reminderEnabled,
          data.reminderMinutesBefore,
          data.allowOverlap,
        ],
      );
    }

    const tz = await getUserTimezone(userId);
    const now = getNowInTimezone(tz);
    await syncDailyCompletionRecord(userId, data.startDate, now.date, now.minutes);

    const createdRange = await getExpandedTasksInRange(userId, data.startDate, data.startDate);
    const created = createdRange.find((t) => t.taskId === taskId) || createdRange[0];
    res.status(201).json({ task: created, id: taskId });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const taskId = req.params.id;
    const data = taskUpdateSchema.parse(req.body);

    const [rows] = await pool.query<TaskDbRow[]>(
      'SELECT * FROM tasks WHERE id = ? AND user_id = ?',
      [taskId, userId],
    );
    const existing = rows[0];
    if (!existing) {
      throw new HttpError(404, 'Task not found');
    }

    if (data.categoryId) {
      const [cats] = await pool.query<RowDataPacket[]>(
        'SELECT id FROM task_categories WHERE id = ? AND user_id = ?',
        [data.categoryId, userId],
      );
      if (cats.length === 0) {
        throw new HttpError(404, 'Selected category not found');
      }
    }

    const nextTitle = data.title ?? existing.title;
    const nextDesc = data.description !== undefined ? data.description : existing.description;
    const nextStartDate = data.startDate ?? existing.start_date;
    const nextEndDate = data.endDate ?? (data.startDate ? data.startDate : existing.end_date);
    const nextStartTime = data.startTime ?? existing.start_time.slice(0, 5);
    const nextEndTime = data.endTime ?? existing.end_time.slice(0, 5);
    const nextCatId = data.categoryId !== undefined ? data.categoryId : existing.category_id;
    const nextColor = data.color ?? existing.color;
    const nextKind = data.sessionKind ?? existing.session_kind;
    const nextRemEnabled = data.reminderEnabled ?? Boolean(existing.reminder_enabled);
    const nextRemMin = data.reminderMinutesBefore ?? existing.reminder_minutes_before;
    const allowOverlap = data.allowOverlap ?? Boolean(existing.allow_overlap);

    assertValidTimeWindow(nextStartDate, nextEndDate, nextStartTime, nextEndTime);

    const tz = await getUserTimezone(userId);
    const now = getNowInTimezone(tz);

    // Case A: Editing a SINGLE occurrence of a recurring template
    if (existing.is_recurring && data.editScope === 'single') {
      const occDate = data.occurrenceDate || nextStartDate;
      const targetDate = data.startDate || occDate;

      if (!allowOverlap) {
        const conflict = await findOverlappingTask(
          userId,
          targetDate,
          nextStartTime,
          nextEndTime,
          [existing.id],
        );
        if (conflict) {
          throw new HttpError(
            409,
            `Overlaps with "${conflict.title}" (${conflict.startTime}–${conflict.endTime})`,
          );
        }
      }

      const exceptionId = uuidv4();
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        await conn.query(
          `INSERT INTO tasks (
            id, user_id, category_id, title, description, start_date, end_date, start_time, end_time,
            color, session_kind, reminder_enabled, reminder_minutes_before, is_recurring,
            recurrence_rule_id, recurrence_parent_date, allow_overlap
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, FALSE, ?, ?, ?)`,
          [
            exceptionId,
            userId,
            nextCatId,
            nextTitle,
            nextDesc,
            targetDate,
            targetDate,
            normalizeTimeHHMMSS(nextStartTime),
            normalizeTimeHHMMSS(nextEndTime),
            nextColor,
            nextKind,
            nextRemEnabled,
            nextRemMin,
            existing.recurrence_rule_id,
            occDate,
            allowOverlap,
          ],
        );

        // Preserve completion state if that occurrence was already checked off
        const [compRows] = await conn.query<RowDataPacket[]>(
          `SELECT completed, completed_at FROM task_occurrence_completions
           WHERE task_id = ? AND occurrence_date = ?`,
          [existing.id, occDate],
        );
        if (compRows[0]?.completed) {
          await conn.query(
            `INSERT INTO task_occurrence_completions (id, user_id, task_id, occurrence_date, completed, completed_at)
             VALUES (?, ?, ?, ?, TRUE, ?)`,
            [uuidv4(), userId, exceptionId, targetDate, compRows[0].completed_at],
          );
        }
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }

      await syncDailyCompletionRecord(userId, occDate, now.date, now.minutes);
      if (targetDate !== occDate) {
        await syncDailyCompletionRecord(userId, targetDate, now.date, now.minutes);
      }

      const refreshed = await getExpandedTasksInRange(userId, targetDate, targetDate);
      const updated = refreshed.find((t) => t.taskId === exceptionId);
      res.json({ task: updated });
      return;
    }

    // Case B: Editing ENTIRE recurring series
    if (existing.is_recurring && existing.recurrence_rule_id) {
      const [ruleRows] = await pool.query<RowDataPacket[]>(
        'SELECT days_of_week, start_date, end_date FROM recurring_rules WHERE id = ?',
        [existing.recurrence_rule_id],
      );
      const existingDays = ruleRows[0]?.days_of_week
        ? typeof ruleRows[0].days_of_week === 'string'
          ? (JSON.parse(ruleRows[0].days_of_week) as number[])
          : (ruleRows[0].days_of_week as number[])
        : [getDayOfWeek(nextStartDate)];
      const nextDays =
        data.recurrenceDaysOfWeek && data.recurrenceDaysOfWeek.length > 0
          ? Array.from(new Set(data.recurrenceDaysOfWeek)).sort()
          : existingDays;
      const nextRecEnd =
        data.recurrenceEndDate !== undefined
          ? data.recurrenceEndDate
          : (ruleRows[0]?.end_date as string | null) ?? null;

      if (!allowOverlap) {
        const conflict = await findRecurringOverlaps(
          userId,
          nextStartDate,
          nextRecEnd,
          nextDays,
          nextStartTime,
          nextEndTime,
          [existing.id],
        );
        if (conflict) {
          throw new HttpError(
            409,
            `Overlaps with "${conflict.title}" on ${conflict.occurrenceDate} (${conflict.startTime}–${conflict.endTime})`,
          );
        }
      }

      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        await conn.query(
          `UPDATE recurring_rules SET days_of_week = ?, start_date = ?, end_date = ? WHERE id = ? AND user_id = ?`,
          [JSON.stringify(nextDays), nextStartDate, nextRecEnd, existing.recurrence_rule_id, userId],
        );
        await conn.query(
          `UPDATE tasks SET
            category_id = ?, title = ?, description = ?, start_date = ?, end_date = ?,
            start_time = ?, end_time = ?, color = ?, session_kind = ?,
            reminder_enabled = ?, reminder_minutes_before = ?, allow_overlap = ?
           WHERE id = ? AND user_id = ?`,
          [
            nextCatId,
            nextTitle,
            nextDesc,
            nextStartDate,
            nextEndDate,
            normalizeTimeHHMMSS(nextStartTime),
            normalizeTimeHHMMSS(nextEndTime),
            nextColor,
            nextKind,
            nextRemEnabled,
            nextRemMin,
            allowOverlap,
            existing.id,
            userId,
          ],
        );
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }

      await clearStaleSentNotifications(existing.id);
      const refreshed = await getExpandedTasksInRange(userId, nextStartDate, nextStartDate);
      res.json({ task: refreshed.find((t) => t.taskId === existing.id) ?? null });
      return;
    }

    // Case C: Standalone one-time task (or existing exception) — also supports turning one-time into recurring!
    if (!allowOverlap) {
      const conflict = await findOverlappingTask(
        userId,
        nextStartDate,
        nextStartTime,
        nextEndTime,
        [existing.id],
      );
      if (conflict) {
        throw new HttpError(
          409,
          `Overlaps with "${conflict.title}" (${conflict.startTime}–${conflict.endTime})`,
        );
      }
    }

    if (data.isRecurring && !existing.is_recurring && !existing.recurrence_parent_date) {
      const days =
        data.recurrenceDaysOfWeek && data.recurrenceDaysOfWeek.length > 0
          ? Array.from(new Set(data.recurrenceDaysOfWeek)).sort()
          : [getDayOfWeek(nextStartDate)];
      const ruleId = uuidv4();
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        await conn.query(
          `INSERT INTO recurring_rules (id, user_id, frequency, days_of_week, start_date, end_date)
           VALUES (?, ?, 'WEEKLY', ?, ?, ?)`,
          [ruleId, userId, JSON.stringify(days), nextStartDate, data.recurrenceEndDate || null],
        );
        await conn.query(
          `UPDATE tasks SET
            category_id = ?, title = ?, description = ?, start_date = ?, end_date = ?,
            start_time = ?, end_time = ?, color = ?, session_kind = ?,
            reminder_enabled = ?, reminder_minutes_before = ?, is_recurring = TRUE,
            recurrence_rule_id = ?, allow_overlap = ?
           WHERE id = ? AND user_id = ?`,
          [
            nextCatId,
            nextTitle,
            nextDesc,
            nextStartDate,
            nextEndDate,
            normalizeTimeHHMMSS(nextStartTime),
            normalizeTimeHHMMSS(nextEndTime),
            nextColor,
            nextKind,
            nextRemEnabled,
            nextRemMin,
            ruleId,
            allowOverlap,
            existing.id,
            userId,
          ],
        );
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    } else {
      await pool.query(
        `UPDATE tasks SET
          category_id = ?, title = ?, description = ?, start_date = ?, end_date = ?,
          start_time = ?, end_time = ?, color = ?, session_kind = ?,
          reminder_enabled = ?, reminder_minutes_before = ?, allow_overlap = ?
         WHERE id = ? AND user_id = ?`,
        [
          nextCatId,
          nextTitle,
          nextDesc,
          nextStartDate,
          nextEndDate,
          normalizeTimeHHMMSS(nextStartTime),
          normalizeTimeHHMMSS(nextEndTime),
          nextColor,
          nextKind,
          nextRemEnabled,
          nextRemMin,
          allowOverlap,
          existing.id,
          userId,
        ],
      );
    }

    await clearStaleSentNotifications(existing.id);
    if (existing.start_date !== nextStartDate) {
      await syncDailyCompletionRecord(userId, existing.start_date, now.date, now.minutes);
    }
    await syncDailyCompletionRecord(userId, nextStartDate, now.date, now.minutes);

    const refreshed = await getExpandedTasksInRange(userId, nextStartDate, nextStartDate);
    res.json({ task: refreshed.find((t) => t.taskId === existing.id) ?? null });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const taskId = req.params.id;
    const scope = (req.query.scope as string) || 'single';
    const occurrenceDate = req.query.occurrenceDate as string | undefined;

    const [rows] = await pool.query<TaskDbRow[]>(
      'SELECT * FROM tasks WHERE id = ? AND user_id = ?',
      [taskId, userId],
    );
    const existing = rows[0];
    if (!existing) {
      throw new HttpError(404, 'Task not found');
    }

    const tz = await getUserTimezone(userId);
    const now = getNowInTimezone(tz);

    if (existing.is_recurring && scope === 'single') {
      const targetDate = occurrenceDate || existing.start_date;
      await pool.query(
        `INSERT INTO tasks (
          id, user_id, category_id, title, start_date, end_date, start_time, end_time,
          color, session_kind, is_recurring, recurrence_rule_id, recurrence_parent_date, is_deleted_occurrence
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, FALSE, ?, ?, TRUE)`,
        [
          uuidv4(),
          userId,
          existing.category_id,
          existing.title,
          targetDate,
          targetDate,
          existing.start_time,
          existing.end_time,
          existing.color,
          existing.session_kind,
          existing.recurrence_rule_id,
          targetDate,
        ],
      );
      await syncDailyCompletionRecord(userId, targetDate, now.date, now.minutes);
      res.json({ ok: true });
      return;
    }

    if (existing.recurrence_rule_id && (existing.is_recurring || scope === 'series')) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        await conn.query('DELETE FROM tasks WHERE recurrence_rule_id = ? AND user_id = ?', [
          existing.recurrence_rule_id,
          userId,
        ]);
        await conn.query('DELETE FROM recurring_rules WHERE id = ? AND user_id = ?', [
          existing.recurrence_rule_id,
          userId,
        ]);
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
      res.json({ ok: true });
      return;
    }

    // If deleting a single recurring exception, replace with a deleted tombstone so the template doesn't pop back
    if (existing.recurrence_rule_id && existing.recurrence_parent_date) {
      await pool.query(
        'UPDATE tasks SET is_deleted_occurrence = TRUE WHERE id = ? AND user_id = ?',
        [existing.id, userId],
      );
      await syncDailyCompletionRecord(userId, existing.start_date, now.date, now.minutes);
      res.json({ ok: true });
      return;
    }

    await pool.query('DELETE FROM tasks WHERE id = ? AND user_id = ?', [existing.id, userId]);
    await syncDailyCompletionRecord(userId, existing.start_date, now.date, now.minutes);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/duplicate', async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const taskId = req.params.id;
    const bodySchema = z.object({
      occurrenceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    });
    const body = bodySchema.parse(req.body || {});

    const [rows] = await pool.query<TaskDbRow[]>(
      'SELECT * FROM tasks WHERE id = ? AND user_id = ?',
      [taskId, userId],
    );
    const existing = rows[0];
    if (!existing) {
      throw new HttpError(404, 'Task not found');
    }

    const baseDate = body.occurrenceDate || existing.start_date;
    const durationMin = timeToMinutes(existing.end_time) - timeToMinutes(existing.start_time);
    const dayEndLimit = 24 * 60;

    // Find next non-overlapping slot on the same day starting right after the task (or earlier if at end of day)
    let candidateStart = timeToMinutes(existing.end_time);
    let foundStart: number | null = null;

    while (candidateStart + durationMin <= dayEndLimit) {
      const startStr = `${String(Math.floor(candidateStart / 60)).padStart(2, '0')}:${String(
        candidateStart % 60,
      ).padStart(2, '0')}`;
      const endMin = candidateStart + durationMin;
      const endStr = `${String(Math.floor(endMin / 60)).padStart(2, '0')}:${String(
        endMin % 60,
      ).padStart(2, '0')}`;
      const conflict = await findOverlappingTask(userId, baseDate, startStr, endStr);
      if (!conflict) {
        foundStart = candidateStart;
        break;
      }
      candidateStart += 15;
    }

    if (foundStart === null) {
      // Search from 06:00 forward
      candidateStart = 6 * 60;
      while (candidateStart + durationMin <= dayEndLimit) {
        const startStr = `${String(Math.floor(candidateStart / 60)).padStart(2, '0')}:${String(
          candidateStart % 60,
        ).padStart(2, '0')}`;
        const endMin = candidateStart + durationMin;
        const endStr = `${String(Math.floor(endMin / 60)).padStart(2, '0')}:${String(
          endMin % 60,
        ).padStart(2, '0')}`;
        const conflict = await findOverlappingTask(userId, baseDate, startStr, endStr);
        if (!conflict) {
          foundStart = candidateStart;
          break;
        }
        candidateStart += 15;
      }
    }

    if (foundStart === null) {
      throw new HttpError(409, 'No free time slot available on this day to duplicate the task');
    }

    const newEndMin = foundStart + durationMin;
    const newStartTime = `${String(Math.floor(foundStart / 60)).padStart(2, '0')}:${String(
      foundStart % 60,
    ).padStart(2, '0')}:00`;
    const newEndTime = `${String(Math.floor(newEndMin / 60)).padStart(2, '0')}:${String(
      newEndMin % 60,
    ).padStart(2, '0')}:00`;

    const newId = uuidv4();
    await pool.query(
      `INSERT INTO tasks (
        id, user_id, category_id, title, description, start_date, end_date, start_time, end_time,
        color, session_kind, reminder_enabled, reminder_minutes_before, is_recurring, allow_overlap
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, FALSE, FALSE)`,
      [
        newId,
        userId,
        existing.category_id,
        `${existing.title} (Copy)`,
        existing.description,
        baseDate,
        baseDate,
        newStartTime,
        newEndTime,
        existing.color,
        existing.session_kind,
        existing.reminder_enabled,
        existing.reminder_minutes_before,
      ],
    );

    const tz = await getUserTimezone(userId);
    const now = getNowInTimezone(tz);
    await syncDailyCompletionRecord(userId, baseDate, now.date, now.minutes);

    const refreshed = await getExpandedTasksInRange(userId, baseDate, baseDate);
    res.status(201).json({ task: refreshed.find((t) => t.taskId === newId) });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/completion', async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const taskId = req.params.id;
    const { occurrenceDate, completed } = toggleCompletionSchema.parse(req.body);

    const [rows] = await pool.query<TaskDbRow[]>(
      'SELECT id FROM tasks WHERE id = ? AND user_id = ?',
      [taskId, userId],
    );
    if (rows.length === 0) {
      throw new HttpError(404, 'Task not found');
    }

    const [prevCompRows] = await pool.query<RowDataPacket[]>(
      `SELECT completed FROM task_occurrence_completions
       WHERE task_id = ? AND occurrence_date = ?`,
      [taskId, occurrenceDate],
    );
    const wasAlreadyCompleted = Boolean(prevCompRows[0]?.completed);

    await pool.query(
      `INSERT INTO task_occurrence_completions (id, user_id, task_id, occurrence_date, completed, completed_at)
       VALUES (?, ?, ?, ?, ?, IF(? = TRUE, UTC_TIMESTAMP(), NULL))
       ON DUPLICATE KEY UPDATE
         completed = VALUES(completed),
         completed_at = IF(VALUES(completed) = TRUE, UTC_TIMESTAMP(), NULL)`,
      [uuidv4(), userId, taskId, occurrenceDate, completed, completed],
    );

    const tz = await getUserTimezone(userId);
    const now = getNowInTimezone(tz);
    const dailyProgress = await syncDailyCompletionRecord(userId, occurrenceDate, now.date, now.minutes);

    const celebration =
      completed && !wasAlreadyCompleted ? await getNextCelebrationForUser(userId) : null;

    res.json({ ok: true, completed, occurrenceDate, dailyProgress, celebration });
  } catch (err) {
    next(err);
  }
});

export default router;
