import { expect, test, type Page } from '@playwright/test';
import {
  DEMO,
  FRAME_HEIGHT,
  PHONE_DEMO,
  RUN_MS,
  banner,
  button,
  fitProblems,
  handoff,
  mark,
  messageRow,
  openDemo,
  openPanel,
  paintSteps,
  pane,
  position,
  recordShifts,
  runTo,
  shiftsSoFar,
  type Scope,
} from './corc-demo';
import { brokenRules, isPrivateDataMissing, privateRules } from '../unit/helpers/private-data';

const FIT_TIMES = [0, 13_000, 19_500, 21_500, 22_500, 26_500, 28_500, 36_500, 45_000];
const FIT_WIDTHS = [278, 320, 339, 340, 360, 390, 430, 600, 639];
const STAGE_MOMENTS = [1_000, 9_000, 33_000, RUN_MS];
const BEFORE_NOTE =
  "An agent’s context fills up as it works. A rotation moves the task to a fresh session.";
const AFTER_NOTE =
  'A rotation hands the task to a fresh session, with an almost empty context.';
const FIRST = 'Use ISO dates in the notes.';
const SECOND = 'The notes will mention the week format.';
const THIRD = 'Leap-year cases fixed. Add a line to the notes.';

test.beforeEach(({}, info) => {
  test.skip(info.project.name !== 'phone', 'the phone demo page');
});

const open = (page: Page) => openDemo(page, PHONE_DEMO);
const note = (page: Page) => page.locator('.note');
const messages = (page: Page) => page.getByTestId('corc-messages');

async function phoneProblems(scope: Scope): Promise<string[]> {
  await scope.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
  const spills = await fitProblems(scope);
  const texts = await scope.evaluate(() => {
    const problems: string[] = [];
    const frame = document.documentElement;
    const sections = ['.toolbar', '.pane', '.messages', '.tools', '.footnote'];
    const boxes = sections.map((name) => document.querySelector(name)!.getBoundingClientRect());
    boxes.forEach((box, index) => {
      const end = boxes[index + 1]?.top ?? frame.clientHeight;
      if (box.bottom > end + 1) problems.push(`${sections[index]} runs into the next part`);
    });
    const isSeen = (el: Element) => {
      const { clipPath, visibility } = getComputedStyle(el);
      return el.getClientRects().length > 0 && clipPath === 'none' && visibility === 'visible';
    };
    const seen = [...document.querySelectorAll('.corc *')].flatMap((el) => {
      const text = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent!.trim());
      if (text.length === 0 || !isSeen(el) || (el.parentElement && !isSeen(el.parentElement))) return [];
      const range = document.createRange();
      range.setStartBefore(text[0]!);
      range.setEndAfter(text.at(-1)!);
      return [{ el, words: el.textContent!, rects: [...range.getClientRects()] }];
    });
    for (const { el, words, rects } of seen) {
      const section = el.closest(sections.join(', '))!.getBoundingClientRect();
      for (const r of rects) {
        const leaves = r.left < section.left || r.right > section.right || r.top < section.top || r.bottom > section.bottom;
        if (leaves) problems.push(`"${words}" leaves its part`);
      }
      if (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1) problems.push(`"${words}" is cut`);
    }
    const overlap = (a: DOMRect, b: DOMRect) =>
      a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2;
    seen.forEach((a, index) => {
      for (const b of seen.slice(index + 1)) {
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        if (a.rects.some((r) => b.rects.some((q) => overlap(r, q)))) {
          problems.push(`"${a.words}" and "${b.words}" overlap`);
        }
      }
    });
    return problems;
  });
  return [...spills, ...texts];
}

