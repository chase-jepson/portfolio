import { expect, test, type Browser, type Page } from '@playwright/test';
import {
  DEMO,
  FRAME_HEIGHT,
  PHONE_DEMO,
  RUN_MS,
  box,
  button,
  fitProblems,
  frog,
  minimize,
  openAt,
  openDemo,
  openPanel,
  pane,
  part,
  position,
  recordShifts,
  runTo,
  settle,
  shiftsSoFar,
} from './corc-demo';

const PANEL_WIDTHS = [942, 1038];
const HEIGHTS = [480, 600, 720, 760];
const PHASE_TIMES = [0, 7_300, 13_000, 21_800, 26_500, 34_500, RUN_MS];
const INSET = 16;
const MARGIN = 24;

test.beforeEach(({}, info) => {
  test.skip(info.project.name !== 'desktop', 'sets its own sizes');
  test.skip(process.env.PUBLIC_CORC_AVATAR_OFF === '1', 'this build has no frog');
});

async function limits(page: Page) {
  const { width, height } = page.viewportSize()!;
  const menuBar = (await page.locator('.menubar').boundingBox())!;
  const shelf = (await page.locator('.shelf').boundingBox())!;
  expect(menuBar.y).toBe(0);
  expect(shelf.y + shelf.height).toBe(height);
  return { left: 0, top: menuBar.height, right: width, bottom: shelf.y };
}

