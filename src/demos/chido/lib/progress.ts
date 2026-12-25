import type { Profile } from './profile.ts';
import { isPass } from './session-state.ts';
import type { DemoItem } from './types.ts';

const LESSON_XP = 30;
const REVIEW_XP = 10;

export interface FinishedRun {
  mode: 'lesson' | 'review';
  items: readonly DemoItem[];
  missed: ReadonlySet<string>;
  percent: number;
}

export function addFinishedRun(profile: Profile, { mode, items, missed, percent }: FinishedRun): Profile {
  const isLesson = mode === 'lesson';
  const remembered = items.map(({ id }) => id).filter((id) => !missed.has(id));
  const lessonXp = isPass(percent) ? LESSON_XP : 0;
  return {
    ...profile,
    lessonsDone: profile.lessonsDone + (isLesson ? 1 : 0),
    wordsLearned: [...new Set([...profile.wordsLearned, ...remembered])],
    xp: profile.xp + (isLesson ? lessonXp : REVIEW_XP),
  };
}

export function countLearned(items: readonly DemoItem[], learned: readonly string[]): number {
  return items.filter(({ id }) => learned.includes(id)).length;
}
