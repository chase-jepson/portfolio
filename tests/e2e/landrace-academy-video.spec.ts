import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { parseCues } from '../../scripts/landrace/make-academy-media.mjs';
import { timeText } from '../../src/demos/landrace/academy/player/controls';
import { SAME_PRESS_MS } from '../../src/demos/landrace/academy/same-press';
import {
  ANALYTICS, DEMO, FRAMES, MORE_FRAMES, RETAIL, back, card, expectSound, failOnProblems, next, openDemo, openLesson, panel, start, stepRow, steps,
} from './landrace-academy-tools';
import { box, h1, only, openHost, waitReady, type Scope } from './landrace-tools';
import { delayScripts, layoutShift } from './layout-shift';

test.use({ launchOptions: { args: ['--mute-audio'] } });

const FILE = `${DEMO}${ANALYTICS.lesson.video.file}`;
const FIRST_CUE = parseCues(readFileSync(`public${FILE}.vtt`, 'utf8'))[0].text;
const LANDSCAPE = [...FRAMES, ...MORE_FRAMES].filter(([width, height]) => width >= 560 && width > height);

const player = (scope: Scope) => scope.getByRole('region', { name: 'Video player' }).filter({ visible: true });
const button = (scope: Scope, name: string | RegExp) => player(scope).getByRole('button', { name, exact: true });
const bigPlay = (scope: Scope) => button(scope, 'Play video');
const pause = (scope: Scope) => button(scope, 'Pause');
const play = (scope: Scope) => button(scope, 'Play');
const seekBar = (scope: Scope) => player(scope).getByRole('slider', { name: 'Seek' });
const video = (scope: Scope) => player(scope).locator('video');
const timeLeft = (scope: Scope) => player(scope).getByText(/^Time remaining: \d+:\d\d$/);

type State = { paused: boolean; ended: boolean; muted: boolean; time: number; speed: number; captions: string[]; cue: string };
const state = (scope: Scope) =>
  video(scope).evaluate((el: HTMLVideoElement): State => ({
    paused: el.paused,
    ended: el.ended,
    muted: el.muted,
    time: el.currentTime,
    speed: el.playbackRate,
    captions: [...el.textTracks].map(({ mode }) => mode),
    cue: [...el.textTracks].flatMap((t) => [...(t.activeCues ?? [])]).map((cue) => (cue as VTTCue).text).join(' '),
  }));
const expectState = (scope: Scope, wanted: Partial<State>) => expect.poll(() => state(scope)).toMatchObject(wanted);
async function expectPlaying(scope: Scope): Promise<void> {
  const { time } = await state(scope);
  await expect.poll(async () => (await state(scope)).time).toBeGreaterThan(time);
  expect((await state(scope)).paused).toBe(false);
}
const jumpTo = (scope: Scope, time: number) => video(scope).evaluate((el: HTMLVideoElement, to) => void (el.currentTime = to), time);
const jumpToEnd = (scope: Scope) => video(scope).evaluate((el: HTMLVideoElement) => void (el.currentTime = el.duration - 0.5));

function recordFiles(page: Page): string[] {
  const files: string[] = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith(FILE)) files.push(pathname.slice(FILE.length));
  });
  return files;
}

