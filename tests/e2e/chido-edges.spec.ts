import type { Page } from '@playwright/test';
import {
  PAULINA,
  expect,
  openDemo,
  openTab,
  overflow,
  placeInTab,
  reopen,
  saveProfile,
  screen,
  setVoices,
  stallScripts,
  stubSpeech,
  test,
  topicItems,
} from './helpers/chido';
import {
  LESSON_WORDS,
  READ_MS,
  answerCard,
  longestItems,
  playCards,
  playSession,
  readFlashcards,
} from './helpers/chido-lesson';
import { queueWords, saveDueWords, startReview } from './helpers/chido-review';

const NARROWEST_FRAME = { width: 278, height: 600 };
const STALL_MS = 10_000;
const LEARNED_BOTH = 'You just learned both of those words';
const NO_VOICE = 'No Mexican Spanish voice in this browser';
const NOT_PLAYED = 'The sound didn’t play';

const onlyDesktop = () => test.skip(test.info().project.name !== 'desktop', 'one width is enough');
const notice = (page: Page) => page.locator('[data-voice-notice]');
const button = (page: Page, name: string) => page.getByRole('button', { name });
const pick = (page: Page, slug: string) => page.locator(`button[data-topic="${slug}"]`).click();
const wordsOf = (slug: string) => topicItems(slug).map((item) => item.es);

test.describe('result sentences', () => {
  test.beforeEach(onlyDesktop);

  test('missing güey earns no praise for learning both words', async ({ page }) => {
    await stubSpeech(page, PAULINA);
    await openDemo(page);
    await pick(page, 'cdmx-slang');
    const { missed } = await playSession(page, { miss: { word: 'güey' } });
    expect(missed).toEqual(['güey']);
    const result = page.locator('[data-result]');
    await expect(result).toContainText('So cool, dude!');
    await expect(result).toContainText('You missed 1 word. It’s in your review queue now.');
    await expect(result).not.toContainText(LEARNED_BOTH);
  });

  test('a review of one word talks about one word', async ({ page }) => {
    await stubSpeech(page, PAULINA);
    await openDemo(page);
    await pick(page, 'cdmx-slang');
    await playSession(page, { miss: 'none' });
    await expect(page.locator('[data-result]')).toContainText(LEARNED_BOTH);
    await startReview(page);
    await playSession(page, { miss: 'none' });
    await expect(screen(page).locator('[data-result]')).toContainText('You remembered it. It can wait a while before it comes back.');
  });
});

test.describe('the voice notice', () => {
  test.beforeEach(onlyDesktop);

  async function firstNotice(page: Page): Promise<string> {
    for (let card = 0; card < LESSON_WORDS; card += 1) {
      await answerCard(page, () => false);
      await button(page, 'Continue').click();
    }
    await expect(page.locator('[data-exercise="listeningMatch"]')).toBeVisible();
    await expect(notice(page)).toBeVisible();
    return notice(page).innerText();
  }

  test('says the sound did not play after a tap on a flashcard failed', async ({ page }) => {
    await stubSpeech(page, PAULINA, 'blocked');
    await openDemo(page);
    await pick(page, 'cdmx-slang');
    await button(page, 'Play the Spanish').click();
    await expect(button(page, 'Play the Spanish')).toHaveCount(0);
    await readFlashcards(page);
    expect(await firstNotice(page)).toContain(NOT_PLAYED);
  });

  test('says the sound did not play when a tap on the listening card fails', async ({ page }) => {
    await stubSpeech(page, PAULINA, 'blocked');
    await openDemo(page);
    await pick(page, 'cdmx-slang');
    await readFlashcards(page);
    const shown = await firstNotice(page);
    expect(shown).toContain(NOT_PLAYED);
    await button(page, 'Play the Spanish').click();
    await expect(button(page, 'Play the Spanish')).toHaveCount(0);
    expect(await notice(page).innerText()).toBe(shown);
  });

  test('keeps its reason when a Mexican voice arrives late', async ({ page }) => {
    await stubSpeech(page, [{ lang: 'es-ES', name: 'Mónica' }]);
    await openDemo(page);
    await pick(page, 'cdmx-slang');
    await readFlashcards(page);
    const shown = await firstNotice(page);
    expect(shown).toContain(NO_VOICE);
    await setVoices(page, PAULINA);
    await expect(button(page, 'Play the Spanish')).toBeVisible();
    expect(await notice(page).innerText()).toBe(shown);
  });

  test('waits for the next card when nobody could see it', async ({ page }) => {
    await stubSpeech(page, PAULINA, 'silent');
    await openDemo(page);
    await pick(page, 'cdmx-slang');
    let listening = 0;
    await playSession(page, {
      miss: 'none',
      onCard: async (type) => {
        if (type !== 'listeningMatch') return;
        listening += 1;
        if (listening === 2) await expect(notice(page)).toContainText(NOT_PLAYED);
        if (listening > 2) await expect(notice(page)).toHaveCount(0);
      },
      onAnswered: async (type) => {
        if (type === 'listeningMatch') await expect(page.locator('[data-listen-fallback]')).toBeVisible();
      },
    });
    expect(listening).toBe(LESSON_WORDS);
  });
});

