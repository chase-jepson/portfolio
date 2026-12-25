import type { Page } from '@playwright/test';
import type { Profile } from '../../src/demos/chido/lib/profile';
import {
  PAULINA,
  blockStorage,
  expect,
  openDemo,
  openTab,
  reopen,
  saveProfile,
  screen,
  stubSpeech,
  test,
  topicItems,
} from './helpers/chido';
import { LESSON_WORDS, answerCard, playCards, playSession, readFlashcards } from './helpers/chido-lesson';
import { startReview } from './helpers/chido-review';

const SLANG = topicItems('cdmx-slang');
const SLANG_CARD = 'button[data-topic="cdmx-slang"]';
const LESSON_XP = 30;
const REVIEW_XP = 10;
const PASS = 80;

const pickSlang = (page: Page) => page.locator(SLANG_CARD).click();
const button = (page: Page, name: string) => page.getByRole('button', { name });
const ring = (page: Page, slug = 'cdmx-slang') => page.locator(`button[data-topic="${slug}"] .ring`);
const percentOf = (count: number) => `${Math.floor((count * 100) / SLANG.length)}%`;
const saved = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('chido-demo:profile:v1') ?? '{}') as Partial<Profile>);
const idsOf = (words: string[]) => SLANG.filter(({ es }) => words.includes(es)).map(({ id }) => id).sort();

test.beforeEach(async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'one width is enough: this checks behavior');
  await stubSpeech(page, PAULINA);
});

test('a perfect lesson fills the ring, and it is still there after a reload', async ({ page }) => {
  await openDemo(page);
  await expect(page.locator(SLANG_CARD)).toContainText('Start here');
  await expect(ring(page)).toHaveText('0%');
  await pickSlang(page);
  const { words } = await playSession(page, { miss: 'none' });
  await button(page, 'Back to Lessons').click();

  const expectRing = async () => {
    await expect(page.locator(SLANG_CARD)).toContainText(`${LESSON_WORDS} of ${SLANG.length} words`);
    await expect(ring(page)).toHaveText(percentOf(LESSON_WORDS));
    await expect(ring(page, 'food-and-drink')).toHaveText('0%');
    await expect(page.locator('button[data-topic="food-and-drink"]')).toContainText('24 words');
  };
  await expectRing();
  const profile = await saved(page);
  expect(profile).toMatchObject({ lessonsDone: 1, xp: LESSON_XP });
  expect([...profile.wordsLearned!].sort()).toEqual(idsOf(words));
  await reopen(page);
  await expectRing();
});

test('switching devices in a second tab keeps the first tab’s perfect lesson', async ({ page, context }) => {
  const other = await context.newPage();
  await openDemo(page);
  await openDemo(other);
  await pickSlang(page);
  await playSession(page, { miss: 'none' });
  const lesson = await saved(page);
  expect(lesson).toMatchObject({ lessonsDone: 1, xp: LESSON_XP, playedOn: expect.any(Number), streakDays: 1 });
  expect(lesson.wordsLearned).toHaveLength(LESSON_WORDS);

  await other.getByRole('radio', { name: 'iPad' }).check();
  await expect(other.locator('html')).toHaveAttribute('data-device', 'ipad');
  expect(await saved(other)).toEqual({ ...lesson, device: 'ipad' });
  await expect(ring(other)).toHaveText(percentOf(LESSON_WORDS));
  await reopen(other);
  await expect(ring(other)).toHaveText(percentOf(LESSON_WORDS));
});

test('after a reload, a lesson brings words that are not learned yet', async ({ page }) => {
  const learned = SLANG.slice(0, SLANG.length - LESSON_WORDS);
  await saveProfile(page, { wordsLearned: learned.map(({ id }) => id) });
  await page.addInitScript(() => localStorage.setItem('chido-demo:v1', '{"version":1,"cards":{},"taughtName":true}'));
  await openDemo(page);
  await pickSlang(page);
  const words = await readFlashcards(page);
  expect(words.sort()).toEqual(SLANG.slice(-LESSON_WORDS).map(({ es }) => es).sort());
});

test('a ring whose words didn’t load fills once a tap on its topic brings them', async ({ page }) => {
  const SLANG_WORDS = '**/_astro/cdmx-slang.*.js';
  await saveProfile(page, { wordsLearned: SLANG.slice(0, LESSON_WORDS).map(({ id }) => id) });
  await page.route(SLANG_WORDS, (route) => route.abort());
  await openDemo(page);
  await page.waitForLoadState('networkidle');
  await expect(ring(page)).toHaveText('0%');
  await page.unroute(SLANG_WORDS);
  await pickSlang(page);
  await expect(screen(page).locator('[data-exercise="flashcard"]')).toBeVisible();
  await button(page, 'Back to Lessons').click();
  await expect(ring(page)).toHaveText(percentOf(LESSON_WORDS));
});

test('a missed word is not learned until a review shows it with no miss', async ({ page }) => {
  await openDemo(page);
  await pickSlang(page);
  const { words, missed } = await playSession(page, { miss: 'first' });
  expect([...(await saved(page)).wordsLearned!].sort()).toEqual(idsOf(words.filter((es) => !missed.includes(es))));

  await startReview(page);
  await playSession(page, { miss: 'none' });
  const after = await saved(page);
  expect([...after.wordsLearned!].sort()).toEqual(idsOf(words));
  expect(after).toMatchObject({ lessonsDone: 1, xp: LESSON_XP + REVIEW_XP });
  await openTab(page, 'Lessons');
  await button(page, 'Back to Lessons').click();
  await expect(ring(page)).toHaveText(percentOf(LESSON_WORDS));
});

test('a lesson under 80% is done, but brings no XP', async ({ page }) => {
  await openDemo(page);
  await pickSlang(page);
  await playSession(page, { miss: 'all' });
  const score = Number((await screen(page).locator('[data-result] h2').innerText()).match(/(\d+)%/)![1]);
  expect(score).toBeLessThan(PASS);
  expect(await saved(page)).toMatchObject({ lessonsDone: 1, xp: 0, wordsLearned: [] });
});

test('a lesson that is left midway counts nothing', async ({ page }) => {
  await openDemo(page);
  await pickSlang(page);
  await readFlashcards(page);
  await answerCard(page, () => false);
  await button(page, 'Back to Lessons').click();
  await expect(ring(page)).toHaveText('0%');
  expect((await saved(page)).lessonsDone ?? 0).toBe(0);
});

test('a lesson counts once, even when the review queue needs a second try', async ({ page }) => {
  await openDemo(page);
  await page.locator(SLANG_CARD).hover();
  await page.waitForLoadState('networkidle');
  await page.route('**/_astro/*.js', (route) => route.abort());
  await pickSlang(page);
  await playCards(page, { miss: 'none' });
  await expect(page.locator('[data-error]')).toBeVisible();
  await page.unroute('**/_astro/*.js');
  await button(page, 'Try again').click();
  await expect(page.locator('[data-result]')).toBeVisible();
  expect(await saved(page)).toMatchObject({ lessonsDone: 1, xp: LESSON_XP });
});

test('storage blocked: the ring still fills, for this visit', async ({ page }) => {
  await blockStorage(page);
  await openDemo(page);
  await pickSlang(page);
  await playSession(page, { miss: 'none' });
  await button(page, 'Back to Lessons').click();
  await expect(ring(page)).toHaveText(percentOf(LESSON_WORDS));
});
