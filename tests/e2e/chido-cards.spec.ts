import type { Page } from '@playwright/test';
import {
  PAULINA,
  expect,
  openDemo,
  openTab,
  overflow,
  placeInTab,
  screen,
  spokenTexts,
  stubSpeech,
  test,
  topicItems,
} from './helpers/chido';
import { READ_MS, answerCard, longestItems, playSession, readFlashcard } from './helpers/chido-lesson';
import { saveDueWords, startReview } from './helpers/chido-review';

const FRAME_WIDTHS = [278, 348, 688, 1038];
const FRAME_HEIGHT = 600;
const FRAMED = 640;
const minTap = (width: number) => (width < FRAMED ? 44 : 28);
const AUTO_PLAY_MS = 300;
const SETTLE_MS = 100;

test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'each test sets its own frame size'));

const showWord = (page: Page) => page.getByRole('button', { name: 'Can’t listen? Show the word' });
const button = (page: Page, name: string) => page.getByRole('button', { name });
const word = (page: Page) => page.locator('[data-listen-fallback] [data-es]');
const placeOfOptions = (page: Page) => placeInTab(page, '[data-options]');
const isSpeaking = (page: Page) => page.evaluate(() => window.speechSynthesis.speaking);

async function expectCardFits(page: Page) {
  const spill = await screen(page).locator('.stage').evaluate((stage) => stage.scrollHeight - stage.clientHeight);
  expect(spill).toBeLessThanOrEqual(0);
  expect(await overflow(page)).toBeLessThanOrEqual(0);
}

for (const width of FRAME_WIDTHS) {
  test(`"Can’t listen?" stops the sound, shows the word, and moves no option at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: FRAME_HEIGHT });
    await stubSpeech(page, PAULINA, 'endless');
    await saveDueWords(page, longestItems());
    await openDemo(page);
    await startReview(page);
    let listening = 0;
    await playSession(page, {
      miss: 'none',
      onCard: async (type) => {
        if (type !== 'listeningMatch') return;
        listening += 1;
        if (listening === 1) {
          await expect.poll(() => isSpeaking(page)).toBe(true);
          const before = await placeOfOptions(page);
          expect((await showWord(page).boundingBox())!.height).toBeGreaterThanOrEqual(minTap(width));
          await expectCardFits(page);
          await showWord(page).click();
          await expect(word(page)).toBeVisible();
          expect(await isSpeaking(page)).toBe(false);
          expect(await placeOfOptions(page)).toEqual(before);
        }
        await expect(word(page)).toBeVisible();
        await expect(page.locator('[data-listen-fallback]')).toContainText('What does it mean?');
        await expectCardFits(page);
        await page.waitForTimeout(SETTLE_MS);
        await expect(page.locator('[data-voice-notice]')).toHaveCount(0);
      },
    });
    expect(listening).toBe(longestItems().length);
    expect(await spokenTexts(page), 'only the first card played by itself').toHaveLength(1);
  });

  test(`a finished sentence comes with the word’s English and moves no option at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: FRAME_HEIGHT });
    await stubSpeech(page, 'none');
    const items = longestItems().filter((item) => item.blank !== null);
    await saveDueWords(page, items);
    await openDemo(page);
    await startReview(page);
    const meaning = page.locator('[data-fill-meaning]');
    const seen: string[] = [];
    let before: Awaited<ReturnType<typeof placeOfOptions>> | null = null;
    await playSession(page, {
      miss: 'all',
      onCard: async (type) => {
        if (type !== 'fillBlank') return;
        await expect(meaning, 'the English would give the answer away').toBeHidden();
        before = await placeOfOptions(page);
      },
      onAnswered: async (type) => {
        if (type !== 'fillBlank') return;
        await expect(meaning).toBeVisible();
        seen.push(await meaning.innerText());
        expect(await placeOfOptions(page)).toEqual(before);
        await expectCardFits(page);
      },
    });
    expect(seen.sort()).toEqual(items.map(({ es, en }) => `${es} = ${en}`).sort());
  });

}