test('without a voice, the longest words still fit the narrowest frame', async ({ page }) => {
  onlyDesktop();
  await page.setViewportSize(NARROWEST_FRAME);
  await stubSpeech(page, 'none');
  await saveDueWords(page, longestItems());
  await openDemo(page);
  await startReview(page);
  const tops = new Set<number>();
  await playSession(page, {
    miss: 'none',
    onCard: async (type) => {
      if (type === 'flashcard') return;
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      if (type !== 'speakCompare') tops.add((await placeInTab(page, '[data-options]')).y);
    },
  });
  expect([...tops]).toHaveLength(1);
});

test.describe('a double-click on "Got it"', () => {
  test('moves one card, not two', async ({ page }) => {
    const isPhone = test.info().project.name === 'phone';
    await stubSpeech(page, PAULINA);
    await openDemo(page);
    await pick(page, 'cdmx-slang');
    const gotIt = button(page, 'Got it');
    const progress = page.getByRole('progressbar');
    await expect(gotIt).toBeVisible();
    await page.waitForTimeout(READ_MS);
    if (isPhone) {
      await gotIt.tap();
      await gotIt.tap();
    } else {
      await gotIt.dblclick();
    }
    await page.waitForTimeout(READ_MS);
    await expect(progress).toHaveAttribute('aria-valuenow', '2');
    await gotIt.click();
    await expect(progress).toHaveAttribute('aria-valuenow', '3');
  });
});

test('a double-click on Continue selects nothing on the next card, and one on a word still selects it', async ({ page }) => {
  onlyDesktop();
  await stubSpeech(page, PAULINA);
  await openDemo(page);
  await pick(page, 'cdmx-slang');
  await readFlashcards(page);
  const selected = () => page.evaluate(() => getSelection()!.toString().trim());
  const progress = page.getByRole('progressbar');
  for (let step = LESSON_WORDS + 1; step <= LESSON_WORDS + 3; step += 1) {
    await answerCard(page, () => false);
    await page.waitForTimeout(READ_MS);
    await button(page, 'Continue').dblclick({ delay: 30 });
    await expect(progress).toHaveAttribute('aria-valuenow', String(step + 1));
    expect(await selected(), `after card ${step}`).toBe('');
    await page.waitForTimeout(READ_MS);
  }
  await screen(page).locator('[data-exercise] h2').first().dblclick();
  expect(await selected()).not.toBe('');
});

