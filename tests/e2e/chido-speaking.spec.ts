import type { Page } from '@playwright/test';
import {
  PAULINA,
  expect,
  micLog,
  openTab,
  overflow,
  saveProfile,
  screen,
  stubSpeech,
  test,
  type Device,
} from './helpers/chido';
import { openSpeaking, speakLog } from './helpers/chido-speak';

const SILENCE_MS = 3000;
const SETTLE_MS = 300;
const NARROWEST_PHONE = 278;

const microphone = (page: Page) => page.getByRole('button', { name: 'Use my microphone' });
const pretend = (page: Page) => page.getByRole('button', { name: 'Pretend I said it' });
const stop = (page: Page) => page.getByRole('button', { name: 'Stop' });
const note = (page: Page) => page.locator('.speak-note');
const results = async (page: Page) => (await speakLog(page)).results;
const isListening = (page: Page) => expect.poll(async () => (await micLog(page)).on).toBe(1);

test.beforeEach(async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'one width is enough: this checks behavior');
  await stubSpeech(page, PAULINA);
});

test.describe('the two choices', () => {
  test('nothing asks for the microphone before its button, and the note is true with or without permission', async ({ page }) => {
    await openSpeaking(page, { hears: 'qué onda' });
    await expect(microphone(page)).toBeVisible();
    await expect(pretend(page)).toBeVisible();
    await expect(note(page)).toHaveText(
      'Your browser may ask for permission first. It may send the audio to a speech service. In Chrome, that’s Google.',
    );
    await page.waitForTimeout(SETTLE_MS);
    expect(await micLog(page)).toEqual({ asked: 0, on: 0 });
  });

  test('the right words pass, whatever else was said, and the microphone turns off', async ({ page }) => {
    await openSpeaking(page, { hears: 'que onda güey' });
    await microphone(page).click();
    await expect(note(page)).toContainText('Listening…');
    await expect(note(page).locator('em')).toHaveText('que onda güey');
    await expect(pretend(page), 'the way out stays in view').toBeVisible();
    await expect.poll(() => results(page)).toEqual([{ didPass: true, heard: 'que onda güey', wasPretend: false }]);
    expect(await micLog(page)).toEqual({ asked: 1, on: 0 });
  });

  test('other words don’t pass', async ({ page }) => {
    await openSpeaking(page, { hears: 'padre' });
    await microphone(page).click();
    await expect.poll(() => results(page)).toEqual([{ didPass: false, heard: 'padre', wasPretend: false }]);
  });

  test('silence ends the try', async ({ page }) => {
    await openSpeaking(page, 'silent');
    await microphone(page).click();
    await expect
      .poll(() => results(page), { timeout: 2 * SILENCE_MS })
      .toEqual([{ didPass: false, heard: null, wasPretend: false }]);
    expect((await micLog(page)).on).toBe(0);
  });

  for (const [mic, reason] of [
    ['blocked', 'The microphone is blocked for this page.'],
    ['offline', 'Your browser couldn’t listen just now.'],
  ] as const) {
    test(`a microphone that is ${mic} is no try, and both ways stay open`, async ({ page }) => {
      await openSpeaking(page, mic);
      await microphone(page).click();
      await expect(note(page)).toContainText(reason);
      await expect(microphone(page)).toBeEnabled();
      expect(await results(page)).toEqual([]);
      await pretend(page).click();
      await expect.poll(() => results(page)).toEqual([{ didPass: true, heard: null, wasPretend: true }]);
    });
  }

  test('a permission question that nobody answers blocks nothing', async ({ page }) => {
    await openSpeaking(page, 'unanswered');
    await microphone(page).click();
    await expect(note(page)).toContainText('Waiting for your browser.');
    await pretend(page).click();
    await page.waitForTimeout(SETTLE_MS);
    expect(await results(page)).toEqual([{ didPass: true, heard: null, wasPretend: true }]);
    await expect(microphone(page)).toBeEnabled();
  });

  test('a browser that can’t listen offers only the second choice, and says why', async ({ page }) => {
    await openSpeaking(page, 'missing');
    await expect(pretend(page)).toBeVisible();
    await expect(microphone(page)).toHaveCount(0);
    await expect(note(page)).toContainText('This browser can’t turn speech into text');
  });

  test('a switch of device keeps the one microphone and gives one result', async ({ page }) => {
    await openSpeaking(page, { hears: 'qué onda' });
    await microphone(page).click();
    for (const device of ['ipad', 'mac', 'iphone']) await page.locator(`.device-switch [data-for="${device}"]`).click();
    await expect.poll(() => results(page)).toEqual([{ didPass: true, heard: 'qué onda', wasPretend: false }]);
    expect(await micLog(page)).toEqual({ asked: 1, on: 0 });
  });

  test('Stop counts the words so far, and moves neither the focus nor the second button', async ({ page }) => {
    await openSpeaking(page, { hears: 'qué onda' });
    const top = async () => (await pretend(page).boundingBox())!.y;
    const before = await top();
    await microphone(page).focus();
    await page.keyboard.press('Enter');
    await expect(stop(page)).toBeFocused();
    expect(await top()).toBe(before);
    await expect(note(page).locator('em')).toHaveText('qué onda');
    expect(await top()).toBe(before);
    await page.keyboard.press('Enter');
    expect(await results(page)).toHaveLength(1);
    await expect(microphone(page)).toBeFocused();
  });

  test('Stop before the first word is no try', async ({ page }) => {
    await openSpeaking(page, 'silent');
    await microphone(page).click();
    await isListening(page);
    await stop(page).click();
    expect((await micLog(page)).on).toBe(0);
    await page.waitForTimeout(SETTLE_MS);
    expect(await results(page)).toEqual([]);
  });

  test('another tab of the app turns the microphone off, with no result', async ({ page }) => {
    await openSpeaking(page, 'silent');
    await microphone(page).click();
    await isListening(page);
    await openTab(page, 'Lessons');
    await expect.poll(async () => (await micLog(page)).on).toBe(0);
    await openTab(page, 'Games');
    await expect(microphone(page)).toBeEnabled();
    await page.waitForTimeout(SILENCE_MS + SETTLE_MS);
    expect(await results(page)).toEqual([]);
  });

  test('a hidden page turns the microphone off', async ({ page }) => {
    await openSpeaking(page, 'silent');
    await microphone(page).click();
    await isListening(page);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect((await micLog(page)).on).toBe(0);
    await page.waitForTimeout(SETTLE_MS);
    expect(await results(page)).toEqual([]);
  });
});

