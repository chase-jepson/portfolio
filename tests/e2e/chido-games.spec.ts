import type { Page } from '@playwright/test';
import {
  DEMO_PATH,
  DEVICES,
  PAULINA,
  blockStorage,
  expect,
  firstItems,
  micLog,
  openTab,
  overflow,
  saveProfile,
  screen,
  spokenTexts,
  stubMicrophone,
  stubSpeech,
  test,
  topicItems,
  type Mic,
} from './helpers/chido';
import {
  bitesLeft,
  button,
  covered,
  cramped,
  fixDraws,
  hangmanResult,
  keysOf,
  letterKey,
  openGames,
  openHangman,
  openTwister,
  pickDevice,
  rate,
  round,
  shownWord,
  step,
  taco,
  wordsOf,
  wrongKeysOf,
} from './helpers/chido-games';
import { saveDueWords } from './helpers/chido-review';

const APP_STORE = 'https://apps.apple.com/us/app/chido-guey/id6761034601';
const PROFILE_KEY = 'chido-demo:profile:v1';
const TRES_TRISTES = 'Tres tristes tigres tragaban trigo en un trigal';
const SETTLE_MS = 100;

const savedProfile = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}'), PROFILE_KEY);
const type = (page: Page, letters: readonly string[]) => page.keyboard.type(letters.join(''));
const heading = (page: Page) => screen(page).getByRole('heading', { level: 2 });
const seconds = async (page: Page) => {
  const [, minutes, rest] = /(\d+):([\d.]+)/.exec(await screen(page).getByRole('timer').innerText())!;
  return Number(minutes) * 60 + Number(rest);
};
const setPageHidden = (page: Page, isHidden: boolean) =>
  page.evaluate((hidden) => {
    Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, isHidden);
const expectFocusInTab = (page: Page) =>
  expect.poll(() => screen(page).evaluate((tab) => tab.contains(document.activeElement) && document.activeElement!.checkVisibility())).toBe(true);

test.beforeEach(async ({ page }) => {
  await stubSpeech(page, PAULINA);
  await fixDraws(page);
});
const onlyOnce = () => test.skip(test.info().project.name !== 'desktop', 'one width is enough: this checks behavior');

test.describe('the Games tab', () => {
  test.beforeEach(onlyOnce);

  test('shows the app’s four games: two play, and two are in the app', async ({ page }) => {
    await openGames(page);
    await expect(screen(page).locator('.card-title')).toHaveText(['Hangman', 'Word Search', 'Word Relations', 'Tongue Twisters']);
    await expect(screen(page).locator('[data-game]')).toHaveCount(2);
    for (const name of [/^Word Search/, /^Word Relations/]) {
      const card = screen(page).getByRole('link', { name });
      await expect(card).toContainText('In the app');
      await expect(card).toHaveAttribute('href', APP_STORE);
    }
  });

  test('loads its script and its styles only when it opens', async ({ page }) => {
    const files: string[] = [];
    page.on('response', (response) => files.push(new URL(response.url()).pathname));
    const html = await (await page.goto(DEMO_PATH))!.text();
    await expect(page.locator('.chido')).toHaveAttribute('data-ready', 'true');
    const gameFiles = () => files.filter((path) => path.includes('GamesTab'));
    expect(gameFiles()).toEqual([]);
    expect(html).not.toContain('hm-round');
    await openTab(page, 'Games');
    await expect(screen(page).locator('[data-game="hangman"]')).toBeVisible();
    expect(gameFiles()).not.toEqual([]);
  });

  test('the games make no sound and ask for no microphone by themselves', async ({ page }) => {
    await openHangman(page, 'getting-around');
    await type(page, keysOf('estación'));
    await expect(hangmanResult(page)).toBeVisible();
    await openTab(page, 'Lessons');
    await openTab(page, 'Games');
    await button(page, 'Back to Games').click();
    await screen(page).locator('[data-game="twisters"]').click();
    await screen(page).locator('[data-twister="parangaricutirimicuaro"]').click();
    await rate(page);
    await button(page, 'Start').click();
    await page.waitForTimeout(500);
    expect(await spokenTexts(page)).toEqual([]);
    expect(await micLog(page)).toEqual({ asked: 0, on: 0 });
  });
});

test.describe('Hangman', () => {
  test.beforeEach(onlyOnce);

  test('lists the demo’s topics with their words', async ({ page }) => {
    await openGames(page);
    await screen(page).locator('[data-game="hangman"]').click();
    await expect(screen(page).getByRole('heading', { level: 1 })).toHaveText('Choose a Category');
    const rows = screen(page).locator('[data-category]');
    await expect(rows).toHaveCount(5);
    for (const row of await rows.all()) {
      const words = wordsOf((await row.getAttribute('data-category'))!);
      await expect(row).toContainText(`${words.length} words`);
    }
  });

  test('a win with a real keyboard: letters appear with their marks, then the word and its meaning', async ({ page }) => {
    const [word] = wordsOf('getting-around');
    expect(word).toBe('estación');
    await openHangman(page, 'getting-around');
    expect(await shownWord(page)).toBe('________');
    await expect(round(page)).toContainText('(8 letters)');

    await page.keyboard.press('o');
    expect(await shownWord(page)).toBe('______ó_');
    await expect(letterKey(page, 'o')).toHaveAttribute('data-state', 'right');
    await page.keyboard.press('Shift+Z');
    await expect(bitesLeft(page)).toHaveText('6 bites left');
    await page.keyboard.press('z');
    await page.keyboard.press('o');
    await expect(bitesLeft(page), 'a repeated guess costs nothing').toHaveText('6 bites left');

    await type(page, keysOf(word));
    await expect(round(page)).toHaveAttribute('data-hangman', 'won');
    await expect(heading(page)).toHaveText('Word Complete!');
    await expect(heading(page)).toBeFocused();
    const { en } = topicItems('getting-around').find(({ es }) => es.toLowerCase() === word)!;
    await expect(hangmanResult(page)).toContainText(word);
    await expect(hangmanResult(page)).toContainText(en);
    await expect(hangmanResult(page).locator('dd')).toHaveText(['9', /^0:\d\d$/, '+3 XP']);
    expect((await savedProfile(page)).xp).toBe(3);

    await button(page, 'Play the Spanish').click();
    expect((await spokenTexts(page)).map(({ text }) => text)).toEqual(['Estación']);
  });

  test('a loss with the keys on the screen: the taco goes bite by bite, then the word', async ({ page }) => {
    const [word] = wordsOf('getting-around');
    await openHangman(page, 'getting-around');
    await expect(taco(page)).toHaveAttribute('data-bites', '0');
    await expect(taco(page).locator('[data-taco]')).toHaveCount(1);
    await expect(taco(page).locator('[data-bite], [data-crumb]')).toHaveCount(0);
    await expect(bitesLeft(page)).toHaveText('7 bites left');
    for (const [i, letter] of wrongKeysOf(word).slice(0, 7).entries()) {
      const bites = i + 1;
      await letterKey(page, letter).click();
      await expect(letterKey(page, letter)).toHaveAttribute('data-state', 'wrong');
      await expect(taco(page)).toHaveAttribute('data-bites', String(bites));
      await expect(bitesLeft(page)).toHaveText(bites === 7 ? 'Only crumbs left!' : bites === 6 ? '1 bite left' : `${7 - bites} bites left`);
      await expect(taco(page).locator('mask [data-bite]')).toHaveCount(Math.min(bites, 6));
      await expect(taco(page).locator('[data-crumb]').first()).toBeVisible();
    }
    await expect(taco(page).locator('[data-taco]'), 'after the seventh bite, nothing is left of it').toHaveCount(0);
    await expect(round(page)).toHaveAttribute('data-hangman', 'lost');
    await expect(round(page).getByRole('status')).toHaveText('Only crumbs left. The word was estación.');

    await expect(heading(page)).toHaveText('Game Over');
    await expect(hangmanResult(page)).toContainText('The word was estación — Station (metro stop)');
    await expect(hangmanResult(page).locator('dd').last()).toHaveText('—');
    expect((await savedProfile(page)).xp ?? 0).toBe(0);
  });

  test('a win keeps the rest of the taco, and it steams', async ({ page }) => {
    const [word] = wordsOf('getting-around');
    await openHangman(page, 'getting-around');
    await type(page, wrongKeysOf(word).slice(0, 2));
    await expect(taco(page).locator('[data-steam]')).toHaveCount(0);
    await type(page, keysOf(word));
    await expect(round(page)).toHaveAttribute('data-hangman', 'won');
    await expect(taco(page).locator('[data-taco]')).toHaveCount(1);
    await expect(taco(page).locator('mask [data-bite]')).toHaveCount(2);
    await expect(taco(page).locator('[data-steam]')).toHaveCount(3);
  });

  test('Play Again brings another word on a fresh board, and a won word gives one point the next time', async ({ page }) => {
    const topic = 'social-and-nightlife';
    const words = wordsOf(topic);
    await openHangman(page, topic);
    for (const word of words) {
      expect(await shownWord(page)).toBe('_'.repeat(word.length));
      await expect(bitesLeft(page)).toHaveText('7 bites left');
      await type(page, keysOf(word));
      await expect(hangmanResult(page).locator('strong')).toHaveText(word);
      await expect(hangmanResult(page).locator('dd').last()).toHaveText('+3 XP');
      await button(page, 'Play Again').click();
    }
    await type(page, keysOf(words[0]));
    await expect(hangmanResult(page).locator('dd').last()).toHaveText('+1 XP');
    expect((await savedProfile(page)).xp).toBe(words.length * 3 + 1);

    await button(page, 'Back to Games').click();
    await expect(screen(page).getByRole('heading', { level: 1 })).toBeFocused();
    await expect(screen(page).locator('[data-game="hangman"]')).toBeVisible();
  });

  test('the word just played doesn’t come back at once, also by way of the category list', async ({ page }) => {
    const [first, second] = wordsOf('getting-around');
    await openHangman(page, 'getting-around');
    await type(page, wrongKeysOf(first).slice(0, 7));
    await expect(hangmanResult(page)).toBeVisible();
    await button(page, 'Choose a category').click();
    await screen(page).locator('[data-category="getting-around"]').click();
    expect(await shownWord(page)).toBe('_'.repeat(second.length));
    await type(page, keysOf(second));
    await expect(hangmanResult(page).locator('strong')).toHaveText(second);
  });

  test('the word just played doesn’t come back at once, also after "Back to Games"', async ({ page }) => {
    const [first, second] = wordsOf('getting-around');
    await openHangman(page, 'getting-around');
    await type(page, wrongKeysOf(first).slice(0, 7));
    await expect(hangmanResult(page)).toBeVisible();
    await button(page, 'Back to Games').click();
    await screen(page).locator('[data-game="hangman"]').click();
    await screen(page).locator('[data-category="getting-around"]').click();
    expect(await shownWord(page)).toBe('_'.repeat(second.length));
    await type(page, keysOf(second));
    await expect(hangmanResult(page).locator('strong')).toHaveText(second);
  });

  test('after "Reset demo", a word won before counts as new again', async ({ page }) => {
    await saveDueWords(page, firstItems(1));
    const [word] = wordsOf('getting-around');
    await openHangman(page, 'getting-around');
    await type(page, keysOf(word));
    await expect(hangmanResult(page).locator('dd').last()).toHaveText('+3 XP');
    await openTab(page, 'Review');
    await button(page, 'Reset demo').click();
    await openTab(page, 'Games');
    await button(page, 'Back to Games').click();
    await screen(page).locator('[data-game="hangman"]').click();
    await screen(page).locator('[data-category="getting-around"]').click();
    expect(await shownWord(page)).toBe('_'.repeat(word.length));
    await type(page, keysOf(word));
    await expect(hangmanResult(page).locator('strong')).toHaveText(word);
    await expect(hangmanResult(page).locator('dd').last()).toHaveText('+3 XP');
  });

  test('both keyboards work on every device, in the middle of a round, and typing outside the game is no guess', async ({ page }) => {
    const [word] = wordsOf('getting-around');
    await openHangman(page, 'getting-around');
    const wrong = wrongKeysOf(word);
    const turns = [
      { device: 'ipad', typed: 'e', clicked: wrong[0] },
      { device: 'mac', typed: wrong[1], clicked: 's' },
      { device: 'iphone', typed: 't', clicked: 'a' },
    ] as const;
    for (const { device, typed, clicked } of turns) {
      await page.locator(`.device-switch [data-for="${device}"]`).click();
      await page.keyboard.press(typed);
      await expect(letterKey(page, typed), `${device}: typed outside`).toHaveAttribute('data-state', 'open');
      await letterKey(page, clicked).click();
      await page.keyboard.press(typed);
      await expect(page.locator('html')).toHaveAttribute('data-device', device);
      await expect(letterKey(page, typed), `${device}: a real key`).not.toHaveAttribute('data-state', 'open');
      await expect(letterKey(page, clicked), `${device}: a key on the screen`).not.toHaveAttribute('data-state', 'open');
    }
    expect(await shownWord(page)).toBe('esta____');
    await expect(bitesLeft(page)).toHaveText('5 bites left');
    await pickDevice(page, 'mac');
    await letterKey(page, 'c').click();
    await type(page, ['i', 'o', 'n']);
    await expect(heading(page)).toHaveText('Word Complete!');
  });

  for (const device of DEVICES) {
    test(`plays with the keyboard alone, and the focus is never lost: ${device}`, async ({ page }) => {
      await saveProfile(page, { device });
      await openGames(page);
      await page.keyboard.press('Tab');
      await expect(screen(page).locator('[data-game="hangman"]')).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(screen(page).getByRole('heading', { level: 1 })).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(screen(page).locator('[data-category="cdmx-slang"]')).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(round(page)).toBeVisible();
      await expectFocusInTab(page);

      const [word] = wordsOf('cdmx-slang');
      await letterKey(page, 'c').focus();
      await page.keyboard.press('Enter');
      await expect(letterKey(page, 'c')).toHaveAttribute('data-state', 'right');
      await page.keyboard.press('Enter');
      await expect(bitesLeft(page)).toHaveText('7 bites left');
      await page.waitForTimeout(SETTLE_MS);
      expect(await letterKey(page, 'c').evaluate((key) => key === document.activeElement)).toBe(true);
      await type(page, keysOf(word));
      await expect(heading(page)).toBeFocused();
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      await expect(button(page, 'Play Again')).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(round(page)).toHaveAttribute('data-hangman', 'playing');
      await expectFocusInTab(page);
    });
  }

  test('typing counts only in the game: not in another tab, not as a shortcut, not after the end', async ({ page }) => {
    const [word] = wordsOf('getting-around');
    await openHangman(page, 'getting-around');
    await page.keyboard.press('e');
    await openTab(page, 'Lessons');
    await type(page, wrongKeysOf(word).slice(0, 7));
    await openTab(page, 'Games');
    expect(await shownWord(page), 'the round waits').toBe('e_______');
    await expect(bitesLeft(page)).toHaveText('7 bites left');
    await round(page).focus();
    await page.keyboard.press('Control+k');
    await page.keyboard.press('Alt+k');
    await expect(letterKey(page, 'k')).toHaveAttribute('data-state', 'open');

    await type(page, [...keysOf(word), 'z']);
    await expect(round(page)).toHaveAttribute('data-hangman', 'won');
    await expect(bitesLeft(page)).toHaveText('7 bites left');
    await expect(hangmanResult(page)).toBeVisible();
    expect((await savedProfile(page)).xp).toBe(3);
  });

  for (const device of DEVICES) {
    test(`a click beside the game keeps the keyboard in the game: ${device}`, async ({ page }) => {
      await saveProfile(page, { device });
      await openHangman(page, 'getting-around');
      const spot = await round(page).evaluate((element) => {
        const panel = element.closest('.tab-panel')!;
        const { left, right, top, bottom } = panel.getBoundingClientRect();
        for (let y = Math.min(bottom, innerHeight) - 4; y > top; y -= 6) {
          for (let x = left + 4; x < right; x += 6) {
            const hit = document.elementFromPoint(x, y);
            if (hit && panel.contains(hit) && !element.contains(hit) && !hit.closest('button, h2')) return { x, y };
          }
        }
        return null;
      });
      expect(spot).not.toBeNull();
      await page.mouse.click(spot!.x, spot!.y);
      await page.keyboard.press('e');
      expect(await shownWord(page)).toBe('e_______');
    });
  }

  test('a double-click on Play Again is no guess in the new round', async ({ page }) => {
    await page.setViewportSize({ width: 1038, height: 720 });
    await openHangman(page, 'getting-around');
    await type(page, keysOf('estación'));
    await expect(hangmanResult(page)).toBeVisible();
    await button(page, 'Play Again').evaluate((element) => {
      element.style.position = 'fixed';
      element.style.inset = 'auto auto 190px calc(50% - 60px)';
    });
    await button(page, 'Play Again').dblclick();
    await expect(round(page)).toHaveAttribute('data-hangman', 'playing');
    await page.waitForTimeout(SETTLE_MS);
    await expect(screen(page).locator('[data-letter][data-state="open"]')).toHaveCount(27);
  });

  test('a screen reader hears the word and every guess', async ({ page }) => {
    await openHangman(page, 'cdmx-slang');
    const status = round(page).getByRole('status');
    await expect(round(page).getByRole('img')).toHaveAccessibleName('Word: blank, blank, blank, blank, blank');
    await page.keyboard.press('h');
    await expect(status).toHaveText('Right. Word: blank, H, blank, blank, blank');
    await page.keyboard.press('z');
    await expect(status).toHaveText('Wrong. 6 bites left.');
    await expect(letterKey(page, 'z')).toHaveAccessibleName('Z, not in the word');
    await expect(letterKey(page, 'h')).toHaveAccessibleName('H, in the word');
  });

  test('the time stands still in another tab and on a hidden page', async ({ page }) => {
    const AWAY_MS = 2200;
    await openHangman(page, 'getting-around');
    await openTab(page, 'Lessons');
    await page.waitForTimeout(AWAY_MS);
    await openTab(page, 'Games');
    await setPageHidden(page, true);
    await page.waitForTimeout(AWAY_MS);
    await setPageHidden(page, false);
    await round(page).focus();
    await type(page, keysOf('estación'));
    await expect(hangmanResult(page).locator('dd').nth(1)).toHaveText(/^0:0[01]$/);
  });

  test('with reduced motion nothing moves', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openHangman(page, 'getting-around');
    await page.keyboard.press('z');
    await expect(taco(page).locator('mask [data-bite]')).toHaveCount(1);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  });
});

