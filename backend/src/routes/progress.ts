import { Router } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { pool } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import {
  getWeeklyProgressSummary,
  syncDailyCompletionRecord,
} from '../services/progressService.js';
import { addDaysToPlainDate, getDayOfWeek, getNowInTimezone } from '../utils/dateUtils.js';

const router = Router();
router.use(requireAuth);

async function getUserTimezone(userId: string): Promise<string> {
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT timezone FROM notification_preferences WHERE user_id = ?',
    [userId],
  );
  return String(rows[0]?.timezone || 'UTC');
}

router.get('/summary', async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const tz = await getUserTimezone(userId);
    const now = getNowInTimezone(tz);

    const querySchema = z.object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      weekEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    });
    const parsed = querySchema.parse(req.query);
    const targetDate = parsed.date || now.date;
    const dow = getDayOfWeek(targetDate);
    const defaultWeekStart = addDaysToPlainDate(targetDate, -dow);
    const weekStart = parsed.weekStart || defaultWeekStart;
    const weekEnd = parsed.weekEnd || addDaysToPlainDate(weekStart, 6);

    const daily = await syncDailyCompletionRecord(userId, targetDate, now.date, now.minutes);
    const weekly = await getWeeklyProgressSummary(userId, weekStart, weekEnd, now.date, now.minutes);

    const [recentQuotes] = await pool.query<RowDataPacket[]>(
      `SELECT quote_index FROM daily_completions
       WHERE user_id = ? AND quote_index IS NOT NULL
       ORDER BY completion_date DESC
       LIMIT 15`,
      [userId],
    );

    res.json({
      daily,
      weekly,
      recentQuoteIndices: recentQuotes.map((r) => Number(r.quote_index)),
      now,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/celebrate', async (req, res, next) => {
  try {
    const userId = req.user!.userId;
    const body = z
      .object({
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        quoteIndex: z.number().int().min(0),
      })
      .parse(req.body);

    await pool.query(
      `UPDATE daily_completions
       SET celebrated_at = COALESCE(celebrated_at, UTC_TIMESTAMP()), quote_index = ?
       WHERE user_id = ? AND completion_date = ? AND all_completed = TRUE`,
      [body.quoteIndex, userId, body.date],
    );

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
