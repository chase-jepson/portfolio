import type { Page, Route } from '@playwright/test';
import {
  PAULINA,
  expect,
  micLog,
  openDemo,
  openTab,
  placeInTab,
  saveProfile,
  screen,
  spokenTexts,
  stubMicrophone,
  stubSpeech,
  test,
  topicItems,
  watchErrors,
  type Device,
  type Mic,
} from './helpers/chido';
import {
  LESSON_WORDS,
  READ_MS,
  answerCard,
  expectedOrder,
  playCards,
  playSession,
  readFlashcard,
  readFlashcards,
  sayWord,
} from './helpers/chido-lesson';
import { queueWords, saveDueWords, startReview } from './helpers/chido-review';

const SLANG = topicItems('cdmx-slang');
const ALL_SLANG = SLANG.map(({ es }) => es).join(' ');

const card = (page: Page) => screen(page).locator('[data-exercise="speakCompare"]');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const outcome = (page: Page) => card(page).locator('[data-spoken]');
const feedback = (page: Page) => screen(page).locator('[data-feedback]');
const speaker = (page: Page) => card(page).getByRole('button', { name: 'Play the Spanish' });
const pick = (page: Page, slug: string) => page.locator(`button[data-topic="${slug}"]`).click();
const buttonPlaces = (page: Page) =>
  card(page)
    .locator('.say button')
    .evaluateAll((buttons) =>
      buttons.map((b) => {
        const { x, y, width, height } = b.getBoundingClientRect();
        return [x, y, width, height].map(Math.round).join(' ');
      }),
    );

test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'one width is enough: this checks behavior'));

async function openSpeakCard(page: Page, mic: Mic, es = 'neta') {
  await stubSpeech(page, PAULINA);
  await stubMicrophone(page, mic);
  await saveDueWords(page, [...SLANG, ...topicItems('food-and-drink')].filter((item) => item.es === es));
  await openDemo(page);
  await startReview(page);
  await readFlashcard(page);
  for (const _type of ['multipleChoice', 'listeningMatch']) {
    await answerCard(page, () => false);
    await button(page, 'Continue').click();
  }
  await expect(card(page)).toBeVisible();
  await page.waitForTimeout(READ_MS);
}

test.describe('a whole lesson', () => {
  test('with "Pretend I said it": every word counts, and nothing asks for the microphone', async ({ page }) => {
    const problems = watchErrors(page);
    await stubSpeech(page, PAULINA);
    await stubMicrophone(page, { hears: 'padre' });
    await openDemo(page);
    await pick(page, 'survival-basics');
    const { order, words, missed } = await playSession(page, { miss: 'none', say: 'pretend' });
    expect(order).toEqual(expectedOrder(words, 'survival-basics'));
    expect(order.filter((type) => type === 'speakCompare')).toHaveLength(LESSON_WORDS);
    expect(missed).toEqual([]);
    await expect(screen(page).locator('[data-result]')).toContainText('100%');
    await expect(screen(page).locator('[data-bonus]')).toBeVisible();
    expect(await micLog(page)).toEqual({ asked: 0, on: 0 });
    expect(problems).toEqual([]);
  });

  test('with a microphone that hears the right word', async ({ page }) => {
    await stubSpeech(page, PAULINA);
    await stubMicrophone(page, { hears: ALL_SLANG });
    await openDemo(page);
    await pick(page, 'cdmx-slang');
    await playSession(page, { miss: 'none', say: 'microphone' });
    await expect(screen(page).locator('[data-result]')).toContainText('100%');
    expect(await micLog(page)).toEqual({ asked: LESSON_WORDS, on: 0 });
  });

  test('a skipped word is a miss, so it goes into the queue, and no other word does', async ({ page }) => {
    await stubSpeech(page, PAULINA);
    await stubMicrophone(page, { hears: 'something else' });
    await openDemo(page);
    await pick(page, 'cdmx-slang');
    let skipped = '';
    for (let step = 1; step <= 4 * LESSON_WORDS; step += 1) {
      await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(step));
      const type = await screen(page).locator('[data-exercise]').getAttribute('data-exercise');
      if (type === 'flashcard') {
        await readFlashcard(page);
        continue;
      }
      if (type !== 'speakCompare') await answerCard(page, () => false);
      else if (skipped === '') skipped = await sayWord(page, 'skip');
      else await sayWord(page);
      await button(page, 'Continue').click();
    }
    await expect(screen(page).locator('[data-result]')).toContainText('93%');
    await expect(screen(page).locator('[data-result]')).toContainText('You missed 1 word.');
    await openTab(page, 'Review');
    expect(await queueWords(page)).toEqual([skipped]);
  });

  for (const [mic, reason] of [
    ['blocked', 'The microphone is blocked for this page.'],
    ['offline', 'Your browser couldn’t listen just now.'],
  ] as const) {
    test(`with a microphone that is ${mic}: it says why, and costs no point`, async ({ page }) => {
      await stubSpeech(page, PAULINA);
      await stubMicrophone(page, mic);
      await openDemo(page);
      await pick(page, 'cdmx-slang');
      let tries = 0;
      const { missed } = await playSession(page, {
        miss: 'none',
        onCard: async (type) => {
          if (type !== 'speakCompare') return;
          tries += 1;
          await page.waitForTimeout(READ_MS);
          await button(page, 'Use my microphone').click();
          await expect(card(page)).toContainText(reason);
          await expect(outcome(page)).toHaveCount(0);
          await expect(button(page, 'Continue')).toHaveCount(0);
        },
      });
      expect(tries).toBe(LESSON_WORDS);
      expect(missed).toEqual([]);
      await expect(screen(page).locator('[data-result]')).toContainText('100%');
    });
  }

  test('in a browser that can’t listen: one choice, the reason, and full marks', async ({ page }) => {
    await stubSpeech(page, 'none');
    await stubMicrophone(page, 'missing');
    await openDemo(page);
    await pick(page, 'cdmx-slang');
    await playSession(page, {
      miss: 'none',
      onCard: async (type) => {
        if (type !== 'speakCompare') return;
        await expect(button(page, 'Use my microphone')).toHaveCount(0);
        await expect(card(page)).toContainText('This browser can’t turn speech into text');
        await expect(card(page)).toContainText('Say it out loud');
      },
    });
    await expect(screen(page).locator('[data-result]')).toContainText('100%');
  });
});

