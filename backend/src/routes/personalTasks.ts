import { Router } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { v4 as uuidv4 } from 'uuid';
import { pool } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { getNextCelebrationForUser } from '../services/celebrationService.js';
import { formatTimeHHMM, normalizeTimeHHMMSS } from '../utils/dateUtils.js';
import {
  personalTaskCreateSchema,
  personalTaskRemindAgainSchema,
  personalTaskStatusSchema,
  personalTaskUpdateSchema,
} from '../utils/validation.js';

const router = Router();
router.use(requireAuth);

export interface PersonalTaskRow extends RowDataPacket {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  due_date: string;
  reminder_time: string;
  status: 'pending' | 'completed';
  completed_at: string | null;
  reminder_enabled: number;
  created_at: string;
  updated_at: string;
}

function toDto(row: PersonalTaskRow) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    dueDate: row.due_date,
    reminderTime: formatTimeHHMM(row.reminder_time),
    status: row.status,
    completedAt: row.completed_at,
    reminderEnabled: Boolean(row.reminder_enabled),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

router.get('/', async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const [rows] = await pool.query<PersonalTaskRow[]>(
      `SELECT * FROM personal_tasks
       WHERE user_id = ?
       ORDER BY status ASC, due_date ASC, reminder_time ASC`,
      [userId],
    );
    res.json({ tasks: rows.map(toDto) });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const data = personalTaskCreateSchema.parse(req.body);
    const id = uuidv4();

    await pool.query(
      `INSERT INTO personal_tasks (id, user_id, title, description, due_date, reminder_time, status, reminder_enabled)
       VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`,
      [
        id,
        userId,
        data.title,
        data.description ?? null,
        data.dueDate,
        normalizeTimeHHMMSS(data.reminderTime),
        data.reminderEnabled,
      ],
    );

    const [rows] = await pool.query<PersonalTaskRow[]>(
      'SELECT * FROM personal_tasks WHERE id = ? AND user_id = ?',
      [id, userId],
    );
    res.status(201).json({ task: toDto(rows[0]) });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const taskId = req.params.id;
    const data = personalTaskUpdateSchema.parse(req.body);

    const [existing] = await pool.query<PersonalTaskRow[]>(
      'SELECT * FROM personal_tasks WHERE id = ? AND user_id = ?',
      [taskId, userId],
    );
    const current = existing[0];
    if (!current) {
      throw new HttpError(404, 'Personal task not found');
    }

    const nextTitle = data.title ?? current.title;
    const nextDesc = data.description !== undefined ? data.description : current.description;
    const nextDate = data.dueDate ?? current.due_date;
    const nextTime = data.reminderTime
      ? normalizeTimeHHMMSS(data.reminderTime)
      : current.reminder_time;
    const nextStatus = data.status ?? current.status;
    const nextRemEnabled = data.reminderEnabled ?? Boolean(current.reminder_enabled);

    await pool.query(
      `UPDATE personal_tasks
       SET title = ?, description = ?, due_date = ?, reminder_time = ?,
           status = ?, completed_at = IF(? = 'completed', COALESCE(completed_at, UTC_TIMESTAMP()), NULL),
           reminder_enabled = ?
       WHERE id = ? AND user_id = ?`,
      [
        nextTitle,
        nextDesc,
        nextDate,
        nextTime,
        nextStatus,
        nextStatus,
        nextRemEnabled,
        taskId,
        userId,
      ],
    );

    if (data.dueDate || data.reminderTime) {
      await pool.query(
        'DELETE FROM personal_sent_notifications WHERE personal_task_id = ? AND user_id = ?',
        [taskId, userId],
      );
    }

    const [rows] = await pool.query<PersonalTaskRow[]>(
      'SELECT * FROM personal_tasks WHERE id = ? AND user_id = ?',
      [taskId, userId],
    );
    res.json({ task: toDto(rows[0]) });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/status', async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const taskId = req.params.id;
    const { status } = personalTaskStatusSchema.parse(req.body);

    const [prevRows] = await pool.query<PersonalTaskRow[]>(
      'SELECT status FROM personal_tasks WHERE id = ? AND user_id = ?',
      [taskId, userId],
    );
    if (prevRows.length === 0) {
      throw new HttpError(404, 'Personal task not found');
    }
    const wasCompleted = prevRows[0].status === 'completed';

    await pool.query(
      `UPDATE personal_tasks
       SET status = ?,
           completed_at = IF(? = 'completed', UTC_TIMESTAMP(), NULL)
       WHERE id = ? AND user_id = ?`,
      [status, status, taskId, userId],
    );

    const [rows] = await pool.query<PersonalTaskRow[]>(
      'SELECT * FROM personal_tasks WHERE id = ? AND user_id = ?',
      [taskId, userId],
    );

    const celebration =
      status === 'completed' && !wasCompleted ? await getNextCelebrationForUser(userId) : null;

    res.json({ task: toDto(rows[0]), celebration });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/remind-again', async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const taskId = req.params.id;
    const { dueDate, reminderTime } = personalTaskRemindAgainSchema.parse(req.body);

    const [existing] = await pool.query<PersonalTaskRow[]>(
      'SELECT id FROM personal_tasks WHERE id = ? AND user_id = ?',
      [taskId, userId],
    );
    if (existing.length === 0) {
      throw new HttpError(404, 'Personal task not found');
    }

    const normTime = normalizeTimeHHMMSS(reminderTime);
    await pool.query(
      `UPDATE personal_tasks
       SET due_date = ?, reminder_time = ?, status = 'pending', completed_at = NULL, reminder_enabled = TRUE
       WHERE id = ? AND user_id = ?`,
      [dueDate, normTime, taskId, userId],
    );

    // Clear previous notification log so the new reminder fires cleanly
    await pool.query(
      'DELETE FROM personal_sent_notifications WHERE personal_task_id = ? AND user_id = ?',
      [taskId, userId],
    );

    const [rows] = await pool.query<PersonalTaskRow[]>(
      'SELECT * FROM personal_tasks WHERE id = ? AND user_id = ?',
      [taskId, userId],
    );
    res.json({ task: toDto(rows[0]) });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const taskId = req.params.id;

    const [result] = await pool.query(
      'DELETE FROM personal_tasks WHERE id = ? AND user_id = ?',
      [taskId, userId],
    );
    if ((result as { affectedRows: number }).affectedRows === 0) {
      throw new HttpError(404, 'Personal task not found');
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
