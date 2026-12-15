import { Router } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { pool } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { getNextCelebrationForUser } from '../services/celebrationService.js';
import {
  monthlyTaskCreateSchema,
  monthlyTaskStatusSchema,
  monthlyTaskUpdateSchema,
} from '../utils/validation.js';

const router = Router();
router.use(requireAuth);

interface MonthlyTaskRow extends RowDataPacket {
  id: string;
  user_id: string;
  year: number;
  month: number;
  week_number: number;
  title: string;
  description: string | null;
  color: string;
  status: 'pending' | 'completed';
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

function toDto(row: MonthlyTaskRow) {
  return {
    id: row.id,
    year: Number(row.year),
    month: Number(row.month),
    weekNumber: Number(row.week_number),
    title: row.title,
    description: row.description,
    color: row.color,
    status: row.status,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

router.get('/', async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const query = z
      .object({
        year: z.coerce.number().int().min(2000).max(2100).optional(),
        month: z.coerce.number().int().min(1).max(12).optional(),
      })
      .parse(req.query);

    const conditions = ['user_id = ?'];
    const params: unknown[] = [userId];

    if (query.year !== undefined) {
      conditions.push('year = ?');
      params.push(query.year);
    }
    if (query.month !== undefined) {
      conditions.push('month = ?');
      params.push(query.month);
    }

    const [rows] = await pool.query<MonthlyTaskRow[]>(
      `SELECT * FROM monthly_tasks
       WHERE ${conditions.join(' AND ')}
       ORDER BY year ASC, month ASC, week_number ASC, created_at ASC`,
      params,
    );

    res.json({ tasks: rows.map(toDto) });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const data = monthlyTaskCreateSchema.parse(req.body);
    const id = uuidv4();

    await pool.query(
      `INSERT INTO monthly_tasks (id, user_id, year, month, week_number, title, description, color, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [id, userId, data.year, data.month, data.weekNumber, data.title, data.description ?? null, data.color],
    );

    const [rows] = await pool.query<MonthlyTaskRow[]>(
      'SELECT * FROM monthly_tasks WHERE id = ? AND user_id = ?',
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
    const data = monthlyTaskUpdateSchema.parse(req.body);

    const [existing] = await pool.query<MonthlyTaskRow[]>(
      'SELECT * FROM monthly_tasks WHERE id = ? AND user_id = ?',
      [taskId, userId],
    );
    const current = existing[0];
    if (!current) {
      throw new HttpError(404, 'Monthly task not found');
    }

    const nextYear = data.year ?? current.year;
    const nextMonth = data.month ?? current.month;
    const nextWeek = data.weekNumber ?? current.week_number;
    const nextTitle = data.title ?? current.title;
    const nextDesc = data.description !== undefined ? data.description : current.description;
    const nextColor = data.color ?? current.color;
    const nextStatus = data.status ?? current.status;

    await pool.query(
      `UPDATE monthly_tasks
       SET year = ?, month = ?, week_number = ?, title = ?, description = ?, color = ?,
           status = ?, completed_at = IF(? = 'completed', COALESCE(completed_at, UTC_TIMESTAMP()), NULL)
       WHERE id = ? AND user_id = ?`,
      [
        nextYear,
        nextMonth,
        nextWeek,
        nextTitle,
        nextDesc,
        nextColor,
        nextStatus,
        nextStatus,
        taskId,
        userId,
      ],
    );

    const [rows] = await pool.query<MonthlyTaskRow[]>(
      'SELECT * FROM monthly_tasks WHERE id = ? AND user_id = ?',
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
    const { status } = monthlyTaskStatusSchema.parse(req.body);

    const [prevRows] = await pool.query<MonthlyTaskRow[]>(
      'SELECT status FROM monthly_tasks WHERE id = ? AND user_id = ?',
      [taskId, userId],
    );
    if (prevRows.length === 0) {
      throw new HttpError(404, 'Monthly task not found');
    }
    const wasCompleted = prevRows[0].status === 'completed';

    await pool.query(
      `UPDATE monthly_tasks
       SET status = ?,
           completed_at = IF(? = 'completed', UTC_TIMESTAMP(), NULL)
       WHERE id = ? AND user_id = ?`,
      [status, status, taskId, userId],
    );

    const [rows] = await pool.query<MonthlyTaskRow[]>(
      'SELECT * FROM monthly_tasks WHERE id = ? AND user_id = ?',
      [taskId, userId],
    );

    const celebration =
      status === 'completed' && !wasCompleted ? await getNextCelebrationForUser(userId) : null;

    res.json({ task: toDto(rows[0]), celebration });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const taskId = req.params.id;

    const [result] = await pool.query(
      'DELETE FROM monthly_tasks WHERE id = ? AND user_id = ?',
      [taskId, userId],
    );
    if ((result as { affectedRows: number }).affectedRows === 0) {
      throw new HttpError(404, 'Monthly task not found');
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