test.describe('one card', () => {
  test('shows the word, its sound, and its meaning, and plays the word only on a tap', async ({ page }) => {
    await openSpeakCard(page, { hears: 'neta' });
    const word = SLANG.find(({ es }) => es === 'neta')!;
    await expect(card(page).locator('h2')).toBeFocused();
    await expect(card(page).locator('h2')).toContainText('Listen first, then say it');
    await expect(card(page).locator('[data-es]')).toHaveText('neta');
    await expect(card(page)).toContainText(word.phonetic!.replaceAll('-', '\u2011'));
    await expect(card(page)).toContainText(word.en);
    const before = (await spokenTexts(page)).length;
    await speaker(page).click();
    await expect.poll(async () => (await spokenTexts(page)).slice(before).map(({ text }) => text)).toEqual(['neta']);
  });

  test('a pass says "Got It!", and Continue has the focus', async ({ page }) => {
    await openSpeakCard(page, { hears: 'la neta' });
    await button(page, 'Use my microphone').click();
    await expect(outcome(page)).toHaveText('Got It!');
    await expect(feedback(page)).toHaveText('¡Eso! You said it.');
    await expect(button(page, 'Continue')).toBeFocused();
  });

  test('a pretended pass doesn’t claim that it heard anything', async ({ page }) => {
    await openSpeakCard(page, { hears: 'neta' });
    await button(page, 'Pretend I said it').click();
    await expect(outcome(page)).toHaveText('Got It!');
    await expect(feedback(page)).toHaveText('¡Eso! I’ll take your word for it.');
    await expect(button(page, 'Continue')).toBeFocused();
  });

  test('another word: Heard, Expected, Retry, and Skip', async ({ page }) => {
    await openSpeakCard(page, { hears: 'padre' });
    await button(page, 'Use my microphone').click();
    await expect(outcome(page).locator('p')).toHaveText('Heard: “padre” Expected: “neta”');
    await expect(outcome(page).locator('p')).toBeFocused();
    await expect(button(page, 'Continue'), 'a miss is not an answer yet').toHaveCount(0);

    await page.waitForTimeout(READ_MS);
    await button(page, 'Retry').click();
    await expect(outcome(page)).toHaveCount(0);
    await expect(button(page, 'Use my microphone')).toBeFocused();
    await page.waitForTimeout(READ_MS);
    await button(page, 'Use my microphone').click();
    await expect(outcome(page)).toHaveAttribute('data-spoken', 'fail');

    await page.waitForTimeout(READ_MS);
    await button(page, 'Skip').click();
    await expect(feedback(page)).toHaveText('Skipped, so it counts as a miss.');
    await expect(button(page, 'Continue')).toBeFocused();
    await expect(button(page, 'Skip'), 'the card is answered').toHaveCount(0);
    await expect(button(page, 'Retry')).toHaveCount(0);
    expect(await micLog(page)).toEqual({ asked: 2, on: 0 });
  });

  test('a miss and then a pass is no miss', async ({ page }) => {
    await openSpeakCard(page, { hears: 'padre' });
    await button(page, 'Use my microphone').click();
    await expect(outcome(page)).toHaveAttribute('data-spoken', 'fail');
    await page.waitForTimeout(READ_MS);
    await button(page, 'Retry').click();
    await sayWord(page);
    await button(page, 'Continue').click();
    await expect(screen(page).locator('[data-result]')).toContainText('100%');
  });

  test('a double-click on Retry doesn’t start the microphone, and doesn’t pretend', async ({ page }) => {
    await openSpeakCard(page, { hears: 'padre' });
    await button(page, 'Use my microphone').click();
    await expect(button(page, 'Retry')).toBeVisible();
    await page.waitForTimeout(READ_MS);
    await page.evaluate(() => {
      new MutationObserver((_changes, observer) => {
        const choices = document.querySelectorAll<HTMLElement>('.speak-choice button');
        if (choices.length === 0) return;
        observer.disconnect();
        choices.forEach((choice) => choice.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 })));
      }).observe(document.body, { subtree: true, childList: true });
    });
    await button(page, 'Retry').click();
    await page.waitForTimeout(READ_MS);
    await expect(button(page, 'Use my microphone')).toBeVisible();
    await expect(outcome(page)).toHaveCount(0);
    expect((await micLog(page)).asked).toBe(1);
  });

  test('the speaker is away while the microphone is on, or the app would pass its own test', async ({ page }) => {
    await openSpeakCard(page, 'silent');
    await expect(speaker(page)).toBeVisible();
    await button(page, 'Use my microphone').click();
    await expect.poll(async () => (await micLog(page)).on).toBe(1);
    await expect(speaker(page)).toHaveCount(0);
    await button(page, 'Stop').click();
    await expect(speaker(page)).toBeVisible();
  });

  test('leaving the review turns the microphone off, and nothing counts', async ({ page }) => {
    await openSpeakCard(page, 'silent');
    await button(page, 'Use my microphone').click();
    await expect.poll(async () => (await micLog(page)).on).toBe(1);
    await button(page, 'Review queue').click();
    await expect(screen(page).locator('[data-queue-due] li')).toHaveCount(1);
    await expect.poll(async () => (await micLog(page)).on).toBe(0);
  });

  test('a switch of device in the middle of a try gives one answer', async ({ page }) => {
    await openSpeakCard(page, { hears: 'neta' });
    await button(page, 'Use my microphone').click();
    for (const device of ['mac', 'ipad']) await page.locator(`.device-switch [data-for="${device}"]`).click();
    await expect(outcome(page)).toHaveText('Got It!');
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '4');
    expect(await micLog(page)).toEqual({ asked: 1, on: 0 });
  });

  for (const said of ['la carta', 'El menú']) {
    test(`a card with two ways to say it takes either one: ${said}`, async ({ page }) => {
      await openSpeakCard(page, { hears: said }, 'La carta / El menú');
      await button(page, 'Use my microphone').click();
      await expect(outcome(page)).toHaveText('Got It!');
    });
  }

  test('a long text that it heard by mistake moves nothing, and keeps the card on the screen', async ({ page }) => {
    await page.setViewportSize({ width: 1038, height: 600 });
    await openSpeakCard(page, { hears: 'no sé qué decir pero sigo hablando y hablando sin parar '.repeat(6) });
    const placeOfPretend = () => placeInTab(page, '.speak-choice .secondary');
    const before = await placeOfPretend();
    await button(page, 'Use my microphone').click();
    await expect(card(page).locator('.speak-note em')).toBeVisible();
    expect(await placeOfPretend(), 'while it listens').toEqual(before);
    await expect(button(page, 'Skip')).toBeVisible();
    expect(await screen(page).evaluate((panel) => panel.scrollHeight - panel.clientHeight)).toBe(0);
  });

  for (const height of [600, 844]) {
    test(`pressing the microphone moves no button on the narrowest phone, ${height}px tall`, async ({ page }) => {
      await page.setViewportSize({ width: 278, height });
      await openSpeakCard(page, 'silent');
      const before = await buttonPlaces(page);
      await button(page, 'Use my microphone').click();
      await expect.poll(async () => (await micLog(page)).on).toBe(1);
      await expect(button(page, 'Stop')).toBeVisible();
      expect(await buttonPlaces(page), 'Stop and Pretend').toEqual(before);
    });
  }
});

