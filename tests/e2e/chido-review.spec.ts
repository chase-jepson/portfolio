import type { Page } from '@playwright/test';
import {
  PAULINA,
  expect,
  failSaves,
  firstItems,
  openDemo,
  openTab,
  overflow,
  reopen,
  screen,
  stallScripts,
  stubSpeech,
  test,
  topicItems,
} from './helpers/chido';
import { READ_MS, answerCard, playSession, readFlashcards } from './helpers/chido-lesson';
import { queueWords, saveDueWords, startReview } from './helpers/chido-review';
import { delayScripts, layoutShift } from './layout-shift';

const FRAME_HEIGHT = 600;
const FRAME_WIDTHS = [278, 348, 688, 1038];
const LONG_QUEUE = 14;
const ONE_LINE_TAG_HEIGHT = 24;

const onlyDesktop = () => test.skip(test.info().project.name !== 'desktop', 'one width is enough');
const button = (page: Page, name: string) => page.getByRole('button', { name });
const pick = (page: Page, slug: string) => page.locator(`button[data-topic="${slug}"]`).click();

test('reload shows exactly the missed word in the review queue', async ({ page }) => {
  await stubSpeech(page, PAULINA);
  await openDemo(page);
  await pick(page, 'cdmx-slang');
  const { missed } = await playSession(page, { miss: 'first' });
  expect(missed).toHaveLength(1);

  await reopen(page);
  await openTab(page, 'Review');
  await expect(page.locator('[data-queue-due] li')).toHaveCount(1);
  expect(await queueWords(page)).toEqual(missed);
  await expect(page.locator('[data-queue] [data-bonus-note]')).toHaveCount(0);
});

test('reload shows one bonus word after a perfect lesson', async ({ page }) => {
  await stubSpeech(page, PAULINA);
  await openDemo(page);
  await pick(page, 'cdmx-slang');
  const { words } = await playSession(page, { miss: 'none' });
  await expect(page.locator('[data-result]')).toContainText('bonus word');

  await reopen(page);
  await openTab(page, 'Review');
  await expect(page.locator('[data-queue] li')).toHaveCount(1);
  const [bonus] = await queueWords(page);
  expect(words).not.toContain(bonus);
  expect(topicItems('cdmx-slang').map((item) => item.es)).toContain(bonus);
  await expect(page.locator('[data-queue] li [data-bonus-note]')).toBeVisible();
});

test('a review labels the bonus word, then schedules it for later', async ({ page }) => {
  await stubSpeech(page, PAULINA);
  await openDemo(page);
  await pick(page, 'cdmx-slang');
  await playSession(page, { miss: 'none' });
  await openTab(page, 'Review');
  const [bonus] = await queueWords(page);

  await page.getByRole('button', { name: 'Review due words' }).click();
  await expect(page.locator('[data-exercise="flashcard"]')).toContainText('Bonus word');
  const { words } = await playSession(page, { miss: 'none' });
  expect(words).toEqual([bonus]);
  await page.getByRole('button', { name: 'Review queue' }).click();
  await expect(page.locator('[data-queue-due] li')).toHaveCount(0);
  await expect(page.locator('[data-queue-later] li')).toHaveCount(1);
  await expect(page.locator('[data-queue-later] li')).toContainText('in 3 days');
  await expect(page.locator('[data-queue] [data-bonus-note]')).toHaveCount(0);

  await page.getByRole('button', { name: 'Reset demo' }).click();
  await expect(page.locator('[data-queue] li')).toHaveCount(0);
  await reopen(page);
  await openTab(page, 'Review');
  await expect(page.locator('[data-queue]')).toBeVisible();
  await expect(page.locator('[data-queue] li')).toHaveCount(0);
});

test('a return visit with a queue never shifts the layout', async ({ page }) => {
  await stubSpeech(page, PAULINA);
  await page.setViewportSize({ width: page.viewportSize()!.width, height: FRAME_HEIGHT });
  await saveDueWords(page, firstItems(LONG_QUEUE));
  await delayScripts(page);
  await openDemo(page);
  expect(await layoutShift(page)).toBe(0);
  await openTab(page, 'Review');
  await expect(page.locator('[data-queue] li')).toHaveCount(LONG_QUEUE);
});