test.describe('what the phone page shows', () => {
  test('one pane, not four, and no Rotate button inside it', async ({ page }) => {
    await open(page);
    await expect(pane(page, 'a')).toBeVisible();
    for (const id of ['b', 'c', 'd']) await expect(pane(page, id)).toHaveCount(0);
    await expect(page.getByTestId('corc-rotate-a')).toHaveCount(0);
    const names = ['Corc: Ask me', 'Pause', 'Replay', 'Rotate now'];
    await expect(page.getByRole('button')).toHaveCount(names.length);
    for (const [index, name] of names.entries()) {
      await expect(page.getByRole('button').nth(index)).toHaveAccessibleName(name);
    }
    await expect(pane(page, 'a').getByRole('heading', { level: 2 })).toHaveText('tidy-date-parser');
    await expect(pane(page, 'a').locator('.chip')).toContainText('Claude');
    await expect(page.getByTestId('corc-ctx-a')).toContainText('57%');
    await expect(pane(page, 'a').locator('.usage')).toContainText('42%');
  });

  test('says what it is, points to a larger screen, and stays out of search', async ({ page }) => {
    await open(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Corc · scripted demo');
    await expect(page.locator('.toolbar')).toContainText('recreation of a native Mac app');
    await expect(page.locator('.toolbar')).toContainText('invented');
    await expect(page.locator('.footnote')).toHaveText('Open on a larger screen for the full demo.');
    await expect(page.locator('.footnote')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    if (!isPrivateDataMissing) expect(brokenRules(await page.content(), privateRules('corc'))).toEqual([]);
  });

  test('explains a rotation before it happens, and what changed after it', async ({ page }) => {
    await open(page);
    await expect(note(page)).toHaveText(BEFORE_NOTE);
    await runTo(page, 13_000);
    await expect(note(page)).toHaveText(BEFORE_NOTE);
    await runTo(page, 21_500);
    await expect(note(page)).toBeHidden();
    await expect(handoff(page, 'a')).toBeVisible();
    await runTo(page, 28_500);
    await expect(note(page)).toHaveText(AFTER_NOTE);
    await runTo(page, RUN_MS);
    await expect(note(page)).toHaveText(AFTER_NOTE);
  });
});

test.describe('the other agent', () => {
  test('has a name, and a status that changes with its own work', async ({ page }) => {
    await open(page);
    const heading = messages(page).getByRole('heading', { level: 2 });
    await expect(heading).toHaveText('Another agent · draft-release-notes');
    await expect(messages(page).locator('.word')).toHaveText('Working');
    await expect(messages(page)).toContainText('No messages yet');
    await runTo(page, RUN_MS);
    await expect(messages(page).locator('.word')).toHaveText('Idle');
  });

  test('pauses to take a message, in the color of a waiting agent', async ({ page }) => {
    await open(page);
    const word = messages(page).locator('.word');
    const color = () => word.evaluate((el) => getComputedStyle(el).color);
    await runTo(page, 6_500);
    await expect(messageRow(page, FIRST).locator('.state')).toHaveText('Waiting');
    const waitingColor = await messageRow(page, FIRST)
      .locator('.state')
      .evaluate((el) => getComputedStyle(el).color);
    await runTo(page, 7_300);
    await expect(messageRow(page, FIRST).locator('.state')).toHaveText('Delivered');
    await expect(word).toHaveText('Waiting');
    expect(await color()).toBe(waitingColor);
    await runTo(page, 8_000);
    await expect(word).toHaveText('Working');
  });

  test('trades messages with this one, and waits while it rotates', async ({ page }) => {
    await open(page);
    const reads = async (body: string, sender: string, state: string) => {
      await expect(messageRow(page, body).locator('.sender')).toHaveText(sender);
      await expect(messageRow(page, body).locator('.state')).toHaveText(state);
    };
    await runTo(page, 6_500);
    await reads(FIRST, 'tidy-date-parser', 'Waiting');
    await expect(messageRow(page, FIRST)).toHaveAttribute('data-direction', 'sent');
    await runTo(page, 10_000);
    await reads(FIRST, 'tidy-date-parser', 'Confirmed');
    await runTo(page, 21_600);
    await reads(SECOND, 'draft-release-notes', 'Waiting · rotation in progress');
    await expect(messageRow(page, SECOND)).toHaveAttribute('data-direction', 'received');
    await runTo(page, 31_500);
    await reads(SECOND, 'draft-release-notes', 'Confirmed');
    await runTo(page, 38_500);
    await reads(THIRD, 'tidy-date-parser', 'Confirmed');
    await expect(messages(page).getByRole('listitem')).toHaveCount(2);
  });
});

test.describe('the message list', () => {
  test('has nothing to read out until the first message', async ({ page }) => {
    await open(page);
    const list = page.getByRole('list', { name: 'Messages' });
    await expect(list).toHaveCount(0);
    await runTo(page, 6_500);
    await expect(list).toHaveCount(1);
    await expect(list.getByRole('listitem')).toHaveCount(1);
  });

  test('a message slides in once and keeps its node when the next one comes', async ({ page }) => {
    await open(page);
    await messages(page).evaluate((node) => {
      const slidIn: string[] = [];
      Object.assign(window, { slidIn });
      node.addEventListener('animationstart', (event) => {
        slidIn.push((event.target as Element).querySelector('.text')!.textContent!);
      });
    });
    await runTo(page, 31_500);
    await messageRow(page, SECOND).evaluate((node) => Object.assign(node, { isSame: true }));
    await runTo(page, 36_500);
    await expect(messages(page).getByRole('listitem')).toHaveCount(2);
    await expect(messageRow(page, THIRD)).toBeInViewport({ ratio: 1 });
    const isSame = await messageRow(page, SECOND).evaluate(
      (node) => (node as unknown as { isSame?: boolean }).isSame,
    );
    expect(isSame).toBe(true);
    const slidIn = () => page.evaluate(() => (window as unknown as { slidIn: string[] }).slidIn);
    await expect.poll(slidIn).toEqual([FIRST, SECOND, THIRD]);
  });
});

test('the newest message shows whole at once, before the browser reports any size change', async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  });
  await open(page);
  await runTo(page, 36_500);
  expect(await phoneProblems(page)).toEqual([]);
  await expect(messageRow(page, THIRD)).toBeInViewport({ ratio: 1 });
});