for (const width of PANEL_WIDTHS) {
  test.describe(`at the panel's width of ${width}px`, () => {
    test('the yellow button minimizes the window, and each way back restores it', async ({ page }) => {
      await openAt(page, width);
      const before = await box(page, 'window');
      const ways = {
        'the dock icon': () => part(page, 'dock').click(),
        'the small window in the dock': () => part(page, 'dock-window').click(),
        'the menu bar': async () => {
          await part(page, 'menubar').click();
          await part(page, 'menu-open').click();
        },
      };
      for (const [name, open] of Object.entries(ways)) {
        await minimize(page);
        await expect(part(page, 'dock-window'), name).toBeVisible();
        await open();
        await settle(page);
        await expect(part(page, 'window'), name).toBeVisible();
        expect(await box(page, 'window'), name).toEqual(before);
        await expect(part(page, 'dock-window'), name).toBeHidden();
      }
    });

    test('the agents keep working while the window is minimized', async ({ page }) => {
      await openAt(page, width);
      await runTo(page, 3_000);
      await minimize(page);
      await expect(part(page, 'dock-label')).toHaveText('Minimized · 4 agents working');
      await expect(page.locator('.note-line')).toHaveText(
        'Click the small window to open it again. Drag Corc, or click a spot for it. Click Corc to ask a question.',
      );
      const minis = part(page, 'dock-window').locator('.mini-pane');
      await expect(minis).toHaveCount(4);
      await runTo(page, 4_800);
      expect(await position(page)).toBeGreaterThan(4_600);
      await expect(part(page, 'dock-label')).toHaveText('Minimized · 3 agents working · 1 waiting');
      await expect(minis.nth(1)).toHaveAttribute('data-status', 'waiting');
      await expect(part(page, 'menubar')).toHaveAttribute('data-waiting', 'true');
      await runTo(page, 24_000);
      await part(page, 'dock').click();
      await settle(page);
      await expect(pane(page, 'a').locator('.lines')).toContainText('14 passed, 0 failed');
      await runTo(page, RUN_MS);
      await minimize(page);
      await expect(part(page, 'dock-label')).toHaveText('Minimized · 4 agents idle');
      await expect(part(page, 'menubar')).toHaveAttribute('data-waiting', 'false');
    });

    test('the mouse drags the frog, and it stays where it is dropped', async ({ page }) => {
      await openAt(page, width);
      await minimize(page);
      const edge = await limits(page);
      const start = await box(page, 'frog');
      expect(start).toEqual({
        x: edge.right - MARGIN - 139,
        y: edge.bottom - MARGIN - 100,
        width: 139,
        height: 100,
      });
      await page.mouse.move(start.x + 60, start.y + 40);
      await page.mouse.down();
      await page.mouse.move(start.x + 62, start.y + 40);
      expect(await box(page, 'frog')).toEqual(start);
      await page.mouse.move(start.x - 240, start.y - 160, { steps: 4 });
      expect(await box(page, 'frog')).toMatchObject({ x: start.x - 300, y: start.y - 200 });
      await page.mouse.up();
      await page.mouse.move(20, 200);
      expect(await box(page, 'frog')).toMatchObject({ x: start.x - 300, y: start.y - 200 });
      await part(page, 'dock').click();
      await settle(page);
      await minimize(page);
      expect(await box(page, 'frog')).toMatchObject({ x: start.x - 300, y: start.y - 200 });
    });

    test('one click on the desktop moves the frog there, and only while it floats', async ({ page }) => {
      await openAt(page, width);
      await minimize(page);
      await page.mouse.click(400, 200);
      await settle(page);
      expect(await box(page, 'frog')).toMatchObject({ x: 331, y: 150 });
      const edge = await limits(page);
      await page.mouse.click(2, edge.top + 2);
      await settle(page);
      expect(await box(page, 'frog')).toMatchObject({ x: 0, y: edge.top });
      await frog(page).click();
      await expect(part(page, 'bubble')).toBeVisible();
      await page.mouse.click(width - 60, 300);
      await expect(part(page, 'bubble')).toBeHidden();
      await settle(page);
      expect(await box(page, 'frog')).toMatchObject({ x: 0, y: edge.top });
      await part(page, 'dock').click();
      await settle(page);
      const docked = await box(page, 'frog');
      await page.mouse.click(3, 300);
      await settle(page);
      expect(await box(page, 'frog')).toEqual(docked);
    });

    test('a drag out of the panel, with the release outside it, leaves the whole frog in view', async ({
      page,
    }) => {
      await openAt(page, width);
      await minimize(page);
      const edge = await limits(page);
      const outside = [
        [width + 400, 1200],
        [-500, -400],
        [-500, 1200],
        [width + 400, -400],
      ] as const;
      for (const [x, y] of outside) {
        const from = await box(page, 'frog');
        await page.mouse.move(from.x + 60, from.y + 40);
        await page.mouse.down();
        await page.mouse.move(x, y, { steps: 3 });
        await page.mouse.up();
        const at = await box(page, 'frog');
        expect(at.x).toBe(x < 0 ? edge.left : edge.right - 139);
        expect(at.y).toBe(y < 0 ? edge.top : edge.bottom - 100);
        await expect(page.locator('.frog')).not.toHaveAttribute('data-held');
      }
      const last = await box(page, 'frog');
      await page.mouse.move(300, 300);
      expect(await box(page, 'frog')).toEqual(last);
    });

    test('the arrow keys move the frog, and only while it floats', async ({ page }) => {
      await openAt(page, width);
      const docked = await box(page, 'frog');
      await page.evaluate(() => {
        window.addEventListener('keydown', (event) => {
          document.body.dataset.stopped = String(event.defaultPrevented);
        });
      });
      await frog(page).focus();
      await page.keyboard.press('ArrowLeft');
      await settle(page);
      expect(await box(page, 'frog')).toEqual(docked);
      await expect(page.locator('body')).toHaveAttribute('data-stopped', 'false');
      await minimize(page);
      const edge = await limits(page);
      const start = await box(page, 'frog');
      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowDown');
      await settle(page);
      expect(await box(page, 'frog')).toMatchObject({ x: start.x - 40, y: start.y + 20 });
      for (let i = 0; i < 80; i += 1) await page.keyboard.press('ArrowUp');
      await settle(page);
      expect((await box(page, 'frog')).y).toBe(edge.top);
      await expect(page.locator('body')).toHaveAttribute('data-stopped', 'true');
      const before = await box(page, 'frog');
      for (const modifier of ['Meta', 'Alt', 'Control', 'Shift']) {
        await page.keyboard.press(`${modifier}+ArrowRight`);
        await settle(page);
        expect(await box(page, 'frog'), modifier).toEqual(before);
        await expect(page.locator('body'), modifier).toHaveAttribute('data-stopped', 'false');
      }
    });

    test('focus goes to the frog, and back into the window', async ({ page }) => {
      await openAt(page, width);
      await part(page, 'minimize').focus();
      await page.keyboard.press('Enter');
      await expect(frog(page)).toBeFocused();
      await expect(frog(page)).toHaveAccessibleName('Corc');
      await expect(frog(page)).toHaveAccessibleDescription(
        'The window is minimized. Move Corc with the arrow keys.',
      );
      expect(await frog(page).evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid');
      await settle(page);
      const reached: (string | null)[] = [];
      for (let i = 0; i < 8; i += 1) {
        await page.keyboard.press('Tab');
        reached.push(await page.evaluate(() => document.activeElement!.getAttribute('data-testid')));
      }
      const inside = reached.filter((name) => /minimize|rotate/.test(name ?? ''));
      expect(inside).toEqual([]);
      expect(reached).toEqual(expect.arrayContaining(['corc-btn-pause', 'corc-menubar', 'corc-dock', 'corc-dock-window']));
      expect(await part(page, 'desktop').ariaSnapshot()).not.toContain('tidy-date-parser');

      for (const name of ['dock', 'dock-window', 'menubar']) {
        await part(page, name).focus();
        await page.keyboard.press('Enter');
        if (name === 'menubar') await page.keyboard.press('Enter');
        await expect(part(page, 'minimize'), name).toBeFocused();
        await expect(frog(page)).toHaveAccessibleDescription('Ask Corc a question');
        await page.keyboard.press('Enter');
        await expect(frog(page)).toBeFocused();
      }
    });

    for (const height of HEIGHTS) {
      test(`docked, the frog covers no text, at ${height}px in height`, async ({ page }) => {
        await openAt(page, width, height);
        const [frame, at] = [await box(page, 'window'), await box(page, 'frog')];
        expect(at.x + at.width).toBe(frame.x + frame.width - INSET);
        expect(at.y + at.height).toBe(frame.y + frame.height - INSET);
        for (const ms of PHASE_TIMES) {
          await runTo(page, ms);
          expect(await fitProblems(page), `at ${ms} ms`).toEqual([]);
          expect(await textUnderFrog(page), `at ${ms} ms`).toEqual([]);
        }
        const scrolls = () => document.documentElement.scrollHeight > document.documentElement.clientHeight;
        expect(await page.evaluate(scrolls)).toBe(false);
      });
    }
  });
}

function textUnderFrog(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const frame = document.querySelector('.frog')!.getBoundingClientRect();
    const art = {
      left: frame.left + (230 / 1664) * frame.width,
      right: frame.right - (224 / 1664) * frame.width,
      top: frame.top,
      bottom: frame.bottom,
    };
    const isUnder = (r: DOMRect) =>
      r.width > 0 && r.left < art.right && r.right > art.left && r.top < art.bottom && r.bottom > art.top;
    const walker = document.createTreeWalker(document.querySelector('.window')!, NodeFilter.SHOW_TEXT);
    const covered: string[] = [];
    while (walker.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(walker.currentNode);
      if ([...range.getClientRects()].some(isUnder)) covered.push(range.toString());
    }
    return covered;
  });
}