test.describe('a double-click on the last Continue', () => {
  test.beforeEach(onlyDesktop);
  const SECOND_CLICK_MS = 150;

  for (const [name, size] of [
    ['a 278px phone, where "Play another round" lies', NARROWEST_FRAME],
    ['an iPhone at 1038 × 720, where the App Store link lies', { width: 1038, height: 720 }],
  ] as const) {
    test(`keeps the result on screen: ${name}`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.context().route('https://apps.apple.com/**', (route) => route.abort());
      await stubSpeech(page, PAULINA);
      await saveProfile(page, { device: 'iphone' });
      await openDemo(page);
      await pick(page, 'cdmx-slang');
      await playCards(page, { miss: 'none', shouldLeaveLast: true });
      await page.waitForTimeout(READ_MS);
      const { x, y, width, height } = (await button(page, 'Continue').boundingBox())!;
      await page.mouse.click(x + width / 2, y + height / 2);
      const firstAt = Date.now();
      const result = page.locator('[data-result]');
      await expect(result).toBeVisible();
      await page.waitForTimeout(Math.max(0, SECOND_CLICK_MS - (Date.now() - firstAt)));
      await page.mouse.down({ clickCount: 2 });
      await page.mouse.up({ clickCount: 2 });

      await page.waitForTimeout(READ_MS);
      await expect(result).toBeVisible();
      await expect(result).toContainText('100%');
      expect(page.context().pages(), 'no App Store tab').toHaveLength(1);
    });
  }
});

test.describe('a load that never finishes', () => {
  test.beforeEach(onlyDesktop);

  test('at the end of a lesson, shows an error and keeps the lesson', async ({ page }) => {
    await page.setViewportSize(NARROWEST_FRAME);
    await stubSpeech(page, PAULINA);
    await openDemo(page);
    await page.locator('button[data-topic="cdmx-slang"]').hover();
    await page.waitForLoadState('networkidle');
    const release = await stallScripts(page);
    await pick(page, 'cdmx-slang');
    const { missed } = await playCards(page, { miss: 'first' });
    const error = page.locator('[data-error]');
    await expect(error).toBeVisible({ timeout: STALL_MS });
    await expect(error).toContainText('Your lesson is done, but the review queue didn’t load.');

    const home = await button(page, 'Back to Lessons').boundingBox();
    await button(page, 'Try again').click();
    await expect(error.getByRole('button').first()).toBeDisabled();
    expect(await button(page, 'Back to Lessons').boundingBox()).toEqual(home);
    await expect(button(page, 'Loading…')).toBeVisible();
    await expect(button(page, 'Try again')).toBeEnabled({ timeout: STALL_MS });
    await expect(error.getByRole('heading')).toBeFocused();

    await release();
    await button(page, 'Try again').click();
    await expect(page.locator('[data-result]')).toBeVisible();
    await openTab(page, 'Review');
    expect(await queueWords(page)).toEqual(missed);
  });

  test('at the start of a lesson, frees the buttons', async ({ page }) => {
    await stubSpeech(page, PAULINA);
    await openDemo(page);
    await page.waitForLoadState('networkidle');
    const release = await stallScripts(page);
    await pick(page, 'food-and-drink');
    await expect(page.locator('[data-error]')).toContainText('That lesson didn’t load.', { timeout: STALL_MS });
    await release();
    await button(page, 'Try again').click();
    await expect(page.locator('[data-exercise="flashcard"]')).toBeVisible();
  });

  test('names the review when a review does not load', async ({ page }) => {
    await stubSpeech(page, PAULINA);
    await saveDueWords(page, topicItems('food-and-drink').slice(0, 1));
    await openDemo(page);
    await openTab(page, 'Review');
    await page.waitForLoadState('networkidle');
    await stallScripts(page);
    await button(page, 'Review due words').click();
    await expect(page.locator('[data-error]')).toContainText('That review didn’t load.', { timeout: STALL_MS });
  });
});