test.describe('controls', () => {
  test('tap Rotate now: a handoff card, then "Rotated." and ↻ 1', async ({ page }) => {
    await open(page);
    await runTo(page, 3_000);
    await button(page, 'rotate').tap();
    await expect(banner(page, 'a')).toHaveText('Rotating when the agent pauses.');
    await expect(button(page, 'rotate')).toHaveAttribute('aria-disabled', 'true');
    await page.clock.runFor(1_000);
    await expect(handoff(page, 'a')).toBeVisible();
    await expect(banner(page, 'a')).toHaveText('Writing a handoff…');
    await page.clock.runFor(4_500);
    await expect(handoff(page, 'a')).toBeVisible();
    await page.clock.runFor(1_500);
    await expect(handoff(page, 'a')).toBeHidden();
    await expect(banner(page, 'a')).toHaveText('Rotated.');
    await expect(mark(page, 'a')).toHaveText('↻ 1');
    await expect(page.getByTestId('corc-ctx-a').locator('.value')).toHaveText('4%');
    await expect(button(page, 'rotate')).toHaveAttribute('aria-disabled', 'false');
  });

  test('two quick taps on Rotate now rotate once', async ({ page }) => {
    await open(page);
    await runTo(page, 3_000);
    const { x, y } = (await button(page, 'rotate').boundingBox())!;
    await page.touchscreen.tap(x + 20, y + 20);
    await page.touchscreen.tap(x + 20, y + 20);
    await expect(banner(page, 'a')).toHaveText('Rotating when the agent pauses.');
    await runTo(page, RUN_MS);
    await expect(mark(page, 'a')).toHaveText('↻ 1');
  });

  test('Rotate now always acts on the pane in view, also when the hidden one is fuller', async ({
    page,
  }) => {
    await open(page);
    await runTo(page, RUN_MS);
    await expect(mark(page, 'a')).toHaveText('↻ 1');
    await button(page, 'rotate').tap();
    await expect(banner(page, 'a')).toHaveText('Writing a handoff…');
    await expect(handoff(page, 'a')).toContainText('Handoff from session 2 to session 3');
    await page.clock.runFor(16_000);
    await expect(mark(page, 'a')).toHaveText('↻ 2');
    await expect(pane(page, 'a').locator('.lines')).toContainText('Ready for a new task');
    await expect(button(page, 'pause')).toHaveText('Play');
  });

  test('a tap on Rotate now during the prompt approves it', async ({ page }) => {
    await open(page);
    await runTo(page, 13_000);
    await expect(banner(page, 'a')).toHaveText('Context 85% full. Rotate it to a fresh session now?');
    await button(page, 'rotate').tap();
    await expect(banner(page, 'a')).toHaveText('Rotating when the agent pauses.');
    await runTo(page, RUN_MS);
    await expect(mark(page, 'a')).toHaveText('↻ 1');
  });

  test('without a tap, the script approves the prompt and names every step', async ({ page }) => {
    await open(page);
    const steps = [
      { ms: 13_000, text: 'Context 85% full. Rotate it to a fresh session now?' },
      { ms: 19_500, text: 'Approved. Rotating when the agent pauses.' },
      { ms: 21_500, text: 'Writing a handoff…' },
      { ms: 23_500, text: 'Starting a fresh session…' },
      { ms: 25_000, text: 'Fresh session is reading the handoff…' },
      { ms: 26_500, text: 'Switching to the fresh session…' },
      { ms: 28_500, text: 'Rotated.' },
    ];
    for (const { ms, text } of steps) {
      await runTo(page, ms);
      await expect(banner(page, 'a')).toHaveText(text);
    }
  });

  test('Pause stops time, and Replay starts the story again', async ({ page }) => {
    await open(page);
    await runTo(page, 8_000);
    await button(page, 'pause').tap();
    await expect(button(page, 'pause')).toHaveText('Play');
    const frozen = await position(page);
    await page.clock.runFor(5_000);
    expect(await position(page)).toBe(frozen);
    await button(page, 'replay').tap();
    expect(await position(page)).toBe(0);
    await expect(button(page, 'pause')).toHaveText('Pause');
    await expect(page.getByTestId('corc-ctx-a')).toContainText('57%');
  });

  test('every button is at least 44px tall and wide, on the narrowest phone too', async ({
    page,
  }) => {
    await open(page);
    for (const width of [278, 390]) {
      await page.setViewportSize({ width, height: FRAME_HEIGHT });
      for (const name of ['pause', 'replay', 'rotate']) {
        const box = (await button(page, name).boundingBox())!;
        expect(box.width, `${name} at ${width}px`).toBeGreaterThanOrEqual(44);
        expect(box.height, `${name} at ${width}px`).toBeGreaterThanOrEqual(44);
      }
    }
  });
});