test.describe('the outcome of a try', () => {
  const outcome = (page: Page) => page.locator('[data-spoken]');
  const button = (page: Page, name: string) => outcome(page).getByRole('button', { name });

  test('a pass says so, and takes the focus from the button that is gone', async ({ page }) => {
    await openSpeaking(page, { hears: 'qué onda' }, { showsOutcome: true });
    await microphone(page).click();
    await expect(outcome(page)).toHaveAttribute('data-spoken', 'pass');
    await expect(outcome(page)).toHaveText('Got It!');
    await expect(outcome(page).locator('p')).toBeFocused();
    await expect(outcome(page).getByRole('button')).toHaveCount(0);
  });

  test('other words: it shows both texts, and Retry leads to a second try', async ({ page }) => {
    await openSpeaking(page, { hears: 'padre' }, { showsOutcome: true });
    await microphone(page).click();
    await expect(outcome(page)).toHaveAttribute('data-spoken', 'fail');
    await expect(outcome(page).locator('p')).toHaveText('Heard: “padre” Expected: “qué onda”');
    await expect(outcome(page).locator('p')).toBeFocused();
    await expect(outcome(page).locator('[lang="es-MX"]')).toHaveText(['padre', 'qué onda']);
    await button(page, 'Retry').click();
    await expect(outcome(page)).toHaveCount(0);
    await expect(microphone(page), 'Retry is gone, so the first choice takes the focus').toBeFocused();
    await pretend(page).click();
    await expect(outcome(page)).toHaveText('Got It!');
    expect((await results(page)).map(({ didPass }) => didPass)).toEqual([false, true]);
  });

  test('silence: it says that it heard nothing, and Skip goes on', async ({ page }) => {
    await openSpeaking(page, 'silent', { showsOutcome: true });
    await microphone(page).click();
    await expect(outcome(page).locator('p')).toHaveText('No speech detected', { timeout: 2 * SILENCE_MS });
    await button(page, 'Skip').click();
    expect((await speakLog(page)).skips).toBe(1);
  });

  test('a game can use its own words, and leave Skip out', async ({ page }) => {
    const plan = { showsOutcome: true, passLabel: 'Matched!', failLabel: 'Didn’t match — try again', canSkip: false };
    await openSpeaking(page, { hears: 'padre' }, plan);
    await microphone(page).click();
    await expect(outcome(page).locator('p')).toHaveText('Didn’t match — try again Heard: “padre” Expected: “qué onda”');
    await expect(button(page, 'Skip')).toHaveCount(0);
    await button(page, 'Retry').click();
    await pretend(page).click();
    await expect(outcome(page)).toHaveText('Matched!');
  });
});

for (const [name, width, height, device] of [
  ['a phone', NARROWEST_PHONE, 600, 'iphone'],
  ['iPhone', 1038, 480, 'iphone'],
  ['iPad', 1038, 600, 'ipad'],
  ['Mac', 1038, 600, 'mac'],
] as [string, number, number, Device][]) {
  test(`a long phrase fits, before and after a try: ${name}`, async ({ page }) => {
    const target = 'Tres tristes tigres tragaban trigo en un trigal';
    const minTap = width < 640 ? 44 : 28;
    await page.setViewportSize({ width, height });
    await saveProfile(page, { device });
    await openSpeaking(page, { hears: target.replace('trigal', 'costal') }, { target, showsOutcome: true });
    const expectRoom = async () => {
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      for (const control of await screen(page).locator('#speak-harness button').all()) {
        expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(minTap);
      }
    };
    await expect(pretend(page)).toBeVisible();
    await expectRoom();
    await microphone(page).click();
    await expect(page.locator('[data-spoken="fail"]')).toBeVisible();
    await expectRoom();
  });
}