for (const [name, device] of [
  ['iPhone', 'iphone'],
  ['iPad', 'ipad'],
  ['Mac', 'mac'],
] as [string, Device][]) {
  test(`the rule under the question stays where it is on every card: ${name}`, async ({ page }) => {
    await page.setViewportSize({ width: 1038, height: 720 });
    await stubSpeech(page, PAULINA);
    await saveProfile(page, { device });
    await saveDueWords(page, topicItems('survival-basics').filter(({ es }) => es === 'Gracias'));
    await openDemo(page);
    await startReview(page);
    const places = new Set<string>();
    const measure = async (type: string) => {
      if (type === 'flashcard') return;
      const { y, height } = await placeInTab(page, type === 'speakCompare' ? '.say' : '[data-options]');
      places.add(`${y}, ${height} tall`);
    };
    await playSession(page, { miss: 'none', onCard: measure, onAnswered: measure });
    expect([...places]).toHaveLength(1);
  });
}

test('the last card keeps its words while the finished lesson waits for the queue', async ({ page }) => {
  await stubSpeech(page, PAULINA);
  await stubMicrophone(page, { hears: 'padre' });
  await openDemo(page);
  const held: Route[] = [];
  await page.route('**/_astro/fsrs-*.js', (route) => void held.push(route));
  await pick(page, 'cdmx-slang');
  await playCards(page, { miss: 'none', say: 'skip' });
  await expect(button(page, 'One moment…')).toBeDisabled();
  await expect(feedback(page)).toHaveText('Skipped, so it counts as a miss.');
  await Promise.all(held.map((route) => route.continue()));
  await expect(screen(page).locator('[data-result]')).toBeVisible();
});