test.describe('fit', () => {
  for (const width of FIT_WIDTHS) {
    test(`nothing scrolls, gets cut or overlaps at ${width}px in any phase`, async ({ page }) => {
      await page.setViewportSize({ width, height: FRAME_HEIGHT });
      await open(page);
      for (const ms of FIT_TIMES) {
        await runTo(page, ms);
        expect(await phoneProblems(page), `${width}px at ${ms} ms`).toEqual([]);
      }
    });
  }

  test('all four handoffs show whole at every width', async ({ page }) => {
    await open(page);
    const seen = new Set<string>();
    for (const ms of STAGE_MOMENTS) {
      await button(page, 'replay').tap();
      await runTo(page, ms);
      await button(page, 'rotate').tap();
      await page.clock.runFor(1_000);
      await expect(handoff(page, 'a')).toBeVisible();
      seen.add((await handoff(page, 'a').textContent())!);
      for (const width of FIT_WIDTHS) {
        await page.setViewportSize({ width, height: FRAME_HEIGHT });
        expect(await phoneProblems(page), `handoff at ${ms} ms, ${width}px`).toEqual([]);
      }
    }
    expect(seen.size).toBe(STAGE_MOMENTS.length);
  });

  test('terminal text is 14px or more from a 320px frame up', async ({ page }) => {
    await open(page);
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({ width, height: FRAME_HEIGHT });
      const size = await pane(page, 'a')
        .locator('.line')
        .first()
        .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      expect(size, `${width}px`).toBeGreaterThanOrEqual(14);
    }
  });

  test('the title row has a 48px square for the avatar, clear of the text', async ({ page }) => {
    await open(page);
    for (const width of [278, 320, 390]) {
      await page.setViewportSize({ width, height: FRAME_HEIGHT });
      const row = (await page.locator('.toolbar').boundingBox())!;
      const square = (await page.getByTestId('corc-avatar-slot').boundingBox())!;
      const textRight = await page.locator('.toolbar > :first-child').evaluate((text) => {
        const range = document.createRange();
        range.selectNodeContents(text);
        return Math.max(...[...range.getClientRects()].map((r) => r.right));
      });
      expect(square, `${width}px`).toMatchObject({ width: 48, height: 48 });
      expect(square.x - textRight, `${width}px`).toBeGreaterThanOrEqual(8);
      expect(square.x + square.width, `${width}px`).toBeLessThanOrEqual(row.x + row.width - 10);
      expect(square.y, `${width}px`).toBeGreaterThanOrEqual(row.y);
      expect(square.y + 48, `${width}px`).toBeLessThanOrEqual(row.y + row.height);
    }
  });

  test('a full run never shifts the layout', async ({ page }) => {
    await recordShifts(page);
    await open(page);
    await paintSteps(page, RUN_MS);
    await button(page, 'rotate').tap();
    await page.waitForTimeout(600);
    await paintSteps(page, 16_000);
    expect(await shiftsSoFar(page)).toEqual([]);
  });
});

