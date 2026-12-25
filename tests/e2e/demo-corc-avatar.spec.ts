import { existsSync, readFileSync } from 'node:fs';
import { expect, test, type Frame, type Page } from '@playwright/test';
import { AVATAR_APPROVED } from '../../src/demos/corc/avatar-flag';
import {
  DEMO,
  FRAME_HEIGHT,
  PHONE_DEMO,
  READY_MS,
  RUN_MS,
  button,
  fitProblems,
  openDemo,
  openPanel,
  pane,
  paintSteps,
  position,
  recordShifts,
  runTo,
  shiftsSoFar,
} from './corc-demo';
import { listFiles } from './dist-files';

const isOn = AVATAR_APPROVED && process.env.PUBLIC_CORC_AVATAR_OFF !== '1';
const AVATAR = '/demos/corc/avatar/stage/';
const STILL = '/demos/corc/corc-still.webp';
const READY_LIMIT_MS = 8_000;
const FIT_TIMES = [0, 13_000, 21_500, 26_500, 34_500, 45_000];
const MEDIUM = { width: 139, height: 100 };
const SMALL = { width: 89, height: 64 };
const DESKTOP_WIDTHS = [480, 560, 768, 899, 900, 960, 1024, 1038, 1440];
const PHONE_WIDTHS = [278, 320, 348, 360, 390, 430, 600];

const slot = (page: Page) => page.getByTestId('corc-avatar-slot');
const still = (page: Page) => slot(page).locator('img');
const avatar = (page: Page) => slot(page).locator('iframe');

function onlyOn(project: 'desktop' | 'phone') {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== project, `${project} only`);
  });
}

function avatarRequests(page: Page): string[] {
  const paths: string[] = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith('/demos/corc/avatar/') || pathname === STILL) paths.push(pathname);
  });
  return paths;
}

async function avatarFrame(page: Page): Promise<Frame> {
  await expect(slot(page)).toHaveAttribute('data-live', 'true');
  return page.frames().find((frame) => frame.url().endsWith(AVATAR))!;
}

async function stepTo(page: Page, ms: number) {
  while ((await position(page)) < ms - 100) await page.clock.runFor(100);
}

function differentPixels(page: Page, first: Buffer, second: Buffer): Promise<number> {
  return page.evaluate(
    async (images) => {
      const [a, b] = await Promise.all(
        images.map(async (data) => {
          const image = new Image();
          image.src = `data:image/png;base64,${data}`;
          await image.decode();
          const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
          canvas.drawImage(image, 0, 0);
          return canvas.getImageData(0, 0, image.width, image.height).data;
        }),
      );
      const isDifferent = (i: number) => [0, 1, 2].some((c) => Math.abs(a![i + c]! - b![i + c]!) > 60);
      const pixels = Array.from({ length: a!.length / 4 }, (_, i) => i * 4);
      return pixels.filter(isDifferent).length / pixels.length;
    },
    [first, second].map((image) => image.toString('base64')),
  );
}

const playing = (frame: Frame) =>
  frame.evaluate(() => (0, eval)('controller.activeName') as string | null);

async function moodSoon(page: Page, frame: Frame) {
  await page.clock.runFor(50);
  return playing(frame);
}