test.describe('the player', () => {
  failOnProblems();

  test('Next is in view beside the video from the start, at every size', async ({ page }) => {
    only('laptop');
    for (const size of [...FRAMES, ...MORE_FRAMES]) {
      await openDemo(page, size);
      await openLesson(page);
      await expect(panel(page, 'Video')).toBeVisible();
      await expect.soft(next(page), size.join('x')).toBeInViewport({ ratio: 1 });
      await expect.soft(steps(page).first(), size.join('x')).toBeInViewport({ ratio: 1 });
      await expect.soft(bigPlay(page), size.join('x')).toBeInViewport({ ratio: 1 });
    }
  });

  test('the whole player, the steps, and Next are in view in every wide frame', async ({ page }) => {
    only('laptop');
    expect(LANDSCAPE.length).toBeGreaterThanOrEqual(7);
    for (const size of [...LANDSCAPE, [686, 760], [700, 704], [640, 660], [348, 675]] as const) {
      const label = size.join('x');
      await openDemo(page, size);
      await openLesson(page);
      for (const part of [player(page), stepRow(page), next(page)]) await expect.soft(part, label).toBeInViewport({ ratio: 1 });
      const [frame, button] = [await box(player(page)), await box(next(page))];
      expect.soft(button.top >= frame.bottom || button.left >= frame.right, `Next is beside or below, ${label}`).toBe(true);
    }
  });

  test('nothing is cut, too small, or out of line at any size, before and during play', async ({ page }) => {
    only('laptop');
    for (const size of [...FRAMES, ...MORE_FRAMES]) {
      const label = size.join('x');
      await openDemo(page, size);
      await openLesson(page);
      const { width, height } = await box(video(page));
      expect.soft(Math.abs(width / height - 16 / 9), `16:9, ${label}`).toBeLessThan(0.02);
      await expect.soft(page.getByText('AI voice', { exact: true }).filter({ visible: true }), label).toHaveCount(1);
      await play(page).press('Enter');
      await expect(pause(page)).toBeFocused();
      await expect.soft(pause(page), `the focus is in view, ${label}`).toBeInViewport({ ratio: 1 });
      await page.evaluate(() => window.scrollTo(0, 0));
      await expectSound(page, `playing, ${label}`);
      const lines = new Set(await player(page).locator('[data-controls] button').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top)));
      expect.soft(lines.size, `buttons on one line, ${label}`).toBe(1);
      await expect.soft(timeLeft(page), label).toBeVisible();
    }
  });

  test('no video and no captions load before Play', async ({ page }) => {
    only('laptop', 'phone');
    const files = recordFiles(page);
    await openDemo(page);
    expect(files).toEqual([]);
    await openLesson(page);
    await expect.poll(() => files).toEqual(['.webp']);
    for (const index of [1, 2, 3, 0]) await steps(page).nth(index).click();
    await seekBar(page).press('ArrowRight');
    await page.waitForLoadState('networkidle');
    expect(files).toEqual(['.webp']);
    await bigPlay(page).press('Enter');
    await expectPlaying(page);
    expect([...new Set(files)].sort()).toEqual(['.mp4', '.vtt', '.webp']);
    expect((await state(page)).time, 'it starts where the seek bar was set').toBeGreaterThanOrEqual(5);
  });

  test('nothing shifts while the poster and the video load', async ({ page }) => {
    only('laptop');
    await delayScripts(page);
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(`**${FILE}.webp`, async (route) => {
      await held;
      await route.continue();
    });
    await openDemo(page);
    await openLesson(page);
    const before = await box(video(page));
    release();
    await page.waitForLoadState('networkidle');
    expect(await layoutShift(page)).toBe(0);
    const parts = () => Promise.all([video(page), seekBar(page), timeLeft(page), button(page, 'Mute'), next(page)].map(box));
    const idle = await parts();
    await bigPlay(page).press('Enter');
    await expectPlaying(page);
    expect(await box(video(page))).toEqual(before);
    expect(await parts()).toEqual(idle);
  });

  test('Play starts the video and moves the focus to the pause button', async ({ page }) => {
    only('laptop', 'phone');
    await openDemo(page);
    await openLesson(page);
    await expect(play(page)).toBeVisible();
    await bigPlay(page).click();
    await expect(pause(page)).toBeFocused();
    await expect(bigPlay(page)).toHaveCount(0);
    await expectPlaying(page);
    expect((await state(page)).muted).toBe(false);
    await pause(page).press('Enter');
    await expectState(page, { paused: true });
    await expect(play(page)).toBeFocused();
    await expect(bigPlay(page)).toBeVisible();
    await video(page).click({ position: { x: 20, y: 20 } });
    await expectPlaying(page);
  });

  test('a double click on Play is one press, and so is a held Enter key', async ({ page }) => {
    only('laptop');
    await openDemo(page);
    await openLesson(page);
    await bigPlay(page).dblclick();
    await expectPlaying(page);
    await expect(pause(page)).toBeVisible();
    await pause(page).press('Enter');
    await expect(bigPlay(page)).toBeVisible();
    await bigPlay(page).focus();
    for (let i = 0; i < 6; i += 1) await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
    await expect(pause(page)).toBeFocused();
    await expectPlaying(page);
  });

  test('the captions are on, and the CC button turns them off and on', async ({ page }) => {
    only('laptop');
    await openDemo(page);
    await openLesson(page);
    const cc = button(page, 'CC captions');
    await expect(cc).toHaveAttribute('aria-pressed', 'true');
    await bigPlay(page).click();
    await expectState(page, { captions: ['showing'], cue: FIRST_CUE });
    await cc.click();
    await expect(cc).toHaveAttribute('aria-pressed', 'false');
    await expectState(page, { captions: ['hidden'] });
    await cc.press('Enter');
    await expectState(page, { captions: ['showing'] });
  });

  test('captions that were turned off before Play stay off', async ({ page }) => {
    only('laptop');
    await openDemo(page);
    await openLesson(page);
    await button(page, 'CC captions').click();
    await bigPlay(page).click();
    await expectPlaying(page);
    await expectState(page, { captions: ['hidden'] });
  });

  test('the seek bar moves the video by mouse and by key, ahead too, and the time left follows', async ({ page }) => {
    only('laptop');
    await openDemo(page);
    await openLesson(page);
    await expect(timeLeft(page)).toHaveText(`Time remaining: ${timeText(ANALYTICS.lesson.video.seconds)}`);
    await bigPlay(page).click();
    await expectPlaying(page);
    await pause(page).press('Enter');
    const length = await video(page).evaluate((el: HTMLVideoElement) => el.duration);
    const { width, height } = await box(seekBar(page));
    await seekBar(page).click({ position: { x: width / 2, y: height / 2 } });
    await expect.poll(async () => Math.abs((await state(page)).time - length / 2)).toBeLessThan(2);
    await expect(timeLeft(page)).toHaveText(`Time remaining: ${timeText(Math.ceil(length - (await state(page)).time))}`);
    await jumpTo(page, 60);
    await seekBar(page).press('ArrowRight');
    await expectState(page, { time: 65 });
    await expect(seekBar(page)).toHaveAttribute('aria-valuetext', `1:05 of ${timeText(length)}`);
    await seekBar(page).press('ArrowLeft');
    await seekBar(page).press('ArrowLeft');
    await expectState(page, { time: 55, paused: true });
    await expect(timeLeft(page)).toHaveText(`Time remaining: ${timeText(Math.ceil(length - 55))}`);
    await seekBar(page).press('Home');
    await expectState(page, { time: 0 });
  });

  test('the speed button goes 1x, 1.25x, 1.5x, 2x, and back', async ({ page }) => {
    only('laptop');
    await openDemo(page);
    await openLesson(page);
    const speed = button(page, /^Playback speed: /);
    await speed.press('Enter');
    await bigPlay(page).click();
    await expectPlaying(page);
    for (const value of [1.25, 1.5, 2, 1]) {
      await expect(speed).toHaveText(`Playback speed: ${value}x`);
      await expectState(page, { speed: value });
      await speed.press('Enter');
    }
  });

  test('the sound goes off and on', async ({ page }) => {
    only('laptop');
    await openDemo(page);
    await openLesson(page);
    await bigPlay(page).click();
    await button(page, 'Mute').click();
    await expectState(page, { muted: true });
    await button(page, 'Unmute').press('Enter');
    await expectState(page, { muted: false });
    await expect(button(page, 'Mute')).toBeVisible();
  });

  test('the player fills the screen inside the project page, and comes back', async ({ page }) => {
    only('desktop');
    await page.setViewportSize({ width: 1440, height: 760 });
    const frame = await openHost(page);
    await card(frame, ANALYTICS).press('Enter');
    await start(frame).press('Enter');
    const isFull = () => player(frame).evaluate((el) => document.fullscreenElement === el);
    await button(frame, 'Full screen').click();
    await expect.poll(isFull).toBe(true);
    const { width, height } = await player(frame).evaluate((el) => ({ width: el.clientWidth / innerWidth, height: el.clientHeight / innerHeight }));
    expect([width, height]).toEqual([1, 1]);
    await expect(play(frame)).toBeInViewport({ ratio: 1 });
    expect((await box(video(frame))).bottom).toBeLessThanOrEqual((await box(play(frame))).top);
    await button(frame, 'Exit full screen').press('Enter');
    await expect.poll(isFull).toBe(false);
    await expect(button(frame, 'Full screen')).toBeVisible();
  });

  test('Space, M, C, and F work while the focus is in the player, and only then', async ({ page }) => {
    only('laptop');
    await openDemo(page);
    await openLesson(page);
    const untouched = { paused: true, muted: false, time: 0 };
    for (const outside of [steps(page).first(), next(page)]) {
      await outside.focus();
      for (const key of ['m', 'c', 'f']) await page.keyboard.press(key);
      await expect(button(page, 'CC captions')).toHaveAttribute('aria-pressed', 'true');
      expect(await state(page)).toMatchObject(untouched);
      expect(await page.evaluate(() => document.fullscreenElement)).toBeNull();
    }
    await play(page).focus();
    await page.keyboard.press('Space');
    await expect(pause(page)).toBeFocused();
    await expectPlaying(page);
    await seekBar(page).focus();
    await page.keyboard.press('Space');
    await expectState(page, { paused: true });
    await page.keyboard.press('m');
    await expectState(page, { muted: true });
    await page.keyboard.press('c');
    await expect(button(page, 'CC captions')).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('ControlOrMeta+c');
    await expect(button(page, 'CC captions')).toHaveAttribute('aria-pressed', 'false');
    await page.keyboard.press('f');
    await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(true);
    await page.keyboard.press('f');
    await expect.poll(() => page.evaluate(() => document.fullscreenElement)).toBeNull();
    await button(page, 'Unmute').focus();
    await page.keyboard.press('Space');
    await expectState(page, { muted: false, paused: true });
    expect(await page.evaluate(() => scrollY), 'the space bar does not scroll the page').toBe(0);
  });

  test('a held space bar starts or stops the video once, and does not scroll the page', async ({ page }) => {
    only('laptop');
    await openDemo(page, [278, 480]);
    await openLesson(page);
    await page.addStyleTag({ content: 'body { padding-bottom: 2000px; }' });
    const hold = async () => {
      const before = await page.evaluate(() => scrollY);
      for (let i = 0; i < 8; i += 1) await page.keyboard.down('Space');
      await page.keyboard.up('Space');
      await page.waitForTimeout(300);
      expect.soft(await page.evaluate(() => scrollY)).toBe(before);
    };
    await seekBar(page).focus();
    await hold();
    await expectPlaying(page);
    await video(page).click({ position: { x: 20, y: 20 } });
    await expectState(page, { paused: true });
    await expect(player(page)).toBeFocused();
    await hold();
    await expectPlaying(page);
  });

  test('leaving the step pauses the video, and coming back does not start it', async ({ page }) => {
    only('laptop', 'phone');
    await openDemo(page);
    await openLesson(page);
    await bigPlay(page).click();
    await expectPlaying(page);
    await jumpTo(page, 30);
    const hidden = (index: number) =>
      page.locator('video').nth(index).evaluate((el: HTMLVideoElement) => ({ paused: el.paused, time: el.currentTime }));
    const leave = [
      () => steps(page).nth(1).press('Enter'),
      () => next(page).press('Enter'),
      () => back(page).press('Enter'),
    ];
    for (const [index, go] of leave.entries()) {
      await go();
      await expect(panel(page, 'Video')).toHaveCount(0);
      await expect.poll(async () => (await hidden(0)).paused, `way ${index}`).toBe(true);
      const { time } = await hidden(0);
      if (index === 2) await start(page).press('Enter');
      else await steps(page).first().press('Enter');
      await expect(bigPlay(page)).toBeVisible();
      await page.waitForTimeout(300);
      expect(await state(page), `way ${index}`).toMatchObject({ paused: true, time });
      expect(time).toBeGreaterThanOrEqual(30);
      await play(page).press('Enter');
      await expectPlaying(page);
    }
    await back(page).press('Enter');
    await back(page).press('Enter');
    await openLesson(page, RETAIL);
    await bigPlay(page).press('Enter');
    await expectPlaying(page);
    expect((await hidden(0)).paused).toBe(true);
  });

  test('a video that is still loading does not start after the visitor left', async ({ page }) => {
    only('laptop');
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(`**${FILE}.mp4`, async (route) => {
      await held;
      await route.continue();
    });
    await openDemo(page);
    await openLesson(page);
    await bigPlay(page).click();
    await expect(player(page).getByText('Loading')).toBeVisible();
    await steps(page).nth(2).click();
    release();
    await page.waitForLoadState('networkidle');
    await steps(page).first().click();
    await expect(bigPlay(page)).toBeVisible();
    expect(await state(page)).toMatchObject({ paused: true, time: 0 });
    await expect(page.getByRole('alert')).toHaveCount(0);
  });

  test('at the end the picture offers the next step, and the video can run again', async ({ page }) => {
    only('laptop', 'phone');
    for (const size of [[1038, 720], [942, 614], [278, 480]] as const) {
      await openDemo(page, size);
      await openLesson(page);
      await bigPlay(page).click();
      await expectPlaying(page);
      await page.waitForTimeout(SAME_PRESS_MS);
      await jumpToEnd(page);
      await expectState(page, { ended: true });
      const again = button(page, 'Watch again');
      const onwards = button(page, 'Next: Key takeaways');
      for (const part of [again, onwards]) {
        await expect.soft(part, size.join('x')).toBeInViewport({ ratio: 1 });
        const [inner, outer] = [await box(part), await box(video(page))];
        expect.soft(inner.top >= outer.top && inner.bottom <= outer.bottom, `inside the picture, ${size.join('x')}`).toBe(true);
      }
      await expect(player(page).getByRole('status')).toHaveText('The video ended.');
      await expect(timeLeft(page)).toHaveText('Time remaining: 0:00');
      await again.click();
      await expect(pause(page)).toBeFocused();
      await expectPlaying(page);
      expect((await state(page)).time).toBeLessThan(20);
      await jumpToEnd(page);
      await onwards.click();
      await expect(panel(page, 'Key takeaways')).toBeFocused();
    }
  });

  test('Next at the end of a full screen video closes the full screen', async ({ page }) => {
    only('laptop');
    await openDemo(page);
    await openLesson(page);
    await bigPlay(page).click();
    await expectPlaying(page);
    await page.keyboard.press('f');
    await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(true);
    await jumpToEnd(page);
    await button(page, 'Next: Key takeaways').click();
    await expect.poll(() => page.evaluate(() => document.fullscreenElement)).toBeNull();
    await expect(panel(page, 'Key takeaways')).toBeVisible();
  });
});