test.describe('on the project page', () => {
  test('the panel loads the phone page and never the desktop page', async ({ page }) => {
    const { requests } = await openPanel(page, PHONE_DEMO);
    expect(requests).toContain(PHONE_DEMO);
    expect(requests).not.toContain(DEMO);
    await expect(page.locator('.demo-panel iframe:visible')).toHaveCount(1);
  });

  test('the demo fits the real panel in every phase', async ({ page }) => {
    const { frame } = await openPanel(page, PHONE_DEMO);
    for (const ms of FIT_TIMES) {
      await runTo(page, ms, frame);
      expect(await phoneProblems(frame), `at ${ms} ms`).toEqual([]);
    }
  });
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('opens on the finished story, and the page still explains it', async ({ page }) => {
    await open(page);
    expect(await position(page)).toBe(RUN_MS);
    await expect(mark(page, 'a')).toHaveText('↻ 1');
    await expect(note(page)).toHaveText(AFTER_NOTE);
    await expect(messageRow(page, THIRD)).toBeInViewport({ ratio: 1 });
    expect(await phoneProblems(page)).toEqual([]);
    const duration = await page
      .getByTestId('corc-ctx-a')
      .locator('.fill')
      .evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(duration).toBe('0s');
  });

  test('a replay moves nothing by layout, and slides nothing', async ({ page }) => {
    await recordShifts(page);
    await open(page);
    await page.evaluate(() => {
      const moved: string[] = [];
      Object.assign(window, { moved });
      for (const type of ['animationstart', 'transitionrun']) {
        document.addEventListener(type, (event) => moved.push((event.target as Element).className));
      }
    });
    await button(page, 'replay').tap();
    await page.waitForTimeout(600);
    await paintSteps(page, RUN_MS);
    await expect(messageRow(page, THIRD)).toBeVisible();
    expect(await shiftsSoFar(page)).toEqual([]);
    expect(await page.evaluate(() => (window as unknown as { moved: string[] }).moved)).toEqual([]);
  });
});

test('without JavaScript a short summary shows', async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    baseURL,
    viewport: { width: 348, height: FRAME_HEIGHT },
  });
  const page = await context.newPage();
  await page.goto(PHONE_DEMO);
  await expect(page.locator('.no-script')).toContainText('rotates to a fresh session with a handoff');
  await expect(page.locator('.no-script')).toBeInViewport({ ratio: 1 });
  await context.close();
});

test('a full run logs no console errors or page errors', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') problems.push(message.text());
  });
  page.on('pageerror', (error) => problems.push(error.message));
  await open(page);
  await runTo(page, 24_500);
  await button(page, 'pause').tap();
  await button(page, 'pause').tap();
  await runTo(page, RUN_MS);
  await button(page, 'rotate').tap();
  await page.clock.runFor(8_000);
  await button(page, 'replay').tap();
  await page.clock.runFor(2_000);
  expect(problems).toEqual([]);
});
