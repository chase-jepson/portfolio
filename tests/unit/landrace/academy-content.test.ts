import { describe, expect, test } from 'vitest';
import { courses } from '../../../src/demos/landrace/academy/content';
import type { Course } from '../../../src/demos/landrace/academy/types';
import { isPrivateDataMissing } from '../helpers/private-data';
import { REAL_WORDS, platformsIn } from './markers';

const OPTIONS = 4;
const QUESTIONS = 5;

const BANNED = [/280\s?-?e\b/i, /schedule\s+(?:i{1,3}|[1-3])\b/i, /\bhearing\b/i, /cash[- ]effective/i, /after[- ]tax/i];

const unapproved = (list: readonly Pick<Course, 'id' | 'status'>[]) =>
  list.filter(({ status }) => status !== 'approved').map(({ id }) => id);

function textsOf(value: unknown, path = ''): { path: string; text: string }[] {
  if (typeof value === 'string') return [{ path, text: value }];
  if (value === null || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([key, child]) => textsOf(child, path ? `${path}.${key}` : key));
}

const INVENTED = { platforms: ['quibblex'], markers: [] };

function bannedIn(text: string, words = REAL_WORDS): string[] {
  return [
    ...BANNED.filter((pattern) => pattern.test(text)).map((pattern) => pattern.source),
    ...platformsIn(text, words),
  ];
}

test('three courses, in the order of the home view', () => {
  expect(courses.map(({ id }) => id)).toEqual(['operational-analytics', 'retail-strategy', 'compliance-mastery']);
});

test('both 1% guidelines stay qualified in takeaways, workbook and quiz feedback', () => {
  const { lesson } = courses.find(({ id }) => id === 'compliance-mastery')!;
  for (const [section, count] of [[lesson.takeaways, 2], [lesson.workbook, 2], [lesson.quiz, 1]] as const) {
    const guidelines = textsOf(section).filter(({ text }) => /(?<![\d.])1%/.test(text));
    expect(guidelines).toHaveLength(count);
    for (const { text } of guidelines) expect(text).toContain('rule of thumb');
  }
});

test.runIf(process.env.LAUNCH === '1')('at launch, every course has text that Chase approved', () => {
  expect(unapproved(courses)).toEqual([]);
});

test('the launch check finds a course that is not approved', () => {
  expect(unapproved([{ id: 'retail-strategy', status: 'approved' }, { id: 'compliance-mastery', status: 'sample' }])).toEqual([
    'compliance-mastery',
  ]);
});

describe.each(courses.map((course): [string, Course] => [course.id, course]))('%s', (_, course) => {
  const { lesson, chapters, outcomes } = course;

  test('its chapters add up to its lesson count, and one of them has the open lesson', () => {
    expect(chapters.reduce((sum, { lessonCount }) => sum + lessonCount, 0)).toBe(course.lessonCount);
    expect(chapters.every(({ lessonCount }) => lessonCount > 0)).toBe(true);
    expect(chapters.filter(({ hasOpenLesson }) => hasOpenLesson)).toHaveLength(1);
    expect(new Set(chapters.map(({ title }) => title)).size).toBe(chapters.length);
  });

  test('it has hours and three outcomes', () => {
    expect(course.hours).toBeGreaterThan(0);
    expect(outcomes).toHaveLength(3);
  });

  test('the quiz has five questions with four different options each', () => {
    expect(lesson.quiz).toHaveLength(QUESTIONS);
    expect(new Set(lesson.quiz.map(({ question }) => question)).size).toBe(QUESTIONS);
    for (const { question, options, correctIndex } of lesson.quiz) {
      expect(new Set(options).size, question).toBe(OPTIONS);
      expect(options[correctIndex], question).toBeDefined();
    }
  });

  test('the right answers are not all behind one letter', () => {
    expect(new Set(lesson.quiz.map(({ correctIndex }) => correctIndex)).size).toBeGreaterThan(2);
  });

  test('it has 3 to 5 takeaways, and two workbook prompts of different kinds', () => {
    expect(lesson.takeaways.length).toBeGreaterThanOrEqual(3);
    expect(lesson.takeaways.length).toBeLessThanOrEqual(5);
    expect(lesson.workbook).toHaveLength(2);
    expect(new Set(lesson.workbook.map(({ kind }) => kind)).size).toBe(2);
  });

  test('the video says which section it is, and how long it runs', () => {
    expect(lesson.video.file).toMatch(/^[a-z]+$/);
    expect(lesson.video.position).toMatch(/^Section \d+ of \d+$/);
    expect(lesson.video.seconds).toBeGreaterThan(0);
    expect(lesson.minutesInFull).toBeGreaterThan(0);
  });

  test('no text is empty, and none has a banned word', () => {
    const texts = textsOf(course);
    expect(texts.length).toBeGreaterThan(40);
    expect(texts.filter(({ text }) => text.trim() === '').map(({ path }) => path)).toEqual([]);
    expect(texts.flatMap(({ path, text }) => bannedIn(text).map((found) => `${path}: ${found}`))).toEqual([]);
  });
});

test.each([
  ['The 280E number', 1], ['280-E', 1], ['a Schedule III drug', 1], ['Schedule 1', 1], ['the June hearing', 1],
  ['cash-effective margin', 1], ['the after-tax view', 1], ['See Quibblex for it', 1],
  ['A schedule for the team', 0], ['Schedule it for Monday', 0], ['the cash drawer', 0],
])('the banned-word check reads %j', (text, count) => {
  expect(bannedIn(text, INVENTED)).toHaveLength(count);
});

test.skipIf(isPrivateDataMissing)('the courses are checked against the real platform names', () => {
  expect(REAL_WORDS.platforms.length).toBeGreaterThan(0);
});