for (const width of [348, 1038]) {
  test(`a double-click on "Can’t listen?" plays nothing at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: FRAME_HEIGHT });
    await stubSpeech(page, PAULINA);
    await saveDueWords(page, topicItems('cdmx-slang').filter(({ es }) => es === 'neta'));
    await openDemo(page);
    await startReview(page);
    await readFlashcard(page);
    await answerCard(page, () => false);
    await button(page, 'Continue').click();
    await expect.poll(() => spokenTexts(page)).toHaveLength(1);

    await showWord(page).scrollIntoViewIfNeeded();
    const box = (await showWord(page).boundingBox())!;
    const spot = { x: box.x + box.width / 4, y: box.y + box.height / 2 };
    await page.mouse.dblclick(spot.x, spot.y);
    await expect(word(page)).toBeVisible();
    const isOnSpeaker = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)!.closest('.speaker') !== null, spot);
    expect(isOnSpeaker, 'the speaker took the place of the button').toBe(true);
    await page.waitForTimeout(READ_MS);
    expect(await spokenTexts(page), 'the second click played the word').toHaveLength(1);

    await page.mouse.click(spot.x, spot.y);
    await expect.poll(() => spokenTexts(page)).toHaveLength(2);
  });
}

test('the sentence does not move when its English appears', async ({ page }) => {
  await page.setViewportSize({ width: 1038, height: FRAME_HEIGHT });
  await stubSpeech(page, 'none');
  await saveDueWords(page, topicItems('survival-basics').filter(({ es }) => es === '¿Qué hora es?'));
  await openDemo(page);
  await startReview(page);
  const top = async () => (await placeInTab(page, '[data-exercise="fillBlank"] h2')).y;
  let before = 0;
  await playSession(page, {
    miss: 'none',
    onCard: async (type) => {
      if (type !== 'fillBlank') return;
      await page.waitForTimeout(SETTLE_MS * 3);
      before = await top();
    },
    onAnswered: async (type) => {
      if (type === 'fillBlank') expect(await top()).toBe(before);
    },
  });
  expect(before).toBeGreaterThan(0);
});

test('a listening card stays silent while another tab is open, and speaks once when the visitor is back', async ({ page }) => {
  await stubSpeech(page, PAULINA);
  await saveDueWords(page, topicItems('cdmx-slang').slice(0, 1));
  await openDemo(page);
  await openTab(page, 'Games');
  await startReview(page);
  await readFlashcard(page);
  await answerCard(page, () => false);
  await page.evaluate(() => {
    const buttons = [...document.querySelectorAll('button')];
    buttons.find((b) => b.textContent === 'Continue')!.click();
    document.getElementById('tab-games')!.click();
  });
  await expect(screen(page).getByRole('heading', { level: 1 })).toHaveText('Games');
  await page.waitForTimeout(AUTO_PLAY_MS * 2);
  expect(await spokenTexts(page)).toEqual([]);

  await openTab(page, 'Review');
  await expect.poll(() => spokenTexts(page)).toHaveLength(1);
  await openTab(page, 'Games');
  await openTab(page, 'Review');
  await page.waitForTimeout(AUTO_PLAY_MS * 2);
  expect(await spokenTexts(page), 'it played already').toHaveLength(1);
});

test('"Can’t listen?" works by keyboard and lasts for one lesson', async ({ page }) => {
  await stubSpeech(page, PAULINA);
  await saveDueWords(page, topicItems('cdmx-slang').slice(0, 2));
  await openDemo(page);
  await startReview(page);
  let used = false;
  await playSession(page, {
    miss: 'none',
    onCard: async (type) => {
      if (type !== 'listeningMatch' || used) return;
      used = true;
      await expect(page.locator('[data-exercise] h2')).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(button(page, 'Play the Spanish again')).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(showWord(page)).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(word(page)).toBeVisible();
      await expect(page.locator('[data-exercise] h2'), 'the button is gone, so focus goes to the word').toBeFocused();
    },
  });
  expect(used).toBe(true);

  await openTab(page, 'Lessons');
  await page.locator('button[data-topic="cdmx-slang"]').click();
  let heard = false;
  await playSession(page, {
    miss: 'none',
    onCard: async (type) => {
      if (type !== 'listeningMatch' || heard) return;
      heard = true;
      await expect(page.locator('[data-exercise]')).toContainText('What did you hear?');
    },
  });
  expect(heard).toBe(true);
});

test('"Can’t listen?" pressed before the sound starts keeps the card silent', async ({ page }) => {
  await stubSpeech(page, PAULINA);
  await saveDueWords(page, topicItems('cdmx-slang').slice(0, 1));
  await openDemo(page);
  await startReview(page);
  await readFlashcard(page);
  await answerCard(page, () => false);
  await page.evaluate(() => {
    new MutationObserver(() => {
      [...document.querySelectorAll('button')].find((b) => b.textContent!.includes('Can’t listen?'))?.click();
    }).observe(document.body, { subtree: true, childList: true });
  });
  await button(page, 'Continue').click();
  await expect(word(page)).toBeVisible();
  await page.waitForTimeout(AUTO_PLAY_MS * 2);
  expect(await spokenTexts(page)).toEqual([]);
});