for (const width of FRAME_WIDTHS) {
  test(`the bonus tag stays on one line at ${width}px`, async ({ page }) => {
    onlyDesktop();
    await page.setViewportSize({ width, height: FRAME_HEIGHT });
    await stubSpeech(page, 'none');
    await saveDueWords(page, topicItems('food-and-drink').filter(({ es }) => es === 'Tacos al pastor'), { areBonus: true });
    await openDemo(page);
    await openTab(page, 'Review');
    const tag = page.locator('[data-queue] [data-bonus-note]');
    expect((await tag.boundingBox())!.height).toBeLessThanOrEqual(ONE_LINE_TAG_HEIGHT);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
}

test.describe('two tabs', () => {
  test.beforeEach(onlyDesktop);

  test('keep the words from both', async ({ page, context }) => {
    const other = await context.newPage();
    await stubSpeech(page, PAULINA);
    await stubSpeech(other, PAULINA);
    await openDemo(page);
    await openDemo(other);
    await pick(other, 'survival-basics');
    const there = await playSession(other, { miss: 'first' });
    await pick(page, 'cdmx-slang');
    const here = await playSession(page, { miss: 'first' });
    const both = [...here.missed, ...there.missed].sort();
    await openTab(page, 'Review');
    expect((await queueWords(page)).sort()).toEqual(both);
    await reopen(other);
    await openTab(other, 'Review');
    expect((await queueWords(other)).sort()).toEqual(both);
  });

  test('a review still counts after the other tab resets', async ({ page, context }) => {
    await stubSpeech(page, PAULINA);
    await openDemo(page);
    await pick(page, 'cdmx-slang');
    const { missed } = await playSession(page, { miss: 'first' });
    const other = await context.newPage();
    await stubSpeech(other, PAULINA);
    await openDemo(other);
    await startReview(page);
    await expect(page.locator('[data-exercise]')).toBeVisible();
    await openTab(other, 'Review');
    await button(other, 'Reset demo').click();
    await playSession(page, { miss: 'none' });
    await expect(screen(page).locator('[data-result]')).toContainText('You remembered');
    await button(page, 'Review queue').click();
    expect(await queueWords(page)).toEqual(missed);
    await expect(page.locator('[data-queue-later] li')).toContainText('in 3 days');
  });
});

test('a queue that cannot be saved keeps the words from every lesson', async ({ page }) => {
  onlyDesktop();
  await stubSpeech(page, PAULINA);
  await failSaves(page);
  await openDemo(page);
  await pick(page, 'cdmx-slang');
  const first = await playSession(page, { miss: 'first' });
  await openTab(page, 'Review');
  await expect(page.locator('[data-storage-notice]')).toBeVisible();
  await openTab(page, 'Lessons');
  await button(page, 'Play another round').click();
  const second = await playSession(page, { miss: 'first' });
  await openTab(page, 'Review');
  expect((await queueWords(page)).sort()).toEqual([...first.missed, ...second.missed].sort());
});

test.describe('reset', () => {
  test.beforeEach(onlyDesktop);

  test('on the result, it goes back to the start, so nothing claims a full queue', async ({ page }) => {
    await stubSpeech(page, PAULINA);
    await openDemo(page);
    await pick(page, 'cdmx-slang');
    await playSession(page, { miss: 'all' });
    await expect(page.locator('[data-result]')).toContainText('in your review queue now');
    await openTab(page, 'Review');
    await button(page, 'Reset demo').click();
    await expect(page.locator('[data-queue] li')).toHaveCount(0);
    await expect(screen(page).getByRole('heading', { level: 1 })).toBeFocused();
    await expect(page.getByText('in your review queue now')).toHaveCount(0);
    await openTab(page, 'Lessons');
    await expect(screen(page).getByRole('heading', { level: 1 })).toHaveText('Lessons');
    await pick(page, 'cdmx-slang');
    expect(await readFlashcards(page)).toEqual(expect.arrayContaining(['chido', 'güey']));
  });

  test('waits while a review loads, so the review still counts', async ({ page }) => {
    await stubSpeech(page, PAULINA);
    await saveDueWords(page, topicItems('food-and-drink').slice(0, 1));
    await openDemo(page);
    await openTab(page, 'Review');
    await page.waitForLoadState('networkidle');
    const release = await stallScripts(page);
    await button(page, 'Review due words').click();
    await expect(button(page, 'Reset demo')).toBeDisabled();
    await release();
    await playSession(page, { miss: 'none' });
    await button(page, 'Review queue').click();
    await expect(page.locator('[data-queue-later] li')).toHaveCount(1);
  });
});

test('a reset is not undone by a scheduler that arrives late', async ({ page }) => {
  onlyDesktop();
  await stubSpeech(page, PAULINA);
  await saveDueWords(page, topicItems('food-and-drink').slice(0, 1));
  await openDemo(page);
  await openTab(page, 'Review');
  await openTab(page, 'Lessons');
  await page.locator('button[data-topic="cdmx-slang"]').hover();
  await page.waitForLoadState('networkidle');
  const release = await stallScripts(page);
  await pick(page, 'cdmx-slang');
  await readFlashcards(page);
  await answerCard(page, () => true);
  await openTab(page, 'Review');
  await button(page, 'Reset demo').click();
  await release();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(READ_MS);
  await expect(page.locator('[data-queue] li')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('chido-demo:v1'))).toBeNull();
});

test('a reset ends a lesson that is under way, so finishing it cannot bring a missed word back', async ({ page }) => {
  onlyDesktop();
  await stubSpeech(page, PAULINA);
  await openDemo(page);
  await pick(page, 'cdmx-slang');
  await readFlashcards(page);
  await answerCard(page, () => true);
  await openTab(page, 'Review');
  await expect(page.locator('[data-queue] li')).toHaveCount(1);
  await button(page, 'Reset demo').click();
  await expect(page.locator('[data-queue] li')).toHaveCount(0);
  await openTab(page, 'Lessons');
  await expect(page.locator('button[data-topic="cdmx-slang"]')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('chido-demo:v1'))).toBeNull();
});