test.describe("a video that can't play", () => {
  let thrown: string[] = [];
  test.beforeEach(({ page }) => {
    only('laptop');
    thrown = [];
    page.on('pageerror', (error) => thrown.push(String(error)));
  });
  test.afterEach(() => expect(thrown).toEqual([]));

  const alert = (page: Page) => player(page).getByRole('alert');
  const tryAgain = (page: Page) => button(page, 'Try again');

  test('it says so, Try again works, and the other steps do too', async ({ page }) => {
    let isBroken = true;
    await page.route(`**${FILE}.mp4`, (route) => (isBroken ? route.abort() : route.continue()));
    for (const size of [[1038, 720], [278, 480]] as const) {
      isBroken = true;
      await openDemo(page, size);
      await openLesson(page);
      await bigPlay(page).click();
      await expect(alert(page)).toHaveText("The video didn't load.");
      for (const part of [alert(page), tryAgain(page)]) await expect.soft(part, size.join('x')).toBeInViewport({ ratio: 1 });
      await expect(play(page)).toBeVisible();
      await tryAgain(page).press('Enter');
      await expect(alert(page)).toHaveText("The video didn't load.");
      for (const [index, label] of [[1, 'Key takeaways'], [2, 'Workbook'], [3, 'Quiz']] as const) {
        await steps(page).nth(index).click();
        await expect(panel(page, label)).toBeVisible();
      }
      await steps(page).first().click();
      await expect(alert(page)).toBeVisible();
      isBroken = false;
      await tryAgain(page).press('Enter');
      await expect(alert(page)).toHaveCount(0);
      await expect(pause(page)).toBeFocused();
      await expectPlaying(page);
      await expectState(page, { captions: ['showing'] });
    }
  });

  test('a visitor who goes offline and comes back goes on from the same place, at the same speed', async ({ page, context }) => {
    await openDemo(page);
    await openLesson(page);
    await seekBar(page).focus();
    for (let i = 0; i < 4; i += 1) await page.keyboard.press('ArrowRight');
    await button(page, /^Playback speed: /).press('Enter');
    await context.setOffline(true);
    await bigPlay(page).click();
    await expect(alert(page)).toHaveText("The video didn't load.");
    await context.setOffline(false);
    await play(page).press('Enter');
    await expectPlaying(page);
    expect(await state(page)).toMatchObject({ speed: 1.25, captions: ['showing'] });
    expect((await state(page)).time).toBeGreaterThanOrEqual(20);
  });

  test('a video that breaks off in the middle goes on from there', async ({ page }) => {
    await openDemo(page);
    await openLesson(page);
    await bigPlay(page).click();
    await expectPlaying(page);
    await jumpTo(page, 60);
    await expect(timeLeft(page)).toHaveText(/1:1\d/);
    await video(page).evaluate((el: HTMLVideoElement) => {
      Object.defineProperty(el, 'error', { configurable: true, value: { code: MediaError.MEDIA_ERR_NETWORK } });
      el.addEventListener('emptied', () => Reflect.deleteProperty(el, 'error'), { once: true });
      el.dispatchEvent(new Event('error'));
      el.pause();
    });
    await expect(alert(page)).toHaveText("The video didn't load.");
    await tryAgain(page).press('Enter');
    await expect(alert(page)).toHaveCount(0);
    await expectPlaying(page);
    expect((await state(page)).time).toBeGreaterThanOrEqual(60);
  });

  test('a browser that refuses to play gets a message and a second try', async ({ page }) => {
    await page.addInitScript(() => {
      const { play } = HTMLMediaElement.prototype;
      HTMLMediaElement.prototype.play = function refuse() {
        HTMLMediaElement.prototype.play = play;
        return Promise.reject(new DOMException('Not now', 'NotAllowedError'));
      };
    });
    await openDemo(page);
    await openLesson(page);
    await bigPlay(page).click();
    await expect(alert(page)).toHaveText("Your browser didn't start the video.");
    await tryAgain(page).press('Enter');
    await expect(alert(page)).toHaveCount(0);
    await expectPlaying(page);
  });

  test('captions that do not load are named, and the video plays on', async ({ page }) => {
    await page.route(`**${FILE}.vtt`, (route) => route.abort());
    await openDemo(page);
    await openLesson(page);
    await bigPlay(page).click();
    const notice = player(page).getByText("The captions didn't load.");
    await expect(notice).toBeVisible();
    await expectPlaying(page);
    await pause(page).press('Enter');
    await play(page).press('Enter');
    await expectPlaying(page);
    await expect(notice).toBeVisible();
    await button(page, 'CC captions').press('Enter');
    await expect(notice).toHaveCount(0);
  });
});

test('without its poster the player still works', async ({ page }) => {
  only('laptop');
  await page.route(`**${FILE}.webp`, (route) => route.abort());
  await page.setViewportSize({ width: 942, height: 614 });
  await page.goto(DEMO);
  await waitReady(page);
  await openLesson(page);
  await expect(h1(page)).toBeVisible();
  await bigPlay(page).click();
  await expectPlaying(page);
});