test('the first finished slang lesson teaches chido and güey, whatever was left midway', async ({ page }) => {
  onlyDesktop();
  await stubSpeech(page, PAULINA);
  await openDemo(page);
  await pick(page, 'cdmx-slang');
  await readFlashcards(page);
  await answerCard(page, () => true);
  await button(page, 'Back to Lessons').click();
  await pick(page, 'cdmx-slang');
  expect(await readFlashcards(page)).toEqual(expect.arrayContaining(['chido', 'güey']));

  await reopen(page);
  await pick(page, 'cdmx-slang');
  const { words } = await playSession(page, { miss: 'none' });
  expect(words).toEqual(expect.arrayContaining(['chido', 'güey']));
  await expect(page.locator('[data-result]')).toContainText(LEARNED_BOTH);

  await button(page, 'Play another round').click();
  const next = await readFlashcards(page);
  expect(next.filter((es) => words.includes(es))).toEqual([]);
});

test.describe('leaving midway', () => {
  test.beforeEach(onlyDesktop);

  test('a lesson keeps its missed words and adds no bonus', async ({ page }) => {
    await stubSpeech(page, PAULINA);
    await openDemo(page);
    await pick(page, 'cdmx-slang');
    await readFlashcards(page);
    const { word } = await answerCard(page, () => true);
    await button(page, 'Back to Lessons').click();
    await expect(page.locator('[data-result]')).toHaveCount(0);
    await openTab(page, 'Review');
    await expect(page.locator('[data-queue-due] li')).toHaveCount(1);
    expect(await queueWords(page)).toEqual([word]);
    await expect(page.locator('[data-bonus-note]')).toHaveCount(0);
  });

  test('a lesson with no misses leaves the queue empty', async ({ page }) => {
    await stubSpeech(page, PAULINA);
    await openDemo(page);
    await pick(page, 'cdmx-slang');
    await readFlashcards(page);
    await answerCard(page, () => false);
    await button(page, 'Back to Lessons').click();
    await expect(page.locator('button[data-topic]').first()).toBeVisible();
    await openTab(page, 'Review');
    await expect(page.locator('[data-queue]')).toBeVisible();
    await expect(page.locator('[data-queue] li')).toHaveCount(0);
  });

  test('closing the page counts as leaving', async ({ page }) => {
    await stubSpeech(page, PAULINA);
    await openDemo(page);
    await pick(page, 'cdmx-slang');
    await readFlashcards(page);
    const { word } = await answerCard(page, () => true);
    await reopen(page);
    await openTab(page, 'Review');
    expect(await queueWords(page)).toEqual([word]);
  });

  test('a review changes nothing', async ({ page }) => {
    await stubSpeech(page, PAULINA);
    await openDemo(page);
    await pick(page, 'cdmx-slang');
    await playSession(page, { miss: 'all' });
    const saved = () => page.evaluate(() => localStorage.getItem('chido-demo:v1'));
    const before = await saved();
    await startReview(page);
    await readFlashcards(page);
    await answerCard(page, () => true);
    await button(page, 'Review queue').click();
    await expect(page.locator('[data-queue-due] li')).toHaveCount(LESSON_WORDS);
    expect(await saved()).toBe(before);
    expect((await queueWords(page)).every((es) => wordsOf('cdmx-slang').includes(es))).toBe(true);
  });
});

test.describe('late arrivals', () => {
  test.beforeEach(onlyDesktop);

  test('a slang lesson finished in another tab counts here', async ({ page, context }) => {
    const other = await context.newPage();
    await stubSpeech(page, PAULINA);
    await stubSpeech(other, PAULINA);
    await openDemo(page);
    await openDemo(other);
    await pick(other, 'cdmx-slang');
    await playSession(other, { miss: 'none' });
    await pick(page, 'cdmx-slang');
    await playSession(page, { miss: 'none' });
    await expect(page.locator('[data-result]')).not.toContainText(LEARNED_BOTH);
  });
});
