import type { PoolConnection } from 'mysql2/promise';
import { v4 as uuidv4 } from 'uuid';

export const DEFAULT_CATEGORIES: Array<{
  name: string;
  color: string;
  kind: 'work' | 'lunch' | 'break';
}> = [
  { name: 'Study', color: '#93C5FD', kind: 'work' },
  { name: 'Coding', color: '#7DD3FC', kind: 'work' },
  { name: 'Assignments', color: '#F9A8D4', kind: 'work' },
  { name: 'Revision', color: '#C4B5FD', kind: 'work' },
  { name: 'Exams', color: '#FDA4AF', kind: 'work' },
  { name: 'Personal', color: '#86EFAC', kind: 'work' },
  { name: 'Lunch', color: '#FDE68A', kind: 'lunch' },
  { name: 'Break', color: '#FED7AA', kind: 'break' },
  { name: 'Other', color: '#CBD5E1', kind: 'work' },
];

export async function seedUserDefaults(
  conn: PoolConnection,
  userId: string,
  timezone = 'UTC',
): Promise<void> {
  for (let i = 0; i < DEFAULT_CATEGORIES.length; i += 1) {
    const cat = DEFAULT_CATEGORIES[i];
    await conn.query(
      `INSERT INTO task_categories (id, user_id, name, color, kind, is_default, sort_order)
       VALUES (?, ?, ?, ?, ?, TRUE, ?)`,
      [uuidv4(), userId, cat.name, cat.color, cat.kind, i],
    );
  }

  await conn.query(
    `INSERT INTO notification_preferences (user_id, timezone)
     VALUES (?, ?)`,
    [userId, timezone],
  );
}
