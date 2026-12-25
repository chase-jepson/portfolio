import type { QuizQuestion } from './types';

export type Answer = 0 | 1 | 2 | 3;
export type Band = 'Mastered' | 'Solid' | 'Needs review';

export interface QuizState {
  index: number;
  picked: Answer | null;
  isSubmitted: boolean;
  answers: readonly Answer[];
}

export type QuizEvent = { type: 'pick'; option: Answer } | { type: 'submit' } | { type: 'next' } | { type: 'restart' };

export const QUIZ_START: QuizState = { index: 0, picked: null, isSubmitted: false, answers: [] };

export const isFinished = ({ index }: QuizState, quiz: readonly QuizQuestion[]): boolean => index >= quiz.length;

export function quizReducer(state: QuizState, event: QuizEvent, quiz: readonly QuizQuestion[]): QuizState {
  if (isFinished(state, quiz)) return event.type === 'restart' ? QUIZ_START : state;
  if (state.isSubmitted) {
    return event.type === 'next' ? { ...state, index: state.index + 1, picked: null, isSubmitted: false } : state;
  }
  if (event.type === 'pick') return { ...state, picked: event.option };
  if (event.type === 'submit' && state.picked !== null) {
    return { ...state, isSubmitted: true, answers: [...state.answers, state.picked] };
  }
  return state;
}

export const countCorrect = (answers: readonly Answer[], quiz: readonly QuizQuestion[]): number =>
  answers.filter((answer, index) => answer === quiz[index]?.correctIndex).length;

const MASTERED_FROM = 4;
const SOLID_FROM = 3;

export function bandFor(correct: number): Band {
  if (correct >= MASTERED_FROM) return 'Mastered';
  return correct >= SOLID_FROM ? 'Solid' : 'Needs review';
}
