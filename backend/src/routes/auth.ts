import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import type { RowDataPacket } from 'mysql2/promise';
import nodemailer from 'nodemailer';
import { v4 as uuidv4 } from 'uuid';
import { pool } from '../config/db.js';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { seedUserDefaults } from '../services/seedService.js';
import { isValidTimezone } from '../utils/dateUtils.js';
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  signupSchema,
  updateProfileSchema,
} from '../utils/validation.js';

const router = Router();

function signJwt(userId: string, email: string): string {
  return jwt.sign({ userId, email }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

interface UserProfileRow extends RowDataPacket {
  id: string;
  email: string;
  password_hash: string;
  display_name: string;
  study_goal: string | null;
  avatar_theme: 'bell' | 'pocket' | 'dorayaki' | 'ribbon';
  timezone: string;
  created_at: string;
}

async function fetchUserDto(userId: string) {
  const [rows] = await pool.query<UserProfileRow[]>(
    `SELECT u.id, u.email, u.created_at, p.display_name, p.study_goal, p.avatar_theme, p.timezone
     FROM users u
     JOIN user_profiles p ON u.id = p.user_id
     WHERE u.id = ?`,
    [userId],
  );
  const user = rows[0];
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    displayName: user.display_name,
    studyGoal: user.study_goal,
    avatarTheme: user.avatar_theme,
    timezone: user.timezone,
    createdAt: user.created_at,
  };
}

router.post('/signup', async (req, res, next) => {
  try {
    const data = signupSchema.parse(req.body);
    const email = data.email.toLowerCase();
    const tz = data.timezone && isValidTimezone(data.timezone) ? data.timezone : 'UTC';

    const [existing] = await pool.query<RowDataPacket[]>('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      throw new HttpError(409, 'An account with this email already exists');
    }

    const userId = uuidv4();
    const passwordHash = await bcrypt.hash(data.password, 10);

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query('INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)', [
        userId,
        email,
        passwordHash,
      ]);
      await conn.query(
        'INSERT INTO user_profiles (user_id, display_name, timezone) VALUES (?, ?, ?)',
        [userId, data.displayName, tz],
      );
      await seedUserDefaults(conn, userId, tz);
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    const token = signJwt(userId, email);
    const user = await fetchUserDto(userId);
    res.status(201).json({ token, user });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const email = data.email.toLowerCase();

    const [rows] = await pool.query<UserProfileRow[]>(
      `SELECT u.id, u.email, u.password_hash
       FROM users u
       WHERE u.email = ?`,
      [email],
    );

    const userRow = rows[0];
    if (!userRow) {
      throw new HttpError(401, 'Invalid email or password');
    }

    const valid = await bcrypt.compare(data.password, userRow.password_hash);
    if (!valid) {
      throw new HttpError(401, 'Invalid email or password');
    }

    const token = signJwt(userRow.id, userRow.email);
    const user = await fetchUserDto(userRow.id);
    res.json({ token, user });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', requireAuth, (_req, res) => {
  res.json({ ok: true });
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await fetchUserDto(req.user!.userId);
    if (!user) {
      throw new HttpError(404, 'User not found');
    }
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

router.put('/profile', requireAuth, async (req, res, next) => {
  try {
    const data = updateProfileSchema.parse(req.body);
    const userId = req.user!.userId;

    if (data.timezone && !isValidTimezone(data.timezone)) {
      throw new HttpError(400, 'Invalid IANA timezone');
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      if (data.newPassword) {
        if (!data.currentPassword) {
          throw new HttpError(400, 'Current password is required to set a new password');
        }
        const [rows] = await conn.query<RowDataPacket[]>('SELECT password_hash FROM users WHERE id = ?', [
          userId,
        ]);
        const currentHash = String(rows[0]?.password_hash || '');
        const match = await bcrypt.compare(data.currentPassword, currentHash);
        if (!match) {
          throw new HttpError(401, 'Current password is incorrect');
        }
        const nextHash = await bcrypt.hash(data.newPassword, 10);
        await conn.query('UPDATE users SET password_hash = ? WHERE id = ?', [nextHash, userId]);
      }

      const updates: string[] = [];
      const params: unknown[] = [];
      if (data.displayName !== undefined) {
        updates.push('display_name = ?');
        params.push(data.displayName);
      }
      if (data.studyGoal !== undefined) {
        updates.push('study_goal = ?');
        params.push(data.studyGoal);
      }
      if (data.avatarTheme !== undefined) {
        updates.push('avatar_theme = ?');
        params.push(data.avatarTheme);
      }
      if (data.timezone !== undefined) {
        updates.push('timezone = ?');
        params.push(data.timezone);
        await conn.query('UPDATE notification_preferences SET timezone = ? WHERE user_id = ?', [
          data.timezone,
          userId,
        ]);
      }

      if (updates.length > 0) {
        params.push(userId);
        await conn.query(`UPDATE user_profiles SET ${updates.join(', ')} WHERE user_id = ?`, params);
      }

      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    const user = await fetchUserDto(userId);
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

router.post('/forgot-password', async (req, res, next) => {
  try {
    const { email } = forgotPasswordSchema.parse(req.body);
    const normalized = email.toLowerCase();

    const [rows] = await pool.query<RowDataPacket[]>('SELECT id, email FROM users WHERE email = ?', [
      normalized,
    ]);

    if (rows.length === 0) {
      // Do not reveal whether the email exists
      res.json({
        message: 'If an account exists for that email, password reset instructions have been prepared.',
        emailConfigured: Boolean(env.smtp.host),
      });
      return;
    }

    const userId = String(rows[0].id);
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    await pool.query(
      `INSERT INTO password_resets (id, user_id, token_hash, expires_at)
       VALUES (?, ?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 MINUTE))`,
      [uuidv4(), userId, tokenHash],
    );

    const resetUrl = `${env.appUrl}/reset-password?token=${rawToken}`;

    if (env.smtp.host) {
      const transporter = nodemailer.createTransport({
        host: env.smtp.host,
        port: env.smtp.port,
        secure: env.smtp.port === 465,
        auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
      });
      await transporter.sendMail({
        from: env.smtp.from,
        to: normalized,
        subject: 'Reset your Doraemon Planner password',
        text: `Use this link within 30 minutes to reset your password: ${resetUrl}`,
        html: `<p>Use this link within 30 minutes to reset your password:</p><p><a href="${resetUrl}">${resetUrl}</a></p>`,
      });

      res.json({
        message: 'If an account exists for that email, a password reset link has been sent.',
        emailConfigured: true,
      });
      return;
    }

    console.log(`[auth] Password reset link for ${normalized}: ${resetUrl}`);
    res.json({
      message:
        'SMTP is not configured in this local environment. Use the local development reset link below to reset your password.',
      emailConfigured: false,
      ...(env.nodeEnv !== 'production' ? { devResetToken: rawToken, devResetUrl: resetUrl } : {}),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/reset-password', async (req, res, next) => {
  try {
    const { token, newPassword } = resetPasswordSchema.parse(req.body);
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT id, user_id FROM password_resets
       WHERE token_hash = ? AND used_at IS NULL AND expires_at > UTC_TIMESTAMP()
       LIMIT 1`,
      [tokenHash],
    );

    if (rows.length === 0) {
      throw new HttpError(400, 'Reset token is invalid or has expired');
    }

    const resetId = String(rows[0].id);
    const userId = String(rows[0].user_id);
    const passwordHash = await bcrypt.hash(newPassword, 10);

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, userId]);
      await conn.query('UPDATE password_resets SET used_at = UTC_TIMESTAMP() WHERE id = ?', [resetId]);
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    res.json({ ok: true, message: 'Your password has been updated. You can now log in.' });
  } catch (err) {
    next(err);
  }
});

export default router;