test.describe('with the avatar', () => {
  test.skip(!isOn, 'this build has no avatar');

  test.describe('on the desktop page', () => {
    onlyOn('desktop');

    test('asks for the image and the avatar only after the demo is ready', async ({ page }) => {
      const requests = avatarRequests(page);
      await page.addInitScript(() => {
        const made: string[] = [];
        Object.assign(window, { made });
        const create = document.createElement.bind(document);
        document.createElement = ((tag: string) => {
          const isReady = document.querySelector('[data-ready="true"]') !== null;
          if (tag === 'img' || tag === 'iframe') made.push(`${tag} ${isReady ? 'after' : 'before'}`);
          return create(tag);
        }) as typeof document.createElement;
      });
      await page.goto(DEMO);
      await expect(slot(page)).toHaveAttribute('data-live', 'true');
      const made = await page.evaluate(() => (window as unknown as { made: string[] }).made);
      expect(made).toEqual(['img after', 'iframe after']);
      expect(requests.sort()).toEqual([AVATAR, STILL]);
    });

    test('while a slow avatar loads, the image holds its place and the demo works', async ({ page }) => {
      let release = () => {};
      const held = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route(`**${AVATAR}`, async (route) => {
        await held;
        await route.continue();
      });
      await openDemo(page);
      await expect(avatar(page)).toHaveCount(1);
      await expect(still(page)).toBeVisible();
      await page.getByTestId('corc-rotate-c').click();
      await page.clock.runFor(1_500);
      await expect(pane(page, 'c')).toHaveAttribute('data-attention', 'swap');
      await expect(still(page)).toBeVisible();
      release();
      const frame = await avatarFrame(page);
      await expect.poll(() => moodSoon(page, frame)).toBe('wave');
    });

    test('the avatar page is sandboxed and needs nothing but itself', async ({ page }) => {
      const requested: string[] = [];
      page.on('request', (request) => {
        if (request.frame().parentFrame()) requested.push(new URL(request.url()).pathname);
      });
      await openDemo(page);
      const frame = await avatarFrame(page);
      await expect(avatar(page)).toHaveAttribute('sandbox', 'allow-scripts');
      expect(requested).toEqual([AVATAR]);
      expect(await frame.evaluate(() => window.origin)).toBe('null');
      await expect(frame.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
      const files = listFiles('dist').map((file) => file.slice('dist'.length));
      expect(files).toContain(`${AVATAR}index.html`);
      expect(files.filter((file) => file.includes('corc-arm-3d'))).toEqual([]);
    });

    test('it takes the exact place of the image, and lets the desktop show through', async ({ page }) => {
      await openDemo(page);
      const frame = await avatarFrame(page);
      expect(await frame.locator('svg.avatar').boundingBox()).toEqual(await slot(page).boundingBox());
      await expect(still(page)).toBeHidden();
      const live = await slot(page).screenshot();
      await slot(page).evaluate((el) => el.removeAttribute('data-seen'));
      await avatar(page).evaluate((el) => (el.style.visibility = 'hidden'));
      await expect(still(page)).toBeVisible();
      const difference = await differentPixels(page, live, await slot(page).screenshot());
      expect(difference, 'share of pixels that differ').toBeLessThan(0.02);
      const background = () => getComputedStyle(document.body).backgroundColor;
      expect(await frame.evaluate(background)).toBe('rgba(0, 0, 0, 0)');
      const scheme = () => getComputedStyle(document.documentElement).colorScheme;
      expect(await frame.evaluate(scheme)).toBe(await page.evaluate(scheme));
    });

    test('its place is there from the first paint, and nothing moves when it comes', async ({
      page,
    }) => {
      await recordShifts(page);
      await page.clock.install({ time: 0 });
      await page.clock.pauseAt(1000);
      await page.goto(DEMO);
      const boxes = () =>
        page.evaluate(() =>
          [...document.querySelectorAll('.desktop > *, .pane')].map((el) => {
            const { x, y, width, height } = el.getBoundingClientRect();
            return [el.className, x, y, width, height].join(' ');
          }),
        );
      await expect(slot(page)).toBeVisible();
      await expect(page.locator('[data-ready]')).toHaveCount(0);
      expect(await slot(page).boundingBox()).toMatchObject(MEDIUM);
      const before = await boxes();
      await page.clock.runFor(READY_MS);
      await avatarFrame(page);
      expect(await boxes()).toEqual(before);
      await paintSteps(page, 24_000);
      expect(await boxes()).toEqual(before);
      expect(await shiftsSoFar(page)).toEqual([]);
    });

    test('in a frame under 900px it is smaller, and it follows a change of size', async ({ page }) => {
      await page.setViewportSize({ width: 768, height: FRAME_HEIGHT });
      await openDemo(page);
      const frame = await avatarFrame(page);
      const drawing = frame.locator('svg.avatar');
      expect(await slot(page).boundingBox()).toMatchObject(SMALL);
      expect(await drawing.boundingBox()).toMatchObject(SMALL);
      await page.setViewportSize({ width: 960, height: FRAME_HEIGHT });
      await expect.poll(() => drawing.boundingBox()).toMatchObject(MEDIUM);
    });

    test('screen readers skip it, as they skip the image', async ({ page }) => {
      await openDemo(page);
      await avatarFrame(page);
      await expect(avatar(page)).toBeVisible();
      expect(await page.locator('body').ariaSnapshot()).not.toMatch(/iframe|avatar/i);
    });

    test('Tab passes the avatar by', async ({ page }) => {
      await openDemo(page);
      await avatarFrame(page);
      await page.getByTestId('corc-rotate-c').focus();
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe('IFRAME');
    });

    test('if the avatar page fails, the demo runs on and the image stays', async ({ page }) => {
      const errors: string[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      page.on('pageerror', (error) => errors.push(error.message));
      await recordShifts(page);
      await page.route('**/demos/corc/avatar/**', (route) => route.abort());
      await openDemo(page);
      await expect(avatar(page)).toHaveCount(1);
      await page.clock.runFor(READY_LIMIT_MS);
      await expect(avatar(page)).toHaveCount(0);
      await expect(slot(page)).not.toHaveAttribute('data-live');
      await expect(still(page)).toBeVisible();
      expect(await still(page).evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(400);
      expect(await slot(page).boundingBox()).toMatchObject(MEDIUM);
      expect(await position(page)).toBeGreaterThan(READY_LIMIT_MS - 200);
      await page.getByTestId('corc-rotate-c').click();
      await expect(pane(page, 'c')).toHaveAttribute('data-attention', 'swap');
      expect(await shiftsSoFar(page)).toEqual([]);
      expect(errors.filter((text) => !text.includes('net::ERR_FAILED'))).toEqual([]);
    });
  });

  test.describe('its moods', () => {
    onlyOn('desktop');

    test.beforeEach(async ({ page }) => {
      await page.addInitScript(() => {
        const heard: unknown[] = [];
        Object.assign(window, { heard });
        window.addEventListener('message', ({ data }) => heard.push(data));
      });
    });

    const heard = (frame: Frame) =>
      frame.evaluate(() => (window as unknown as { heard: unknown[] }).heard);

    async function moodsFor(page: Page, frame: Frame, ms: number) {
      const moods: (string | null)[] = [];
      for (let done = 0; done < ms; done += 100) {
        await page.clock.runFor(100);
        const mood = await playing(frame);
        if (mood !== moods.at(-1)) moods.push(mood);
      }
      return moods;
    }

    test('it waves, looks up at the prompt, is happy with the answer, and hops at the end', async ({
      page,
    }) => {
      await openDemo(page);
      const frame = await avatarFrame(page);
      await expect.poll(() => moodSoon(page, frame)).toBe('wave');
      const seen: Record<number, string | null> = {};
      for (const ms of [12_300, 18_800, 22_000, 23_500, 27_800]) {
        await stepTo(page, ms);
        seen[ms] = await playing(frame);
      }
      expect(seen).toMatchObject({ 12_300: 'notification', 18_800: 'happy', 27_800: 'tiny-hop' });
      expect(['blink', null]).toContain(seen[22_000]);
      expect(['blink', null]).toContain(seen[23_500]);
      expect(await heard(frame)).toEqual(['wave', 'notification', 'happy', 'tiny-hop']);
    });

    test('at rest it blinks every 5 s', async ({ page }) => {
      await openDemo(page);
      const frame = await avatarFrame(page);
      await stepTo(page, RUN_MS);
      const blinks: number[] = [];
      let isBlinking = false;
      for (let ms = 0; ms < 20_000; ms += 100) {
        await page.clock.runFor(100);
        const now = (await playing(frame)) === 'blink';
        if (now && !isBlinking) blinks.push(ms);
        isBlinking = now;
      }
      expect(blinks.length).toBeGreaterThanOrEqual(3);
      const gaps = blinks.slice(1).map((ms, i) => ms - blinks[i]!);
      for (const gap of gaps) expect(Math.abs(gap - 5_800)).toBeLessThanOrEqual(200);
    });

    test('Pause keeps it still, Play wakes it, and Replay makes it wave', async ({ page }) => {
      await openDemo(page);
      const frame = await avatarFrame(page);
      await stepTo(page, 12_500);
      expect(await playing(frame)).toBe('notification');
      await button(page, 'pause').click();
      await expect.poll(() => playing(frame)).toBeNull();
      expect(await moodsFor(page, frame, 7_000)).toEqual([null]);
      await button(page, 'pause').click();
      await expect.poll(() => moodSoon(page, frame)).toBe('blink');
      await button(page, 'replay').click();
      await expect.poll(() => moodSoon(page, frame)).toBe('wave');
    });

    test('it listens while the questions are open, thinks, talks, and rests', async ({ page }) => {
      await openDemo(page);
      const frame = await avatarFrame(page);
      await stepTo(page, 1_000);
      await page.getByTestId('corc-frog').click();
      await expect.poll(() => moodSoon(page, frame)).toBe('listening');
      expect(await moodsFor(page, frame, 4_000)).toEqual(['listening']);
      await page.getByRole('button', { name: 'What is Corc?' }).click();
      await expect.poll(() => moodSoon(page, frame)).toBe('thinking');
      expect(await moodsFor(page, frame, 4_500)).toEqual(['thinking', 'talking', 'blink', null]);
      await page.keyboard.press('Escape');
      await expect.poll(() => heard(frame)).toEqual(['wave', 'listening', 'thinking', 'talking', 'blink', 'blink']);
    });

    test('it looks up at an ask that comes during a question, and goes back to listening', async ({
      page,
    }) => {
      await openDemo(page);
      const frame = await avatarFrame(page);
      await stepTo(page, 11_000);
      await page.getByTestId('corc-frog').click();
      await expect.poll(() => moodSoon(page, frame)).toBe('listening');
      await stepTo(page, 11_900);
      expect(await moodsFor(page, frame, 4_000)).toEqual(['listening', 'notification', 'listening']);
      await page.getByTestId('corc-bubble-no').click();
      expect(await moodsFor(page, frame, 1_000)).toEqual(['listening']);
      expect(await heard(frame)).toEqual(['wave', 'listening', 'notification']);
      await page.keyboard.press('Escape');
      await expect.poll(() => heard(frame)).toEqual(['wave', 'listening', 'notification', 'blink']);
    });

    test('Pause and Play leave it listening while the questions are open', async ({ page }) => {
      await openDemo(page);
      const frame = await avatarFrame(page);
      await stepTo(page, 1_000);
      await page.getByTestId('corc-frog').click();
      await button(page, 'pause').press('Enter');
      await button(page, 'pause').press('Enter');
      await expect.poll(() => heard(frame)).toEqual(['wave', 'listening', 'rest', 'listening']);
    });

    test('a paused story keeps it still again after a question', async ({ page }) => {
      await openDemo(page);
      const frame = await avatarFrame(page);
      await stepTo(page, 3_000);
      await button(page, 'pause').click();
      await page.getByTestId('corc-frog').click();
      await page.keyboard.press('Escape');
      await expect.poll(() => heard(frame)).toEqual(['wave', 'rest', 'listening', 'rest']);
    });

    test('it takes moods from its own page only, and only the nine it knows', async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await openDemo(page);
      const frame = await avatarFrame(page);
      await stepTo(page, 3_000);
      await button(page, 'pause').click();
      await expect.poll(() => heard(frame)).toEqual(['wave', 'rest']);
      const send = async (data: unknown) => {
        const { length } = await heard(frame);
        await avatar(page).evaluate(
          (el: HTMLIFrameElement, word) => el.contentWindow!.postMessage(word, '*'),
          data,
        );
        await expect.poll(async () => (await heard(frame)).length).toBe(length + 1);
        await page.clock.runFor(100);
        return playing(frame);
      };
      await frame.evaluate(() => window.postMessage('happy', '*'));
      await expect.poll(async () => (await heard(frame)).length).toBe(3);
      await page.clock.runFor(100);
      expect(await playing(frame)).toBeNull();
      for (const data of ['processing', 'idle', 'sleep', 'stopAnimation', '', null, { mood: 'happy' }, ['happy']]) {
        expect(await send(data), JSON.stringify(data)).toBeNull();
      }
      const moods = ['wave', 'notification', 'happy', 'tiny-hop', 'listening', 'thinking', 'talking', 'blink'];
      for (const mood of moods) expect(await send(mood)).toBe(mood);
      expect(await send('rest')).toBeNull();
      expect(errors).toEqual([]);
    });
  });

  test.describe('in a short window, where the frog starts out of view', () => {
    onlyOn('desktop');
    test.use({ viewport: { width: 1366, height: 625 } });

    async function openShort(page: Page) {
      await page.goto('/work/corc/');
      const demo = page.frameLocator('.demo-panel iframe:visible');
      const place = demo.getByTestId('corc-avatar-slot');
      await expect(place.locator('iframe')).toHaveCount(1);
      await demo.getByTestId('corc-btn-pause').evaluate((button: HTMLElement) => button.click());
      const send = (mood: string) =>
        place
          .locator('iframe')
          .evaluate((el: HTMLIFrameElement, word) => el.contentWindow!.postMessage(word, '*'), mood);
      const show = () => place.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      const hide = () => page.evaluate(() => window.scrollTo(0, 0));
      const loaded = () => expect(place).toHaveAttribute('data-live', 'true');
      const frame = () => page.frames().find((each) => each.url().endsWith(AVATAR))!;
      return { place, send, show, hide, loaded, frame };
    }

    async function moodsSeen(frame: Frame) {
      const seen = new Set<string | null>();
      for (let i = 0; i < 20; i += 1) {
        seen.add(await playing(frame));
        await frame.page().waitForTimeout(50);
      }
      return [...seen];
    }

    test('it comes alive out of view, and waves when the visitor first sees it', async ({ page }) => {
      const { place, send, show, loaded, frame } = await openShort(page);
      await expect(place).not.toBeInViewport();
      await loaded();
      await expect(place).not.toBeInViewport();
      await send('notification');
      await page.waitForTimeout(1_000);
      await show();
      await expect.poll(() => playing(frame())).toBe('wave');
      const pose = () => frame().evaluate(() => document.querySelector('svg.avatar')!.innerHTML.length);
      const first = await pose();
      await expect.poll(pose).not.toBe(first);
    });

    test('a reaction that it could not show in time is dropped', async ({ page }) => {
      const { send, show, hide, loaded, frame } = await openShort(page);
      await show();
      await loaded();
      await send('wave');
      await expect.poll(() => playing(frame())).toBe('wave');
      for (const mood of ['happy', 'notification', 'tiny-hop', 'blink']) {
        await hide();
        await page.waitForTimeout(200);
        await send(mood);
        await page.waitForTimeout(1_000);
        await show();
        expect(await moodsSeen(frame()), mood).toEqual([null]);
      }
      await send('happy');
      await expect.poll(() => playing(frame())).toBe('happy');
    });

    test('a mood that still goes on shows when the frog comes back', async ({ page }) => {
      const { send, show, hide, loaded, frame } = await openShort(page);
      await show();
      await loaded();
      await hide();
      await page.waitForTimeout(200);
      await send('thinking');
      await page.waitForTimeout(1_000);
      await show();
      await expect.poll(() => playing(frame())).toBe('thinking');
    });

    test('the still image is back whenever the frog is out of view', async ({ page }) => {
      const { place, show, hide, loaded } = await openShort(page);
      const image = place.locator('img');
      await show();
      await loaded();
      await expect(image).toBeHidden();
      await hide();
      await expect(image).toBeVisible();
      const stayedMs = place.evaluate(
        (el) =>
          new Promise<number>((resolve) => {
            const still = el.querySelector('img')!;
            let seenAt = 0;
            const check = () => {
              if (seenAt === 0 && el.hasAttribute('data-seen')) seenAt = performance.now();
              const isGone = getComputedStyle(still).visibility === 'hidden';
              if (seenAt > 0 && isGone) resolve(performance.now() - seenAt);
              else requestAnimationFrame(check);
            };
            check();
          }),
      );
      await show();
      expect(await stayedMs).toBeGreaterThan(100);
      await expect(image).toBeHidden();
    });
  });

  test.describe('with reduced motion', () => {
    onlyOn('desktop');
    test.use({ contextOptions: { reducedMotion: 'reduce' } });

    test('shows the image and never asks for the avatar', async ({ page }) => {
      const requests = avatarRequests(page);
      await openDemo(page);
      await expect(still(page)).toBeVisible();
      expect(await still(page).boundingBox()).toMatchObject(MEDIUM);
      await page.clock.runFor(READY_LIMIT_MS + 1_000);
      await expect(still(page)).toBeVisible();
      expect(requests).toEqual([STILL]);
    });
  });

  test.describe('on the phone page', () => {
    onlyOn('phone');

    test('shows the 48px image after the demo is ready, and never the avatar', async ({ page }) => {
      const requests = avatarRequests(page);
      await page.clock.install({ time: 0 });
      await page.clock.pauseAt(1000);
      await page.goto(PHONE_DEMO);
      await expect(slot(page)).toBeVisible();
      expect(await slot(page).boundingBox()).toMatchObject({ width: 48, height: 48 });
      expect(requests).toEqual([]);
      await page.clock.runFor(1_000);
      await expect(page.locator('[data-ready="true"]')).toBeVisible();
      await expect(still(page)).toBeVisible();
      expect(await still(page).boundingBox()).toEqual(await slot(page).boundingBox());
      await expect(still(page)).toHaveAttribute('alt', '');
      await page.clock.runFor(READY_LIMIT_MS + 1_000);
      expect(requests).toEqual([STILL]);
    });

    test('everything still fits, at every width and in every phase', async ({ page }) => {
      await openDemo(page, PHONE_DEMO);
      await expectFit(page, PHONE_WIDTHS);
    });
  });

  test.describe('fit on the desktop page', () => {
    onlyOn('desktop');

    test('everything still fits, at every width and in every phase', async ({ page }) => {
      await openDemo(page);
      await avatarFrame(page);
      await expectFit(page, DESKTOP_WIDTHS);
    });

    for (const [width, height] of [
      [1024, 900],
      [1366, 625],
      [1440, 900],
    ] as const) {
      test(`the real panel fits in a ${width}×${height} window`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        const { frame } = await openPanel(page, DEMO);
        const box = frame.getByTestId('corc-avatar-slot');
        await expect(box.locator('iframe')).toBeVisible();
        await box.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await expect(box).toBeInViewport({ ratio: 1 });
        for (const ms of FIT_TIMES) {
          await runTo(page, ms, frame);
          expect(await fitProblems(frame), `at ${ms} ms`).toEqual([]);
        }
      });
    }
  });
});

test.describe('without the avatar', () => {
  test.skip(isOn, 'pnpm test:corc-avatar-off builds the page without it');

  async function expectNoTrace(page: Page, path: string) {
    const requests = avatarRequests(page);
    await openDemo(page, path);
    await page.clock.runFor(READY_LIMIT_MS + 1_000);
    expect(requests).toEqual([]);
    await expect(slot(page)).toHaveCount(0);
  }

  test.describe('on the desktop page', () => {
    onlyOn('desktop');

    test('no avatar and no still requested, no slot, no frog, and the desktop works', async ({ page }) => {
      await expectNoTrace(page, DEMO);
      await expect(page.getByTestId('corc-frog')).toHaveCount(0);
      const [window, dock] = ['corc-window', 'corc-dock'].map((id) => page.getByTestId(id));
      await page.getByTestId('corc-minimize').click();
      await expect(window!).toBeHidden();
      await expect(dock!).toBeFocused();
      await expect(page.locator('.note-line')).toHaveText(
        'Click the small window to open it again.',
      );
      await runTo(page, 28_500);
      await dock!.click();
      await expect(window!).toBeVisible();
      await expect(pane(page, 'a').getByText('↻ 1')).toBeVisible();
    });

    test('dist has no avatar page, and no page names the avatar or the image', () => {
      expect(existsSync('dist/demos/corc/avatar')).toBe(false);
      const files = listFiles('dist');
      expect(files.filter((file) => file.includes('corc-arm-3d'))).toEqual([]);
      const pages = files.filter((file) => file.endsWith('.html'));
      expect(pages.length).toBeGreaterThan(5);
      const naming = pages.filter((file) =>
        /corc-still|corc\/avatar|CorcAnimation/.test(readFileSync(file, 'utf8')),
      );
      expect(naming).toEqual([]);
    });

    test('everything fits', async ({ page }) => {
      await openDemo(page);
      await expectFit(page, DESKTOP_WIDTHS);
    });
  });

  test.describe('on the phone page', () => {
    onlyOn('phone');

    test('no still requested, no slot, and no gap in the title row', async ({ page }) => {
      await expectNoTrace(page, PHONE_DEMO);
      const after = await page
        .locator('.toolbar')
        .evaluate((row) => getComputedStyle(row, '::after').content);
      expect(after).toBe('none');
      await expect(page.locator('.toolbar > *')).toHaveCount(1);
    });

    test('everything fits', async ({ page }) => {
      await openDemo(page, PHONE_DEMO);
      await expectFit(page, PHONE_WIDTHS);
    });
  });
});

async function expectFit(page: Page, widths: number[]) {
  for (const ms of FIT_TIMES) {
    await runTo(page, ms);
    for (const width of widths) {
      await page.setViewportSize({ width, height: FRAME_HEIGHT });
      await expect.poll(() => fitProblems(page), `${width}px at ${ms} ms`).toEqual([]);
    }
  }
}