test.describe('the code of the speak card', () => {
  const SPEAK_CODE = '**/_astro/speak-parts*.js';
  const isSpeakCode = (url: string) => url.includes('/speak-parts');

  async function playToSpeakCard(page: Page, mic: Mic = { hears: ALL_SLANG }) {
    await stubSpeech(page, PAULINA);
    await stubMicrophone(page, mic);
    await openDemo(page);
    await pick(page, 'cdmx-slang');
    await readFlashcards(page);
    for (let i = 0; i < 2 * LESSON_WORDS; i += 1) {
      await answerCard(page, () => false);
      await button(page, 'Continue').click();
    }
    await expect(card(page)).toBeVisible();
    await page.waitForTimeout(READ_MS);
  }

  test('loads during the lesson, before the first speak card needs it, and not with the page', async ({ page }) => {
    const loaded: string[] = [];
    page.on('requestfinished', (request) => loaded.push(request.url()));
    await stubSpeech(page, PAULINA);
    await openDemo(page);
    await pick(page, 'cdmx-slang');
    await expect(screen(page).locator('[data-exercise="flashcard"]')).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(loaded.filter(isSpeakCode), 'with the first flashcard').toEqual([]);
    await readFlashcards(page);
    await expect.poll(() => loaded.filter(isSpeakCode).length, 'with the first question').toBe(1);
  });

  test('when it fails: it says so, pretending still counts, and a retry brings the microphone', async ({ page }) => {
    await page.route(SPEAK_CODE, (route) => route.abort());
    await playToSpeakCard(page);
    await expect(card(page)).toContainText('The microphone part didn’t load.');
    await expect(button(page, 'Use my microphone')).toHaveCount(0);
    await button(page, 'Pretend I said it').click();
    await expect(feedback(page)).toHaveText('¡Eso! I’ll take your word for it.');
    await expect(button(page, 'Continue')).toBeFocused();
    await expect(button(page, 'Pretend I said it'), 'the card is answered').toHaveCount(0);
    await button(page, 'Continue').click();

    await expect(card(page)).toContainText('The microphone part didn’t load.');
    await page.unroute(SPEAK_CODE);
    await page.waitForTimeout(READ_MS);
    const retryPlace = await button(page, 'Try again').boundingBox();
    await button(page, 'Try again').click();
    await expect(button(page, 'Use my microphone')).toBeEnabled();
    expect(await button(page, 'Use my microphone').boundingBox(), 'where Try again was').toEqual(retryPlace);
    await expect(card(page).locator('h2'), 'Try again is gone, so the word takes the focus').toBeFocused();
    for (let i = 1; i < LESSON_WORDS; i += 1) {
      await sayWord(page, 'microphone');
      await button(page, 'Continue').click();
    }
    await expect(screen(page).locator('[data-result]')).toContainText('100%');
  });

  test('when it stalls: nobody waits, and an answered card gets no new buttons when it arrives', async ({ page }) => {
    const held: Route[] = [];
    await page.route(SPEAK_CODE, (route) => void held.push(route));
    await playToSpeakCard(page);
    await button(page, 'Pretend I said it').click();
    await expect(feedback(page)).toHaveText('¡Eso! I’ll take your word for it.');
    await Promise.all(held.map((route) => route.continue()));
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(READ_MS);
    await expect(button(page, 'Use my microphone')).toHaveCount(0);
    await expect(button(page, 'Continue')).toBeFocused();
    await button(page, 'Continue').click();
    await expect(button(page, 'Use my microphone')).toBeVisible();
  });

  for (const [name, size, device, mic] of [
    ['a 600px Mac', { width: 1038, height: 600 }, 'mac', { hears: ALL_SLANG }],
    ['a 278px phone', { width: 278, height: 600 }, 'iphone', { hears: ALL_SLANG }],
    ['a browser that can’t listen', { width: 278, height: 600 }, 'iphone', 'missing'],
  ] as [string, { width: number; height: number }, Device, Mic][]) {
    test(`arriving while the card shows, it moves no button: ${name}`, async ({ page }) => {
      await page.setViewportSize(size);
      await saveProfile(page, { device });
      const held: Route[] = [];
      await page.route(SPEAK_CODE, (route) => void held.push(route));
      await playToSpeakCard(page, mic);
      const before = await buttonPlaces(page);
      const waiting = await card(page).locator('.say button:disabled').allInnerTexts();
      await Promise.all(held.map((route) => route.continue()));
      await expect(card(page).locator('.speak-choice[data-mic]')).toBeVisible();
      expect(await buttonPlaces(page)).toEqual(before);
      expect(waiting, 'the button that waits for its code').toEqual(mic === 'missing' ? [] : ['Use my microphone']);
    });
  }

  test('a double-click on Try again doesn’t start the microphone that takes its place', async ({ page }) => {
    await page.route(SPEAK_CODE, (route) => route.abort());
    await playToSpeakCard(page);
    await expect(button(page, 'Try again')).toBeVisible();
    await page.unroute(SPEAK_CODE);
    await page.waitForTimeout(READ_MS);
    await page.evaluate(() => {
      new MutationObserver((_changes, observer) => {
        const microphone = document.querySelector('.speak-choice[data-mic] .primary');
        if (microphone === null) return;
        observer.disconnect();
        microphone.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }));
      }).observe(document.body, { subtree: true, childList: true });
    });
    await button(page, 'Try again').click();
    await expect(card(page).locator('.speak-choice[data-mic]')).toBeVisible();
    await page.waitForTimeout(READ_MS);
    expect((await micLog(page)).asked, 'the microphone stays off').toBe(0);
    await expect(button(page, 'Use my microphone')).toBeEnabled();
  });
});

test('the score of a review counts its speak cards', async ({ page }) => {
  await stubSpeech(page, PAULINA);
  await stubMicrophone(page, { hears: 'padre' });
  await saveDueWords(page, SLANG.filter(({ es }) => es === 'neta'));
  await openDemo(page);
  await startReview(page);
  await playCards(page, { miss: 'none', say: 'skip' });
  const total = SLANG.find(({ es }) => es === 'neta')!.blank === null ? 4 : 5;
  await expect(screen(page).locator('[data-result]')).toContainText(`${Math.floor(((total - 1) * 100) / total)}%`);
  await expect(screen(page).locator('[data-result]')).toContainText('You missed it this time.');
});
