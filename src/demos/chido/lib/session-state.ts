import type { Exercise } from './session.ts';
import { answerKey } from './text.ts';

const PASSING_PERCENT = 80;
export const isPass = (percent: number): boolean => percent >= PASSING_PERCENT;
export const SKIPPED = '';

export interface SessionState {
  exercises: readonly Exercise[];
  index: number;
  correct: number;
  missed: ReadonlySet<string>;
  feedback: 'none' | 'correct' | 'incorrect';
  complete: boolean;
}

export function startSession(exercises: readonly Exercise[]): SessionState {
  return { exercises, index: 0, correct: 0, missed: new Set(), feedback: 'none', complete: exercises.length === 0 };
}

export function submitAnswer(s: SessionState, answer: string): SessionState {
  const exercise = s.exercises[s.index];
  if (s.complete || s.feedback !== 'none' || exercise === undefined) return s;
  const isCorrect = exercise.type === 'flashcard' || answerKey(answer) === answerKey(exercise.answer);
  return {
    ...s,
    correct: s.correct + (isCorrect ? 1 : 0),
    missed: isCorrect ? s.missed : new Set([...s.missed, exercise.item.id]),
    feedback: isCorrect ? 'correct' : 'incorrect',
  };
}

export function advance(s: SessionState): SessionState {
  if (s.complete) return s;
  const isLast = s.index + 1 >= s.exercises.length;
  return { ...s, feedback: 'none', index: isLast ? s.index : s.index + 1, complete: isLast };
}

export function scorePercent(s: SessionState): number {
  const total = s.exercises.length;
  return total === 0 ? 0 : Math.floor((s.correct * 100) / total);
}
