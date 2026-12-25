import { describe, expect, test } from 'vitest';
import { SAMPLE_PROFILE, type Profile } from '../../src/demos/chido/lib/profile';
import { addFinishedRun, countLearned, type FinishedRun } from '../../src/demos/chido/lib/progress';
import type { DemoItem } from '../../src/demos/chido/lib/types';

const word = (id: string): DemoItem => ({
  id,
  es: id,
  en: id,
  blank: null,
  answer: null,
  note: null,
  phonetic: null,
  register: 'both',
});
const WORDS = ['a', 'b', 'c', 'd'].map(word);
const run = (over: Partial<FinishedRun> = {}): FinishedRun => ({
  mode: 'lesson',
  items: WORDS,
  missed: new Set(),
  percent: 100,
  ...over,
});
const before: Profile = { ...SAMPLE_PROFILE, lessonsDone: 2, xp: 60, wordsLearned: ['a', 'z'] };

describe('a finished lesson', () => {
  test('counts as a lesson, brings the app’s 30 XP, and adds its words once each', () => {
    expect(addFinishedRun(before, run())).toEqual({
      ...before,
      lessonsDone: 3,
      xp: 90,
      wordsLearned: ['a', 'z', 'b', 'c', 'd'],
    });
  });
  test('a missed word is not learned yet', () => {
    const { wordsLearned } = addFinishedRun(SAMPLE_PROFILE, run({ missed: new Set(['b', 'd']), percent: 80 }));
    expect(wordsLearned).toEqual(['a', 'c']);
  });
  test('a word that was learned before stays learned, even when it is missed now', () => {
    expect(addFinishedRun(before, run({ missed: new Set(['a']), percent: 95 })).wordsLearned).toContain('a');
  });
  test('80% is a pass. Under that it is a finished lesson, with no XP', () => {
    expect(addFinishedRun(before, run({ percent: 80 }))).toMatchObject({ lessonsDone: 3, xp: 90 });
    expect(addFinishedRun(before, run({ percent: 79 }))).toMatchObject({ lessonsDone: 3, xp: 60 });
  });
  test('leaves the profile that it got as it was', () => {
    const snapshot = structuredClone(before);
    addFinishedRun(before, run());
    expect(before).toEqual(snapshot);
  });
});

test('a finished review brings the app’s 10 XP and the words that were remembered, and is no lesson', () => {
  const after = addFinishedRun(before, run({ mode: 'review', missed: new Set(['c']), percent: 50 }));
  expect(after).toEqual({ ...before, xp: 70, wordsLearned: ['a', 'z', 'b', 'd'] });
});

test('countLearned counts one topic’s words, and nothing else', () => {
  expect(countLearned(WORDS, ['a', 'd', 'z', 'toString'])).toBe(2);
  expect(countLearned(WORDS, [])).toBe(0);
  expect(countLearned([], ['a'])).toBe(0);
});
