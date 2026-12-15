import mysql from 'mysql2/promise';
import { env } from './env.js';

export const pool = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  database: env.db.database,
  user: env.db.user,
  password: env.db.password,
  ...(env.db.ssl
    ? {
        ssl: {
          rejectUnauthorized: env.db.sslRejectUnauthorized,
          ...(env.db.sslCa ? { ca: env.db.sslCa } : {}),
        },
      }
    : {}),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true,
  multipleStatements: true,
  timezone: 'Z',
});

export async function checkDatabaseHealth(): Promise<boolean> {
  const conn = await pool.getConnection();
  try {
    await conn.ping();
    return true;
  } finally {
    conn.release();
  }
}

export async function waitForDatabase(maxRetries = 15, delayMs = 2000): Promise<void> {
  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    try {
      await checkDatabaseHealth();
      if (attempt > 1) {
        console.log(`[db] Connected to MySQL on attempt ${attempt}`);
      }
      return;
    } catch (err) {
      if (attempt === maxRetries) {
        throw err;
      }
      console.log(
        `[db] Waiting for MySQL (${env.db.host}:${env.db.port})... attempt ${attempt}/${maxRetries}`,
      );
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}