test('the first card mentions typing only where a keyboard is likely', async ({ page }) => {
  await openHangman(page, 'cdmx-slang');
  const hint = round(page).locator('.taco-hint');
  await expect(hint).toHaveText(test.info().project.name === 'phone' ? 'Tap a letter' : 'Tap or type a letter', { useInnerText: true });
  await page.keyboard.press('z');
  await expect(hint).toHaveCount(0);
});

test.describe('Tongue Twisters', () => {
  test.beforeEach(onlyOnce);
  const outcome = (page: Page) => screen(page).locator('[data-spoken]');
  const start = (page: Page) => button(page, 'Start');
  const microphone = (page: Page) => button(page, 'Use my microphone');
  const pretend = (page: Page) => button(page, 'Pretend I said it');

  async function openSpeedRound(page: Page, mic?: Mic) {
    if (mic !== undefined) await stubMicrophone(page, mic);
    await openTwister(page, 'parangaricutirimicuaro');
    await rate(page);
    await expect(step(page)).toHaveAttribute('data-step', 'speed');
  }

  async function speak(page: Page, { isQuick = false } = {}) {
    await start(page).click();
    await microphone(page).click();
    if (isQuick) {
      await expect(step(page).locator('em')).not.toBeEmpty();
      await button(page, 'Stop').click();
    }
    await expect(outcome(page)).toBeVisible();
  }
  async function pretendRound(page: Page) {
    await start(page).click();
    await pretend(page).click();
    await expect(outcome(page)).toHaveText('Matched!');
  }
  test('the clock stands still while the demo is scrolled out of view, and then shows the full time', async ({ page }) => {
    await page.goto('/work/chido-guey/');
    const frame = page.locator('.demo-panel iframe:visible');
    await frame.scrollIntoViewIfNeeded();
    const demo = (await (await frame.elementHandle())!.contentFrame())! as unknown as Page;
    await openTab(demo, 'Games');
    await screen(demo).locator('[data-game="twisters"]').click();
    await screen(demo).locator('[data-twister="parangaricutirimicuaro"]').click();
    await rate(demo);
    await start(demo).click();
    const clock = demo.locator('.tt-clock');
    const changes = () => clock.evaluate(async (node) => {
      let count = 0;
      const observer = new MutationObserver((list) => { count += list.length; });
      observer.observe(node, { subtree: true, childList: true, characterData: true });
      await new Promise((done) => setTimeout(done, 700));
      observer.disconnect();
      return count;
    });
    expect(await changes()).toBeGreaterThan(2);
    await page.setViewportSize({ width: page.viewportSize()!.width, height: 400 });
    await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
    await expect(frame).not.toBeInViewport();
    await page.waitForTimeout(300);
    expect(await changes()).toBe(0);
    await clock.evaluate((node) => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect.poll(changes).toBeGreaterThan(2);
  });
  const newBest = (page: Page) => screen(page).getByText('New best!');
  const end = (page: Page) => screen(page).locator('[data-twister-end]');
  const row = (page: Page, id: string) => screen(page).locator(`[data-twister="${id}"]`);

  test('from the words to "Matched!" by pretending, and to the end', async ({ page }) => {
    await openTwister(page, 'tres-tristes');
    for (const word of ['tres', 'tristes', 'tigres', 'tragaban', 'trigo', 'trigal']) {
      await expect(step(page)).toHaveAttribute('data-step', 'word');
      await expect(heading(page)).toHaveText(word);
      await expect(heading(page)).toBeFocused();
      await expect(step(page)).toContainText(`Part of: ${TRES_TRISTES}`);
      await rate(page, word === 'trigal' ? 'Try again' : 'Nailed it');
    }
    await expect(step(page)).toHaveAttribute('data-step', 'phrase');
    await expect(heading(page)).toHaveText(TRES_TRISTES);
    await button(page, 'Play the Spanish').click();
    expect((await spokenTexts(page)).map(({ text }) => text)).toEqual([TRES_TRISTES]);
    await rate(page);

    await expect(heading(page)).toContainText('Speed challenge: practice round');
    await start(page).click();
    await expect(microphone(page)).toBeFocused();
    await page.waitForTimeout(1200);
    await pretend(page).click();
    await expect(outcome(page)).toHaveText('Matched!');
    expect(await seconds(page)).toBeGreaterThanOrEqual(1.2);
    await expect(step(page)).toContainText('A pretended time doesn’t count');
    await rate(page, 'Getting there');
    await expect(heading(page)).toContainText('final round');
    await pretendRound(page);
    await rate(page);

    await expect(heading(page)).toHaveText('Session complete');
    await expect(end(page)).toContainText('9 items practiced');
    await expect(end(page)).toContainText('+10 XP');
    await expect(end(page)).not.toContainText('best time');
    await expect(end(page).locator('[data-practice-more]')).toHaveText('Keep practicing: trigal');
    expect(await savedProfile(page)).toMatchObject({ xp: 10, bestTwisterMs: {}, finishedTwisters: ['tres-tristes'] });

    await button(page, 'More twisters').click();
    await expect(row(page, 'tres-tristes')).toContainText('Finished');
    await expect(row(page, 'tres-tristes')).not.toContainText('Best');
    await expect(row(page, 'pablito')).not.toContainText('Finished');
  });

  test('a spoken run sets the best time, and a faster one says "New best!"', async ({ page }) => {
    await openSpeedRound(page, { hears: 'parangaricutirimícuaro' });
    await speak(page);
    await expect(outcome(page)).toHaveText('Matched!');
    const first = await seconds(page);
    await expect(newBest(page), 'the first time beats nothing').toHaveCount(0);
    const saved = async () => (await savedProfile(page)).bestTwisterMs.parangaricutirimicuaro;
    const firstSaved = await saved();
    expect(firstSaved).toBeGreaterThan(1000);
    await rate(page);
    await expect(step(page)).toContainText('Best: 0:01');
    await speak(page, { isQuick: true });
    await expect(newBest(page)).toBeVisible();
    expect(await seconds(page)).toBeLessThan(first);
    expect(await saved()).toBeLessThan(firstSaved);
    await rate(page);
    await expect(end(page)).toContainText('Your best time: 0:00');
    await button(page, 'More twisters').click();
    await expect(row(page, 'parangaricutirimicuaro')).toContainText('Best: 0:00');
  });

  test('a pretended tap sets no record, so a spoken run can still beat the best time', async ({ page }) => {
    await saveProfile(page, { bestTwisterMs: { parangaricutirimicuaro: 9000 } });
    await openSpeedRound(page, { hears: 'parangaricutirimícuaro' });
    await pretendRound(page);
    await expect(newBest(page)).toHaveCount(0);
    expect((await savedProfile(page)).bestTwisterMs).toEqual({ parangaricutirimicuaro: 9000 });
    await rate(page);
    await expect(step(page)).toContainText('Best: 0:09.0');
    await speak(page);
    await expect(newBest(page)).toBeVisible();
  });

  test('a slower run is no new best', async ({ page }) => {
    await saveProfile(page, { bestTwisterMs: { parangaricutirimicuaro: 200 } });
    await openSpeedRound(page, { hears: 'parangaricutirimícuaro' });
    await speak(page);
    await expect(outcome(page)).toHaveText('Matched!');
    await expect(newBest(page)).toHaveCount(0);
    await expect(step(page)).toContainText('Best: 0:00.2');
    expect((await savedProfile(page)).bestTwisterMs).toEqual({ parangaricutirimicuaro: 200 });
  });

  test('the first finish gives ten points, also after a practice round that was left early', async ({ page }) => {
    await openSpeedRound(page, { hears: 'parangaricutirimícuaro' });
    await speak(page);
    await expect(outcome(page)).toHaveText('Matched!');
    await button(page, 'Choose a tongue twister').click();
    await expect(row(page, 'parangaricutirimicuaro')).toContainText('Best');
    await expect(row(page, 'parangaricutirimicuaro').locator('.icon'), 'not finished yet').toHaveCount(0);
    for (const [points, total] of [[10, 10], [2, 12]]) {
      await row(page, 'parangaricutirimicuaro').click();
      await rate(page);
      for (const _ of ['practice', 'final']) {
        await pretendRound(page);
        await rate(page);
      }
      await expect(end(page)).toContainText(`+${points} XP`);
      expect((await savedProfile(page)).xp).toBe(total);
      await button(page, 'More twisters').click();
      await expect(row(page, 'parangaricutirimicuaro').locator('.icon')).toHaveCount(1);
    }
  });

  test('skipped speed rounds: ten points once, then two', async ({ page }) => {
    await stubMicrophone(page, { hears: 'otra cosa' });
    await openTwister(page, 'parangaricutirimicuaro');
    for (const points of [10, 2]) {
      await rate(page);
      for (const _ of ['practice', 'final']) {
        await speak(page, { isQuick: true });
        await button(page, 'Skip').click();
      }
      await expect(end(page)).toContainText(`+${points} XP`);
      await button(page, 'More twisters').click();
      await row(page, 'parangaricutirimicuaro').click();
    }
    expect(await savedProfile(page)).toMatchObject({ xp: 12, bestTwisterMs: {} });
  });

  test('with the microphone: the clock starts when it turns on, and the right words match', async ({ page }) => {
    await openSpeedRound(page, { hears: 'parangaricutirimícuaro' });
    await start(page).click();
    await page.waitForTimeout(2000);
    await microphone(page).click();
    await expect(outcome(page)).toHaveText('Matched!');
    expect(await seconds(page), 'the wait before the microphone is not in the time').toBeLessThan(1.9);
    expect(await micLog(page)).toEqual({ asked: 1, on: 0 });
  });

  test('other words don’t match: both texts show, Retry starts over, and Skip goes on', async ({ page }) => {
    await openSpeedRound(page, { hears: 'para el micuaro' });
    await start(page).click();
    await microphone(page).click();
    await expect(outcome(page)).toContainText('Didn’t match — try again');
    await expect(outcome(page)).toContainText('Heard: “para el micuaro”');
    await expect(outcome(page)).toContainText('Expected: “Parangaricutirimícuaro”');
    await expect(screen(page).locator('[data-rating]')).toHaveCount(0);
    expect((await savedProfile(page)).bestTwisterMs ?? {}).toEqual({});
    await button(page, 'Retry').click();
    await expect(start(page)).toBeFocused();
    expect(await seconds(page)).toBe(0);
    await start(page).click();
    await microphone(page).click();
    await button(page, 'Skip').click();
    await expect(heading(page)).toContainText('final round');
  });

  for (const mic of ['blocked', 'offline', 'unanswered', 'missing'] as const) {
    test(`a microphone that is ${mic} leaves a way on`, async ({ page }) => {
      await openSpeedRound(page, mic);
      await start(page).click();
      if (mic !== 'missing') await microphone(page).click();
      if (mic === 'blocked') await expect(step(page)).toContainText('The microphone is blocked for this page.');
      await pretend(page).click();
      await expect(outcome(page)).toHaveText('Matched!');
      expect((await micLog(page)).on).toBe(0);
    });
  }

  test('a switch of device keeps the one microphone, the clock, and the one result', async ({ page }) => {
    await openSpeedRound(page, { hears: 'parangaricutirimícuaro' });
    await start(page).click();
    await microphone(page).click();
    for (const device of ['ipad', 'mac', 'iphone'] as const) await page.locator(`.device-switch [data-for="${device}"]`).click();
    await expect(outcome(page)).toHaveText('Matched!');
    expect(await micLog(page)).toEqual({ asked: 1, on: 0 });
    expect(await seconds(page)).toBeGreaterThan(1);
  });

  test('another tab turns the microphone off and stops the clock, and the card waits', async ({ page }) => {
    await openSpeedRound(page, 'silent');
    await start(page).click();
    await microphone(page).click();
    await expect.poll(async () => (await micLog(page)).on).toBe(1);
    await openTab(page, 'Lessons');
    await expect.poll(async () => (await micLog(page)).on).toBe(0);
    await openTab(page, 'Games');
    await expect(step(page)).toHaveAttribute('data-phase', 'ready');
    expect(await seconds(page)).toBe(0);
    await expect(start(page)).toBeVisible();
  });

  test('a hidden page stops the clock, too', async ({ page }) => {
    await openSpeedRound(page);
    await start(page).click();
    await setPageHidden(page, true);
    await setPageHidden(page, false);
    await expect(step(page)).toHaveAttribute('data-phase', 'ready');
    expect(await seconds(page)).toBe(0);
  });

  test('two quick taps on a rating count once', async ({ page }) => {
    await openTwister(page, 'poco-coco');
    await screen(page).evaluate((tab) => {
      for (const id of ['nailed', 'nailed', 'try-again']) tab.querySelector<HTMLElement>(`[data-rating="${id}"]`)!.click();
    });
    await expect(heading(page)).toHaveText('coco');
    await page.waitForTimeout(1000);
    await expect(heading(page)).toHaveText('coco');
  });

  test('blocked storage: the games work, and the list says that times don’t last', async ({ page }) => {
    await blockStorage(page);
    await openSpeedRound(page, { hears: 'parangaricutirimícuaro' });
    await speak(page);
    await expect(outcome(page)).toHaveText('Matched!');
    await button(page, 'Choose a tongue twister').click();
    await expect(row(page, 'parangaricutirimicuaro')).toContainText('Best: 0:0');
    await expect(screen(page).locator('[data-storage-notice]')).toContainText('won’t let me save your best times');
  });
});

async function visitScreens(page: Page, check: (name: string) => Promise<void>) {
  await openGames(page);
  await check('games');
  await screen(page).locator('[data-game="hangman"]').click();
  await check('categories');
  await screen(page).locator('[data-category="cdmx-slang"]').click();
  await expect(round(page)).toBeVisible();
  await check('round');
  await type(page, keysOf(wordsOf('cdmx-slang')[0]));
  await expect(hangmanResult(page)).toBeVisible();
  await check('hangman result');
  await button(page, 'Back to Games').click();
  await screen(page).locator('[data-game="twisters"]').click();
  await check('twisters');
  await screen(page).locator('[data-twister="pancha-plancha"]').click();
  await check('word card');
  for (const _ of ['Pancha', 'plancha', 'planchas']) await rate(page);
  await check('phrase card');
  await rate(page);
  await check('speed round, ready');
  await button(page, 'Start').click();
  await check('speed round, running');
  await button(page, 'Use my microphone').click();
  await expect(screen(page).locator('[data-spoken="fail"]')).toBeVisible();
  await check('speed round, missed');
  await button(page, 'Retry').click();
  await button(page, 'Start').click();
  await button(page, 'Pretend I said it').click();
  await check('speed round, matched');
}

test.describe('every screen fits', () => {
  const heard = 'Pancha plancha con cinco planchas con cuántas planchas Pancha plancha';
  const PANEL_WIDTH = 1038;
  const IN_VIEW: Record<string, string> = {
    round: '.hm-figure, .hm-word, .hm-keys button',
    'hangman result': '.game-end > *',
    'word card': '.tt-card > *',
    'speed round, ready': '.tt-card > *',
    'speed round, matched': '.tt-card > *',
  };

  for (const device of DEVICES) {
    for (const height of [480, 600, 720, 900]) {
      test(`${device}, in a panel ${height}px tall`, async ({ page }) => {
        onlyOnce();
        await page.setViewportSize({ width: PANEL_WIDTH, height });
        await saveProfile(page, { device });
        await stubMicrophone(page, { hears: heard });
        await visitScreens(page, async (name) => {
          expect(await overflow(page), name).toBeLessThanOrEqual(0);
          expect(await cramped(page, 28), name).toEqual([]);
          if ((height >= 600 || name === 'round') && IN_VIEW[name]) expect(await covered(page, IN_VIEW[name]), name).toEqual([]);
        });
      });
    }
  }

  for (const width of [278, 320, 348, 390, 430]) {
    test(`a phone, ${width}px wide`, async ({ page }) => {
      test.skip(test.info().project.name !== 'phone', 'these are phone widths');
      await page.setViewportSize({ width, height: 600 });
      await stubMicrophone(page, { hears: heard });
      await visitScreens(page, async (name) => {
        expect(await overflow(page), name).toBeLessThanOrEqual(0);
        expect(await cramped(page, 44), name).toEqual([]);
        if (IN_VIEW[name]) expect(await covered(page, IN_VIEW[name]), name).toEqual([]);
      });
    });
  }

  test('the longest word fits its board', async ({ page }) => {
    const longest = Math.max(...['cdmx-slang', 'survival-basics', 'food-and-drink', 'getting-around', 'social-and-nightlife'].flatMap(wordsOf).map((word) => word.length));
    test.skip(test.info().project.name !== 'phone', 'the narrowest screen is a phone');
    await page.setViewportSize({ width: 278, height: 600 });
    await openHangman(page, 'cdmx-slang');
    await round(page).locator('.hm-letters').evaluate((row, count) => {
      while (row.children.length < count) row.append(row.children[0].cloneNode());
      for (const cell of row.children) cell.innerHTML = '<b>m</b>';
    }, longest);
    const cells = await round(page).locator('.hm-letters span').evaluateAll((spans) => spans.map((span) => [span.scrollWidth, span.clientWidth]));
    expect(cells).toHaveLength(longest);
    for (const [content, room] of cells) expect(content).toBeLessThanOrEqual(room + 1);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
});
