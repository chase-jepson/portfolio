import type { Profile } from './profile.ts';

const XP_PER_LEVEL = 907;
const MAX_LEVEL = 15;
const LEVELS_PER_NAME = 3;
const LEVEL_NAMES = ['Turista', 'Nómada', 'Defeño', 'Local', 'Chilango de Hueso'];

export interface Level {
  level: number;
  name: string;
  xpInLevel: number;
  xpToNext: number | null;
}

export function levelOf(xp: number): Level {
  const level = Math.min(MAX_LEVEL, Math.floor(xp / XP_PER_LEVEL) + 1);
  const xpInLevel = xp - (level - 1) * XP_PER_LEVEL;
  return {
    level,
    name: LEVEL_NAMES[Math.floor((level - 1) / LEVELS_PER_NAME)],
    xpInLevel,
    xpToNext: level === MAX_LEVEL ? null : XP_PER_LEVEL - xpInLevel,
  };
}

export interface ShownStats {
  isSample: boolean;
  streakDays: number;
  lessonsDone: number;
  wordsLearned: number;
  xp: number;
}

const SAMPLE_STATS = { lessonsDone: 3, wordsLearned: 12, xp: 90 };

export function shownStats({ playedOn, streakDays, lessonsDone, wordsLearned, xp }: Profile): ShownStats {
  if (playedOn === null) return { isSample: true, streakDays, ...SAMPLE_STATS };
  return { isSample: false, streakDays, lessonsDone, wordsLearned: wordsLearned.length, xp };
}
