import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveMigrationsDir(): string {
  const localDir = path.join(__dirname, 'migrations');
  if (existsSync(localDir)) {
    return localDir;
  }
  const srcFallbackDir = path.resolve(__dirname, '../../src/db/migrations');
  if (existsSync(srcFallbackDir)) {
    return srcFallbackDir;
  }
  throw new Error(
    `Migrations directory not found. Checked "${localDir}" and "${srcFallbackDir}".`,
  );
}

export async function runMigrations(): Promise<void> {
  const migrationsDir = resolveMigrationsDir();
  const files = (await fs.readdir(migrationsDir))
    .filter((file) => file.endsWith('.sql'))
    .sort();

  if (files.length === 0) {
    throw new Error(`No .sql migration files found in "${migrationsDir}".`);
  }

  const conn = await pool.getConnection();
  try {
    await conn.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version VARCHAR(64) PRIMARY KEY,
        applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    const [rows] = await conn.query<mysqlRow[]>('SELECT version FROM schema_migrations');
    const applied = new Set(rows.map((r) => String(r.version)));

    for (const file of files) {
      if (applied.has(file)) continue;
      const sql = await fs.readFile(path.join(migrationsDir, file), 'utf8');
      await conn.beginTransaction();
      try {
        await conn.query(sql);
        await conn.query('INSERT INTO schema_migrations (version) VALUES (?)', [file]);
        await conn.commit();
        console.log(`[migrations] Applied ${file}`);
      } catch (err) {
        await conn.rollback();
        throw err;
      }
    }
  } finally {
    conn.release();
  }
}

interface mysqlRow extends RowDataPacket {
  version: string;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runMigrations()
    .then(() => {
      console.log('[migrations] Complete');
      process.exit(0);
    })
    .catch((err) => {
      console.error('[migrations] Failed:', err);
      process.exit(1);
    });
}
