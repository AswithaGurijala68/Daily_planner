import type { Pool, PoolConnection, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/db.js';

export type CelebrationCharacterId =
  | 'doraemon'
  | 'dorami'
  | 'nobita'
  | 'shizuka'
  | 'gian'
  | 'suneo';

export interface CelebrationCharacterMeta {
  id: CelebrationCharacterId;
  name: string;
  imageUrl: string;
  accentColor: string;
  messages: string[];
}

export const CELEBRATION_CHARACTERS: Record<CelebrationCharacterId, CelebrationCharacterMeta> = {
  doraemon: {
    id: 'doraemon',
    name: 'Doraemon',
    imageUrl: '/characters/doraemon.jpg',
    accentColor: '#62B6F5',
    messages: [
      'Yay! You did it! ❤️',
      'Doraemon is doing a happy dance for you!',
      'Another shiny star in your 4D pocket!',
    ],
  },
  dorami: {
    id: 'dorami',
    name: 'Dorami',
    imageUrl: '/characters/dorami.jpg',
    accentColor: '#FFD95A',
    messages: [
      'One step closer to your dreams!',
      'Dorami says: Your focus is super sweet like melonpan!',
      'So proud of your consistency today!',
    ],
  },
  nobita: {
    id: 'nobita',
    name: 'Nobita',
    imageUrl: '/characters/nobita.jpg',
    accentColor: '#FACC15',
    messages: [
      'Nobita would be proud of you!',
      'Even Nobita gets inspired watching you finish your goals!',
      'Look at you crushing your timetable!',
    ],
  },
  shizuka: {
    id: 'shizuka',
    name: 'Shizuka',
    imageUrl: '/characters/shizuka.jpg',
    accentColor: '#FF8FB1',
    messages: [
      'Wonderful work! Keep shining gently!',
      'Shizuka is cheering for your dedication ❤️',
      'Graceful focus leads to amazing results!',
    ],
  },
  gian: {
    id: 'gian',
    name: 'Gian',
    imageUrl: '/characters/gian.jpg',
    accentColor: '#FB923C',
    messages: [
      'Big thumbs up! You nailed that session!',
      'Gian says: Nothing can stop you today!',
      'Strong finish! Keep that momentum rolling!',
    ],
  },
  suneo: {
    id: 'suneo',
    name: 'Suneo',
    imageUrl: '/characters/suneo.jpg',
    accentColor: '#34D399',
    messages: [
      'Super impressive! Top-student energy right there!',
      'Suneo says: That schedule mastery is next-level!',
      'Smooth, smart, and right on track!',
    ],
  },
};

const ALL_CHARACTER_IDS: CelebrationCharacterId[] = [
  'doraemon',
  'dorami',
  'nobita',
  'shizuka',
  'gian',
  'suneo',
];

function shuffleCharacters(avoidFirst?: CelebrationCharacterId): CelebrationCharacterId[] {
  const arr = [...ALL_CHARACTER_IDS];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  if (avoidFirst && arr[0] === avoidFirst && arr.length > 1) {
    [arr[0], arr[1]] = [arr[1], arr[0]];
  }
  return arr;
}

interface ProfileCelebrationRow extends RowDataPacket {
  celebration_char_index: number;
  celebration_char_order: string | CelebrationCharacterId[] | null;
}

/**
 * Advances the user's persisted character rotation in MySQL so every character
 * celebrates once before repeating, and state persists across page refreshes.
 */
export async function getNextCelebrationForUser(
  userId: string,
  connOrPool: Pool | PoolConnection = pool,
): Promise<{
  character: CelebrationCharacterMeta;
  message: string;
}> {
  const [rows] = await connOrPool.query<ProfileCelebrationRow[]>(
    `SELECT celebration_char_index, celebration_char_order
     FROM user_profiles
     WHERE user_id = ?`,
    [userId],
  );

  let order: CelebrationCharacterId[] = [];
  const rawOrder = rows[0]?.celebration_char_order;
  if (Array.isArray(rawOrder)) {
    order = rawOrder.filter((id): id is CelebrationCharacterId => id in CELEBRATION_CHARACTERS);
  } else if (typeof rawOrder === 'string') {
    try {
      const parsed = JSON.parse(rawOrder) as unknown[];
      order = parsed.filter(
        (id): id is CelebrationCharacterId =>
          typeof id === 'string' && id in CELEBRATION_CHARACTERS,
      );
    } catch {
      order = [];
    }
  }

  let index = Number(rows[0]?.celebration_char_index || 0);

  if (order.length !== ALL_CHARACTER_IDS.length) {
    order = shuffleCharacters();
    index = 0;
  }

  const chosenId = order[index % order.length];
  let nextIndex = index + 1;
  let nextOrder = order;

  if (nextIndex >= order.length) {
    nextOrder = shuffleCharacters(chosenId);
    nextIndex = 0;
  }

  await connOrPool.query(
    `UPDATE user_profiles
     SET celebration_char_index = ?, celebration_char_order = ?
     WHERE user_id = ?`,
    [nextIndex, JSON.stringify(nextOrder), userId],
  );

  const meta = CELEBRATION_CHARACTERS[chosenId];
  const message = meta.messages[Math.floor(Math.random() * meta.messages.length)];
  return { character: meta, message };
}
