import type { Page } from '@playwright/test';
import type { DemoItem } from '../../src/demos/chido/lib/types';
import {
  PAULINA,
  blockStorage,
  expect,
  failSaves,
  openDemo,
  openTab,
  stubSpeech,
  test,
  topicItems,
  watchErrors,
} from './helpers/chido';
import { LESSON_WORDS, playCards, playSession } from './helpers/chido-lesson';
import { queueWords } from './helpers/chido-review';

const SPEAKER = /Play the Spanish/;
const STORAGE_KEY = 'chido-demo:v1';
const DAY_MS = 86_400_000;

test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'one width is enough'));

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const pick = (page: Page, slug: string) => page.locator(`button[data-topic="${slug}"]`).click();
const stored = (page: Page) => page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);

test.describe('no Mexican Spanish voice', () => {
  test('listening cards show the text, say why once, and offer no speaker', async ({ page }) => {
    const problems = watchErrors(page);
    await stubSpeech(page, [{ lang: 'en-US', name: 'Samantha' }]);
    await openDemo(page);
    await pick(page, 'cdmx-slang');
    let listening = 0;
    await playSession(page, {
      miss: 'none',
      onCard: async (type) => {
        if (type === 'listeningMatch') {
          listening += 1;
          await expect(page.locator('[data-listen-fallback]')).toHaveText(/\S/);
          if (listening === 1) await expect(page.locator('[data-voice-notice]')).toBeVisible();
        }
        await expect(button(page, SPEAKER)).toHaveCount(0);
      },
    });
    expect(listening).toBe(LESSON_WORDS);
    const spoken = await page.evaluate(() => (window as unknown as { __spoken: unknown[] }).__spoken);
    expect(spoken).toEqual([]);
    expect(problems).toEqual([]);
  });
});

test('no speech at all: the lesson still finishes, with no speaker', async ({ page }) => {
  const problems = watchErrors(page);
  await stubSpeech(page, 'none');
  await openDemo(page);
  await pick(page, 'cdmx-slang');
  let listening = 0;
  await playSession(page, {
    miss: 'none',
    onCard: async (type) => {
      if (type === 'listeningMatch') {
        listening += 1;
        await expect(page.locator('[data-listen-fallback]')).toHaveText(/\S/);
      }
      await expect(button(page, SPEAKER)).toHaveCount(0);
    },
  });
  expect(listening).toBe(LESSON_WORDS);
  expect(problems).toEqual([]);
});

test('storage blocked: the lesson works, the queue lasts the visit, and a notice says why', async ({ page }) => {
  const problems = watchErrors(page);
  await stubSpeech(page, PAULINA);
  await blockStorage(page);
  await openDemo(page);
  await openTab(page, 'Review');
  await expect(page.locator('[data-storage-notice]')).toBeVisible();
  await openTab(page, 'Lessons');
  await pick(page, 'cdmx-slang');
  const { missed } = await playSession(page, { miss: 'all' });
  expect(missed).toHaveLength(LESSON_WORDS);
  await openTab(page, 'Review');
  await expect(page.locator('[data-storage-notice]')).toBeVisible();
  expect((await queueWords(page)).sort()).toEqual([...missed].sort());
  expect(problems).toEqual([]);

  await button(page, 'Review due words').click();
  await playSession(page, { miss: 'none' });
  await button(page, 'Review queue').click();
  await expect(page.locator('[data-queue-later] li')).toHaveCount(LESSON_WORDS);
});

test('a save that fails: the next slang lesson still knows that the first one is finished', async ({ page }) => {
  const problems = watchErrors(page);
  await stubSpeech(page, PAULINA);
  await failSaves(page);
  await openDemo(page);
  await pick(page, 'cdmx-slang');
  const first = await playSession(page, { miss: 'none' });
  expect(first.words).toEqual(expect.arrayContaining(['chido', 'güey']));
  await openTab(page, 'Review');
  await expect(page.locator('[data-storage-notice]')).toBeVisible();
  await openTab(page, 'Lessons');
  expect(await stored(page), 'nothing was saved, so only memory knows').toBeNull();
  await button(page, 'Play another round').click();
  const second = await playSession(page, { miss: 'none' });
  expect(second.words.filter((es) => first.words.includes(es))).toEqual([]);
  expect(problems).toEqual([]);
});

