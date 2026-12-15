import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load backend/.env if present, then root ../.env as fallback (never overriding Render/Docker env vars)
dotenv.config();
const rootEnvPath = path.resolve(__dirname, '../../../.env');
if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
}

function parseDatabaseUrl(rawUrl?: string) {
  if (!rawUrl) return null;
  try {
    const url = new URL(rawUrl);
    if (!url.protocol.startsWith('mysql')) return null;
    return {
      host: url.hostname,
      port: Number(url.port || 3306),
      database: url.pathname.replace(/^\//, ''),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      sslRequired:
        url.searchParams.get('ssl-mode')?.toUpperCase() === 'REQUIRED' ||
        url.searchParams.get('ssl') === 'true',
    };
  } catch {
    return null;
  }
}

const parsedDbUrl = parseDatabaseUrl(process.env.DATABASE_URL);
const jwtSecret = process.env.JWT_SECRET || 'dev_insecure_secret_change_me_in_production_32chars';

if (
  process.env.NODE_ENV === 'production' &&
  (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)
) {
  throw new Error('JWT_SECRET must be at least 32 characters in production.');
}

const sslEnabled =
  process.env.DB_SSL === 'true' ||
  process.env.DB_SSL === '1' ||
  Boolean(parsedDbUrl?.sslRequired);

const rawCa = process.env.DB_SSL_CA?.trim() || '';
const sslCa = rawCa
  ? rawCa.includes('BEGIN CERTIFICATE')
    ? rawCa.replace(/\\n/g, '\n')
    : Buffer.from(rawCa, 'base64').toString('utf8')
  : undefined;

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  db: {
    host: process.env.DB_HOST || parsedDbUrl?.host || 'localhost',
    port: Number(process.env.DB_PORT || parsedDbUrl?.port || 3306),
    database: process.env.DB_NAME || parsedDbUrl?.database || 'doraemon_planner',
    user: process.env.DB_USER || parsedDbUrl?.user || 'planner_user',
    password: process.env.DB_PASSWORD || parsedDbUrl?.password || 'planner_pass_change_me',
    ssl: sslEnabled,
    sslCa,
    sslRejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
  },
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean),
  appUrl: (process.env.APP_URL || 'http://localhost:5173').trim().replace(/\/+$/, ''),
  enableScheduler: process.env.ENABLE_SCHEDULER !== 'false',
  schedulerSecret: process.env.SCHEDULER_SECRET || '',
  vapidSubject: process.env.VAPID_SUBJECT || 'mailto:student@doraemon-planner.local',
  vapidPublicKey: process.env.VAPID_PUBLIC_KEY || '',
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY || '',
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'MissPravs Planner <noreply@misspravs.local>',
  },
};
