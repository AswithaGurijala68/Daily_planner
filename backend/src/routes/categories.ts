import { Router } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { v4 as uuidv4 } from 'uuid';
import { pool } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { categorySchema } from '../utils/validation.js';

const router = Router();

router.use(requireAuth);

interface CategoryRow extends RowDataPacket {
  id: string;
  user_id: string;
  name: string;
  color: string;
  kind: 'work' | 'lunch' | 'break';
  is_default: number;
  sort_order: number;
  task_count: number;
}

function toDto(row: CategoryRow) {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    kind: row.kind,
    isDefault: Boolean(row.is_default),
    sortOrder: row.sort_order,
    taskCount: Number(row.task_count || 0),
  };
}

router.get('/', async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const [rows] = await pool.query<CategoryRow[]>(
      `SELECT c.*, COUNT(t.id) AS task_count
       FROM task_categories c
       LEFT JOIN tasks t ON t.category_id = c.id AND t.is_deleted_occurrence = FALSE
       WHERE c.user_id = ?
       GROUP BY c.id
       ORDER BY c.sort_order ASC, c.created_at ASC`,
      [userId],
    );
    res.json({ categories: rows.map(toDto) });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const data = categorySchema.parse(req.body);

    const [dup] = await pool.query<RowDataPacket[]>(
      'SELECT id FROM task_categories WHERE user_id = ? AND LOWER(name) = LOWER(?)',
      [userId, data.name],
    );
    if (dup.length > 0) {
      throw new HttpError(409, 'A category with that name already exists');
    }

    const [maxOrderRows] = await pool.query<RowDataPacket[]>(
      'SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM task_categories WHERE user_id = ?',
      [userId],
    );
    const sortOrder = Number(maxOrderRows[0]?.max_order || 0) + 1;
    const id = uuidv4();

    await pool.query(
      `INSERT INTO task_categories (id, user_id, name, color, kind, is_default, sort_order)
       VALUES (?, ?, ?, ?, ?, FALSE, ?)`,
      [id, userId, data.name, data.color, data.kind, sortOrder],
    );

    const [rows] = await pool.query<CategoryRow[]>(
      `SELECT c.*, 0 AS task_count FROM task_categories c WHERE c.id = ? AND c.user_id = ?`,
      [id, userId],
    );
    res.status(201).json({ category: toDto(rows[0]) });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const categoryId = req.params.id;
    const data = categorySchema.partial().parse(req.body);

    const [existing] = await pool.query<CategoryRow[]>(
      'SELECT * FROM task_categories WHERE id = ? AND user_id = ?',
      [categoryId, userId],
    );
    if (existing.length === 0) {
      throw new HttpError(404, 'Category not found');
    }

    if (data.name) {
      const [dup] = await pool.query<RowDataPacket[]>(
        'SELECT id FROM task_categories WHERE user_id = ? AND LOWER(name) = LOWER(?) AND id != ?',
        [userId, data.name, categoryId],
      );
      if (dup.length > 0) {
        throw new HttpError(409, 'Another category already uses this name');
      }
    }

    const nextName = data.name ?? existing[0].name;
    const nextColor = data.color ?? existing[0].color;
    const nextKind = data.kind ?? existing[0].kind;

    await pool.query(
      `UPDATE task_categories SET name = ?, color = ?, kind = ? WHERE id = ? AND user_id = ?`,
      [nextName, nextColor, nextKind, categoryId, userId],
    );

    // Sync color onto tasks using this category if color changed
    if (data.color) {
      await pool.query(
        'UPDATE tasks SET color = ?, session_kind = ? WHERE category_id = ? AND user_id = ?',
        [nextColor, nextKind, categoryId, userId],
      );
    }

    const [rows] = await pool.query<CategoryRow[]>(
      `SELECT c.*, COUNT(t.id) AS task_count
       FROM task_categories c
       LEFT JOIN tasks t ON t.category_id = c.id AND t.is_deleted_occurrence = FALSE
       WHERE c.id = ? AND c.user_id = ?
       GROUP BY c.id`,
      [categoryId, userId],
    );
    res.json({ category: toDto(rows[0]) });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const categoryId = req.params.id;

    const [existing] = await pool.query<RowDataPacket[]>(
      'SELECT id FROM task_categories WHERE id = ? AND user_id = ?',
      [categoryId, userId],
    );
    if (existing.length === 0) {
      throw new HttpError(404, 'Category not found');
    }

    const [usage] = await pool.query<RowDataPacket[]>(
      'SELECT COUNT(*) AS cnt FROM tasks WHERE category_id = ? AND user_id = ? AND is_deleted_occurrence = FALSE',
      [categoryId, userId],
    );
    if (Number(usage[0]?.cnt || 0) > 0) {
      throw new HttpError(
        409,
        'This category is currently used by existing tasks. Reassign or delete those tasks before deleting the category.',
      );
    }

    await pool.query('DELETE FROM task_categories WHERE id = ? AND user_id = ?', [categoryId, userId]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