test.describe('damaged saved data', () => {
  const [goodItem, otherItem] = topicItems('survival-basics').filter(({ blank }) => blank !== null);
  type Json = Record<string, unknown>;
  const daysFromNow = (days: number) => new Date(Date.now() + days * DAY_MS).toISOString();
  const card = (id: string): Json => ({
    cardId: id,
    stability: 0.4,
    difficulty: 7,
    state: 2,
    scheduleStatus: 'review',
    dueAt: daysFromNow(-1),
    lastReviewAt: daysFromNow(-2),
    reps: 1,
    lapses: 0,
    scheduledDays: 1,
    learningStep: 0,
  });
  const entry = (item: DemoItem): Json => ({ item, topic: 'survival-basics', card: card(item.id) });
  const good = entry(goodItem);
  const other = entry(otherItem);
  const save = (over: Json) => JSON.stringify({ version: 1, cards: { [goodItem.id]: good }, ...over });
  const withBad = (over: Json) => save({ cards: { [goodItem.id]: good, [otherItem.id]: { ...other, ...over } } });
  const withBadCard = (over: Json) => withBad({ card: { ...card(otherItem.id), ...over } });
  const withBadItem = (over: Json) => withBad({ item: { ...otherItem, ...over } });

  async function openWith(page: Page, raw: string) {
    await stubSpeech(page, PAULINA);
    await page.addInitScript(
      ([key, value]) => {
        if (sessionStorage.getItem('seeded') === null) {
          sessionStorage.setItem('seeded', '1');
          localStorage.setItem(key, value);
        }
      },
      [STORAGE_KEY, raw] as const,
    );
    await openDemo(page);
  }

  const cases: [string, string, string[]][] = [
    ['two good cards', withBad({}), [goodItem.es, otherItem.es]],
    ['text cut short', save({}).slice(0, -1), []],
    ['an old version', save({ version: 0 }), []],
    ['cards stored as a list', save({ cards: [entry({ ...goodItem, id: '0' })] }), []],
    ['a due date in 1999', withBadCard({ dueAt: '1999-01-01T00:00:00.000Z' }), [goodItem.es]],
    ['a due date in the year 9999', withBadCard({ dueAt: '9999-01-01T00:00:00.000Z' }), [goodItem.es]],
    ['a last review two days from now', withBadCard({ lastReviewAt: daysFromNow(2) }), [goodItem.es]],
    ['a stability of zero', withBadCard({ stability: 0 }), [goodItem.es]],
    ['a difficulty of 99', withBadCard({ difficulty: 99 }), [goodItem.es]],
    ['a negative count', withBadCard({ reps: -5 }), [goodItem.es]],
    ['a state that does not match its status', withBadCard({ state: 0 }), [goodItem.es]],
    ['a status that names a built-in method', withBadCard({ scheduleStatus: 'toString' }), [goodItem.es]],
    ['a word with no Spanish', withBadItem({ es: undefined }), [goodItem.es]],
    ['a word with another id than its key', withBadItem({ id: 'other' }), [goodItem.es]],
    ['a blank with no answer', withBadItem({ answer: null }), [goodItem.es]],
    ['a topic that is not text', withBad({ topic: 5 }), [goodItem.es]],
    ['a bonus mark of "yes"', withBad({ bonus: 'yes' }), [goodItem.es]],
  ];
  for (const [name, raw, kept] of cases) {
    test(`${name}: the queue shows only what is good`, async ({ page }) => {
      const problems = watchErrors(page);
      await openWith(page, raw);
      await openTab(page, 'Review');
      await expect(page.locator('[data-queue]')).toBeVisible();
      expect((await queueWords(page)).sort()).toEqual([...kept].sort());
      await openTab(page, 'Lessons');
      await expect(page.locator('button[data-topic]').first()).toBeEnabled();
      expect(problems).toEqual([]);
    });
  }

  for (const [name, raw, kept] of [
    ['an unreadable save', save({}).slice(0, -1), []],
    ['a card with a garbage due date', withBadCard({ dueAt: 'garbage' }), [goodItem.es]],
  ] as [string, string, string[]][]) {
    test(`${name}: a lesson still works and the next save is clean`, async ({ page }) => {
      const problems = watchErrors(page);
      await openWith(page, raw);
      await pick(page, 'cdmx-slang');
      await playSession(page, { miss: 'none' });
      await openTab(page, 'Review');
      const words = await queueWords(page);
      expect(words).toHaveLength(1 + kept.length);
      expect(words).toEqual(expect.arrayContaining(kept));
      const saved = JSON.parse((await stored(page))!) as { cards: Json };
      expect(Object.keys(saved.cards)).toHaveLength(1 + kept.length);
      expect(problems).toEqual([]);
    });
  }
});

test('a topic file that fails to load offers a retry, then works', async ({ page }) => {
  const problems = watchErrors(page);
  await stubSpeech(page, PAULINA);
  await openDemo(page);
  const topicFile = '**/*survival-basics*';
  await page.route(topicFile, (route) => route.abort());
  await pick(page, 'survival-basics');
  await expect(page.locator('[data-error]')).toBeVisible();
  await page.unroute(topicFile);
  await button(page, 'Try again').click();
  await expect(page.locator('[data-exercise="flashcard"]')).toBeVisible();
  await playCards(page, { miss: 'none' });
  await expect(page.locator('[data-result]')).toBeVisible();
  expect(problems.sort()).toEqual([
    expect.stringMatching(
      /^console: Chido demo: could not start a session\. TypeError: Failed to fetch dynamically imported module: \S+\/_astro\/survival-basics\.\S+\.js$/,
    ),
    'console: Failed to load resource: net::ERR_FAILED',
  ]);
});