test.describe('the frog', () => {
  test('a finger drags it, also past the edge, and the page does not scroll', async ({ browser, baseURL }) => {
    const { page, touch, close } = await openTouch(browser, baseURL!);
    await part(page, 'minimize').tap();
    await settle(page);
    const edge = await limits(page);
    const start = await box(page, 'frog');
    await touch('touchStart', start.x + 60, start.y + 40);
    for (const share of [0.1, 0.4, 0.7, 1]) {
      await touch('touchMove', start.x + 60 - 300 * share, start.y + 40 - 200 * share);
    }
    await expect.poll(() => box(page, 'frog')).toMatchObject({ x: start.x - 300, y: start.y - 200 });
    await touch('touchMove', -300, 2000);
    await expect.poll(() => box(page, 'frog')).toMatchObject({ x: 0, y: edge.bottom - 100 });
    await touch('touchEnd');
    await expect(page.locator('.frog')).not.toHaveAttribute('data-held');
    expect(await box(page, 'frog')).toMatchObject({ x: 0, y: edge.bottom - 100 });
    await close();
  });

  test('comes back into view when the panel gets smaller, in both states', async ({ page }) => {
    await openAt(page, 1038, 720);
    await minimize(page);
    const from = await box(page, 'frog');
    await page.mouse.move(from.x + 60, from.y + 40);
    await page.mouse.down();
    await page.mouse.move(2000, 2000, { steps: 3 });
    await page.mouse.up();
    await page.setViewportSize({ width: 942, height: 480 });
    const edge = await limits(page);
    await expect
      .poll(() => box(page, 'frog'))
      .toMatchObject({ x: edge.right - 139, y: edge.bottom - 100 });
    await part(page, 'dock').click();
    await settle(page);
    for (const [width, height] of [[1038, 600], [700, 600], [942, 480]] as const) {
      await page.setViewportSize({ width, height });
      const frame = await box(page, 'window');
      await expect
        .poll(async () => {
          const at = await box(page, 'frog');
          return [frame.x + frame.width - at.x - at.width, frame.y + frame.height - at.y - at.height];
        }, `${width}×${height}`)
        .toEqual([INSET, INSET]);
    }
  });

  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    test(`a double click on Minimize leaves the frog in its place, with motion: ${reducedMotion}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
      await openAt(page, 1038);
      const edge = await limits(page);
      await part(page, 'minimize').dblclick();
      await settle(page);
      await expect(part(page, 'window')).toBeHidden();
      expect(await box(page, 'frog')).toMatchObject({ x: edge.right - MARGIN - 139, y: edge.bottom - MARGIN - 100 });
    });
  }

  test('a double click on Minimize selects no text, and one on a word still selects the word', async ({ page }) => {
    await openAt(page, 1038);
    const selected = () => page.evaluate(() => getSelection()!.toString().trim());
    await part(page, 'minimize').dblclick();
    await settle(page);
    await part(page, 'dock-window').click();
    await settle(page);
    await expect(part(page, 'window')).toBeVisible();
    expect(await selected()).toBe('');
    await page.locator('.footnote.about').dblclick({ position: { x: 20, y: 8 } });
    expect(await selected()).toMatch(/^\S+$/);
  });

  test('a drag or a text selection that ends on the empty desktop leaves the frog in its place', async ({ page }) => {
    await openAt(page, 1038);
    await minimize(page);
    const start = await box(page, 'frog');
    const middle = async (name: string) => {
      const at = (await page.locator(name).boundingBox())!;
      return [at.x + at.width / 2, at.y + at.height / 2] as const;
    };
    const presses = { 'the desktop': [500, 300], 'the dock label': await middle('.dock-label'), 'the title': await middle('.menubar h1'), 'the note': await middle('.note-line') } as const;
    for (const [name, [x, y]] of Object.entries(presses)) {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(300, 200, { steps: 4 });
      await page.mouse.up();
      await settle(page);
      expect(await box(page, 'frog'), name).toEqual(start);
    }
    await page.mouse.click(400, 200);
    await settle(page);
    expect(await box(page, 'frog')).toMatchObject({ x: 331, y: 150 });
    await frog(page).focus();
    await page.keyboard.press('ArrowRight');
    await settle(page);
    expect(await box(page, 'frog')).toMatchObject({ x: 351, y: 150 });
  });

  test('a tap on the empty desktop moves the frog, and a swipe or a double tap on Minimize does not', async ({ browser, baseURL }) => {
    const { page, touch, close } = await openTouch(browser, baseURL!);
    const at = await box(page, 'minimize');
    const edge = await limits(page);
    for (let i = 0; i < 2; i += 1) await page.touchscreen.tap(at.x + at.width / 2, at.y + at.height / 2);
    await settle(page);
    await expect(part(page, 'window')).toBeHidden();
    const start = await box(page, 'frog');
    expect(start).toMatchObject({ x: edge.right - MARGIN - 139, y: edge.bottom - MARGIN - 100 });
    await touch('touchStart', 500, 300);
    for (const x of [450, 400, 350]) await touch('touchMove', x, 250);
    await touch('touchEnd');
    await settle(page);
    expect(await box(page, 'frog')).toEqual(start);
    await page.touchscreen.tap(400, 200);
    await settle(page);
    expect(await box(page, 'frog')).toMatchObject({ x: 331, y: 150 });
    await close();
  });

  test('the end of a drag is not a click', async ({ page }) => {
    await openAt(page, 1038);
    await page.locator('[data-live="true"]').waitFor();
    const frame = page.frames().find((each) => each.url().endsWith('/avatar/stage/'))!;
    const heard = () => frame.evaluate(() => (window as unknown as { heard: unknown[] }).heard);
    await frame.evaluate(() => {
      const list: unknown[] = [];
      Object.assign(window, { heard: list });
      window.addEventListener('message', ({ data }) => list.push(data));
    });
    await minimize(page);
    const start = await box(page, 'frog');
    await page.mouse.move(start.x + 60, start.y + 40);
    await page.mouse.down();
    await page.mouse.move(start.x - 100, start.y, { steps: 3 });
    await page.mouse.up();
    await page.keyboard.press('Enter');
    await expect.poll(heard).toEqual(['listening']);
    await frog(page).click();
    await expect.poll(heard).toEqual(['listening', 'blink']);
  });
});

async function openTouch(browser: Browser, baseURL: string) {
  const viewport = { width: 942, height: FRAME_HEIGHT };
  const context = await browser.newContext({ baseURL, viewport, hasTouch: true });
  const page = await context.newPage();
  await openDemo(page);
  const cdp = await context.newCDPSession(page);
  const touch = async (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) => {
    const touchPoints = type === 'touchEnd' ? [] : [{ x, y }];
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  };
  return { page, touch, close: () => context.close() };
}

test('a frog dragged over the dock label leaves it readable, and lets the visitor drag on', async ({
  page,
}) => {
  await openAt(page, 942);
  await minimize(page);
  const label = await box(page, 'dock-label');
  const center = { x: label.x + label.width / 2, y: label.y + label.height / 2 };
  const drag = async (to: { x: number; y: number }) => {
    const from = await box(page, 'frog');
    await page.mouse.move(from.x + 69, from.y + 50);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 4 });
    await page.mouse.up();
  };
  await drag(center);
  const at = await box(page, 'frog');
  expect(at.x).toBeLessThan(label.x + label.width);
  expect(at.y + at.height).toBeGreaterThan(label.y + label.height);
  const top = await page.evaluate(({ x, y }) => {
    const text = document.querySelector<HTMLElement>('.dock-label')!;
    const hit = document.elementFromPoint(x, y)!.className;
    text.style.pointerEvents = 'auto';
    const seen = document.elementFromPoint(x, y)!.className;
    text.style.pointerEvents = '';
    return { hit, seen };
  }, center);
  expect(top).toEqual({ hit: 'frog-button', seen: 'dock-label' });
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  await page.mouse.move(center.x - 200, center.y - 200, { steps: 4 });
  await page.mouse.up();
  expect((await box(page, 'frog')).x).toBe(at.x - 200);
});

test('the story waits while the demo is off the screen, and a manual pause stays', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 560 });
  await page.goto('/work/corc/');
  const shown = page.locator('.demo-panel iframe:visible');
  await shown.scrollIntoViewIfNeeded();
  const story = (await (await shown.elementHandle())!.contentFrame())!;
  await expect(story.locator('[data-ready="true"]')).toBeVisible();
  const away = async () => {
    await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
    await expect(shown).not.toBeInViewport();
    await page.waitForTimeout(300);
  };
  const back = () => shown.evaluate((frame) => frame.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await expect.poll(() => position(story)).toBeGreaterThan(300);
  await away();
  const left = await position(story);
  await page.waitForTimeout(1_000);
  expect(await position(story)).toBe(left);
  await back();
  await expect.poll(() => position(story)).toBeGreaterThan(left);

  await button(story, 'pause').click();
  const paused = await position(story);
  await away();
  await back();
  await page.waitForTimeout(600);
  await expect(button(story, 'pause')).toHaveText('Play');
  expect(await position(story)).toBe(paused);
});

test.describe('the way into the dock', () => {
  test('turns around when the visitor changes their mind', async ({ page }) => {
    await openAt(page, 1038);
    const before = await box(page, 'window');
    await part(page, 'minimize').click();
    await page.waitForTimeout(150);
    await part(page, 'dock').evaluate((el: HTMLElement) => el.click());
    await settle(page);
    await expect(part(page, 'window')).toBeVisible();
    expect(await box(page, 'window')).toEqual(before);
    await expect(part(page, 'dock-window')).toBeHidden();
    await expect(part(page, 'desktop')).not.toHaveAttribute('data-flying');
    await minimize(page);
  });

  test('ends on the small window in the dock', async ({ page }) => {
    await openAt(page, 1038);
    await part(page, 'minimize').click();
    await page.evaluate(() => {
      for (const animation of document.getAnimations()) {
        animation.pause();
        animation.currentTime = Number(animation.effect!.getComputedTiming().endTime) - 0.01;
      }
    });
    const [window, tile] = [await box(page, 'window'), await box(page, 'dock-window')];
    for (const key of ['x', 'y', 'width', 'height'] as const) {
      expect(Math.abs(window[key] - tile[key]), key).toBeLessThan(1);
    }
    const takesFocus = (el: HTMLElement) => {
      el.focus();
      return document.activeElement === el;
    };
    expect(await button(page, 'rotate').evaluate(takesFocus)).toBe(false);
  });

  test('shifts no layout, and neither does a drag', async ({ page }) => {
    await recordShifts(page);
    await openAt(page, 1038);
    const shifts = async () => {
      await page.waitForTimeout(600);
      return shiftsSoFar(page);
    };
    await runTo(page, 5_000);
    await minimize(page);
    await shifts();
    const start = await box(page, 'frog');
    const countBefore = (await shifts()).length;
    await page.mouse.move(start.x + 60, start.y + 40);
    await page.mouse.down();
    await page.mouse.move(200, 200, { steps: 20 });
    await page.mouse.up();
    for (let ms = 5_500; ms <= 30_000; ms += 500) {
      await runTo(page, ms);
      await page.waitForTimeout(34);
    }
    expect((await shifts()).slice(countBefore)).toEqual([]);
  });

  test('on the project page, minimizing and restoring adds nothing to the layout shift score', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const score = { value: 0 };
      Object.assign(window, { score });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const shift = entry as PerformanceEntry & { value: number; hadRecentInput: boolean };
          if (!shift.hadRecentInput) score.value += shift.value;
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });
    const { frame } = await openPanel(page, DEMO);
    await frame.getByTestId('corc-minimize').click();
    await page.waitForTimeout(700);
    await frame.getByTestId('corc-dock-window').click();
    await page.waitForTimeout(700);
    const scoreIn = (scope: { evaluate: typeof frame.evaluate }) =>
      scope.evaluate(() => (window as unknown as { score: { value: number } }).score.value);
    expect(await scoreIn(frame)).toBe(0);
    expect(await scoreIn(page.mainFrame())).toBe(0);
  });
});

test('on the project page, the arrow keys move the frog and never scroll the page', async ({ page }) => {
  const { frame } = await openPanel(page, DEMO);
  await frame.getByTestId('corc-minimize').press('Enter');
  const scrolled = () => page.evaluate(() => window.scrollY);
  const before = await scrolled();
  for (const key of ['ArrowDown', 'ArrowUp', 'ArrowUp']) await page.keyboard.press(key);
  await page.waitForTimeout(300);
  expect(await scrolled()).toBe(before);
});

test.describe('Pause and Replay, in the menu bar', () => {
  test('work while the window is minimized', async ({ page }) => {
    await openAt(page, 942);
    await runTo(page, 4_000);
    await minimize(page);
    await button(page, 'pause').click();
    await expect(button(page, 'pause')).toHaveText('Play');
    const frozen = await position(page);
    await page.clock.runFor(2_000);
    expect(await position(page)).toBe(frozen);
    await button(page, 'pause').press('Enter');
    await page.clock.runFor(1_000);
    expect(await position(page)).toBeGreaterThan(frozen);
    await button(page, 'replay').click();
    expect(await position(page)).toBe(0);
    await expect(part(page, 'window')).toBeHidden();
  });

  const SIZES = [
    [558, 600], [640, 600], [700, 600], [768, 600], [899, 600], [900, 480], [942, 480], [942, 600],
    [942, 760], [1038, 480], [1038, 600], [1038, 720], [1038, 760],
  ] as const;

  for (const state of ['open', 'minimized']) {
    test(`fit beside the title, the note, and the Corc menu, with the window ${state}`, async ({ page }) => {
      await openAt(page, 1038);
      if (state === 'minimized') await minimize(page);
      for (const [width, height] of SIZES) {
        await page.setViewportSize({ width, height });
        const label = `${width}×${height}`;
        const bar = (await page.locator('.menubar').boundingBox())!;
        const parts = await page.evaluate(() => {
          const names = ['h1', '[data-testid="corc-btn-pause"]', '[data-testid="corc-btn-replay"]', '.about', '.menu-item'];
          return names.flatMap((name) => {
            const el = document.querySelector(name)!;
            const range = document.createRange();
            range.selectNodeContents(el);
            const { left, right, top, bottom } = (el.matches('button') ? el : range).getBoundingClientRect();
            return right > left ? [{ name, left, right, top, bottom }] : [];
          });
        });
        const inBar = parts.filter((each) => each.top < bar.height);
        expect(inBar.length, label).toBeGreaterThanOrEqual(4);
        for (const [i, each] of inBar.entries()) {
          expect(each.top, `${each.name} at ${label}`).toBeGreaterThanOrEqual(0);
          expect(each.bottom, `${each.name} at ${label}`).toBeLessThanOrEqual(bar.height);
          expect(each.right, `${each.name} at ${label}`).toBeLessThanOrEqual(width);
          const next = inBar[i + 1];
          if (next) expect(next.left - each.right, `after ${each.name} at ${label}`).toBeGreaterThanOrEqual(2);
        }
        for (const name of ['pause', 'replay']) {
          const tall = await button(page, name).evaluate((el) => {
            const { x, y, width: w, height: h } = el.getBoundingClientRect();
            const isHit = (at: number) => document.elementFromPoint(x + w / 2, at) === el;
            return Array.from({ length: 60 }, (_, at) => at).filter((at) => at < y + h + 30 && isHit(at)).length;
          });
          expect(tall, `${name} at ${label}`).toBeGreaterThanOrEqual(28);
        }
      }
    });
  }

  test('a phone keeps all three buttons near the thumb', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 600 });
    await openDemo(page, PHONE_DEMO);
    await expect(page.locator('.tools').getByRole('button')).toHaveText(['Pause', 'Replay', 'Rotate now']);
  });
});

test('Esc and a click elsewhere close the menu, and the window stays minimized', async ({ page }) => {
  await openAt(page, 942);
  await minimize(page);
  for (const close of [() => page.keyboard.press('Escape'), () => page.mouse.click(300, 300)]) {
    await part(page, 'menubar').click();
    await expect(part(page, 'menu-open')).toBeFocused();
    await close();
    await expect(part(page, 'menu-open')).toBeHidden();
    await expect(part(page, 'window')).toBeHidden();
  }
});

test('the minimized desktop fits, at every size', async ({ page }) => {
  await openAt(page, 942);
  await minimize(page);
  for (const [width, height] of [[480, 600], [558, 600], [768, 600], [899, 600], [900, 480], [942, 480], [942, 600], [1038, 600], [1038, 720], [1440, 600]] as const) {
    await page.setViewportSize({ width, height });
    const label = `${width}×${height}`;
    expect(await fitProblems(page), label).toEqual([]);
    const boxes = await page.evaluate(() =>
      ['.about', '.note-line', '.dock', '.dock-label', 'h1'].map((name) => {
        const { left, right, top, bottom } = document.querySelector(name)!.getBoundingClientRect();
        return { name, left, right, top, bottom };
      }),
    );
    for (const [i, a] of boxes.entries()) {
      expect(a.left, `${a.name} at ${label}`).toBeGreaterThanOrEqual(0);
      expect(a.right, `${a.name} at ${label}`).toBeLessThanOrEqual(width);
      expect(a.bottom, `${a.name} at ${label}`).toBeLessThanOrEqual(height);
      for (const b of boxes.slice(i + 1)) {
        const overlap = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        expect(overlap, `${a.name} and ${b.name} at ${label}`).toBe(false);
      }
    }
  }
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('everything works, and nothing moves on its way', async ({ page }) => {
    await openAt(page, 942);
    const moving = () => page.evaluate(() => document.getAnimations().length);
    await part(page, 'minimize').click();
    expect(await moving()).toBe(0);
    await expect(part(page, 'window')).toBeHidden();
    await expect(frog(page)).toBeFocused();
    const start = await box(page, 'frog');
    await page.keyboard.press('ArrowLeft');
    expect(await moving()).toBe(0);
    expect(await box(page, 'frog')).toMatchObject({ x: start.x - 20, y: start.y });
    await page.mouse.move(start.x + 40, start.y + 40);
    await page.mouse.down();
    await page.mouse.move(300, 200, { steps: 3 });
    await page.mouse.up();
    expect(await moving()).toBe(0);
    expect((await box(page, 'frog')).x).toBeLessThan(300);
    await part(page, 'dock').click();
    expect(await moving()).toBe(0);
    await expect(part(page, 'window')).toBeVisible();
    await expect(button(page, 'pause')).toBeVisible();
  });
});
