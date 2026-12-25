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
} from './corc-demo';
import { brokenRules, isPrivateDataMissing, privateRules } from '../unit/helpers/private-data';

const FIT_TIMES = [0, 13_000, 21_500, 26_500, 34_500, 45_000];
const FIT_WIDTHS = [480, 560, 650, 700, 768, 900, 960, 1024, 1038, 1440];
const HANDOFF_WIDTHS = [480, 560, 650, 700, 768, 900, 960, 1024, 1038, 1440];

test.beforeEach(({}, info) => {
  test.skip(!['laptop', 'desktop'].includes(info.project.name), 'the desktop demo page');
});

test.describe('what the grid shows', () => {
  test('four panes: two Claude, two Codex, each with a context meter and a usage bar', async ({
    page,
  }) => {
    await openDemo(page);
    await expect(page.getByTestId('corc-grid').locator('[data-testid^="corc-pane-"]')).toHaveCount(4);
    const expected = [
      { id: 'a', provider: 'Claude', label: 'tidy-date-parser', ctx: '57%', usage: '42%', reset: '2h 10m' },
      { id: 'b', provider: 'Codex', label: 'write-parser-tests', ctx: '31%', usage: '35%', reset: '1h 35m' },
      { id: 'c', provider: 'Claude', label: 'draft-release-notes', ctx: '38%', usage: '20%', reset: '3h 20m' },
      { id: 'd', provider: 'Codex', label: 'review-csv-import', ctx: '44%', usage: '35%', reset: '1h 35m' },
    ];
    for (const { id, provider, label, ctx, usage, reset } of expected) {
      await expect(pane(page, id).getByRole('heading', { level: 2 })).toHaveText(label);
      await expect(pane(page, id).locator('.chip')).toContainText(provider);
      await expect(page.getByTestId(`corc-ctx-${id}`)).toContainText(ctx);
      await expect(pane(page, id).locator('.usage .value')).toHaveText(usage);
      await expect(pane(page, id).locator('.usage .reset')).toHaveText(`resets in ${reset}`);
      await expect(pane(page, id).locator('.usage')).toHaveAttribute(
        'title',
        new RegExp(`^${provider} · \\w+: ${usage} of the 5-hour limit used\\. Resets in ${reset}\\.$`),
      );
      await expect(pane(page, id).locator('.word')).toHaveText('Working');
      expect(await pane(page, id).locator('.line:not(:empty)').count()).toBeGreaterThan(1);
    }
  });

  test('Codex panes have no Rotate button, no ↻ mark, no banner and no handoff card', async ({
    page,
  }) => {
    await openDemo(page);
    for (const ms of [0, 13_000, 21_500, 28_500]) {
      await runTo(page, ms);
      for (const id of ['b', 'd']) {
        await expect(page.getByTestId(`corc-rotate-${id}`)).toHaveCount(0);
        await expect(handoff(page, id)).toHaveCount(0);
        await expect(banner(page, id)).toHaveCount(0);
        await expect(pane(page, id).getByRole('button')).toHaveCount(0);
        await expect(pane(page, id)).not.toContainText('↻');
      }
    }
  });

  test('says it is a scripted recreation, and names nothing that is not public', async ({ page }) => {
    await openDemo(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Corc · scripted demo');
    await expect(page.locator('.about')).toContainText('recreation of a native Mac app');
    await expect(page.locator('.about')).toContainText('invented');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    if (!isPrivateDataMissing) expect(brokenRules(await page.content(), privateRules('corc'))).toEqual([]);
  });

  test('the usage bar warns at 78%, only in the pane on that account', async ({ page }) => {
    await openDemo(page);
    await expect(pane(page, 'a').locator('.usage')).toHaveAttribute('data-tint', 'normal');
    await runTo(page, 10_000);
    await expect(pane(page, 'a').locator('.usage')).toContainText('78%');
    await expect(pane(page, 'a').locator('.usage')).toHaveAttribute('data-tint', 'warning');
    await expect(pane(page, 'c').locator('.usage')).toHaveAttribute('data-tint', 'normal');
  });
});

test.describe('the scripted story', () => {
  test('asks first, then shows the approval', async ({ page }) => {
    await openDemo(page);
    await runTo(page, 11_000);
    await expect(banner(page, 'a')).toBeHidden();
    await runTo(page, 13_000);
    await expect(banner(page, 'a')).toHaveText('Context 85% full. Rotate it to a fresh session now?');
    await expect(page.getByTestId('corc-ctx-a')).toContainText('85%');
    await runTo(page, 18_300);
    await expect(banner(page, 'a')).toHaveText('Context 85% full. Rotate it to a fresh session now?');
    await runTo(page, 19_500);
    await expect(banner(page, 'a')).toHaveText('Approved. Rotating when the agent pauses.');
  });

  test('writes a handoff, then a fresh session carries on', async ({ page }) => {
    await openDemo(page);
    await expect(handoff(page, 'a')).toBeHidden();
    await expect(mark(page, 'a')).toBeHidden();
    await runTo(page, 21_500);
    await expect(handoff(page, 'a')).toBeVisible();
    await expect(banner(page, 'a')).toHaveText('Writing a handoff…');
    for (const field of ['Goal:', 'Done:', 'Next:', 'Open question:']) {
      await expect(handoff(page, 'a')).toContainText(field);
    }
    await expect(pane(page, 'a').locator('.lines')).toBeHidden();

    await runTo(page, 26_500);
    await expect(handoff(page, 'a')).toBeHidden();
    await expect(pane(page, 'a').locator('.lines')).toContainText('Resumed from handoff · session 2');

    await runTo(page, 28_500);
    await expect(banner(page, 'a')).toHaveText('Rotated.');
    await expect(mark(page, 'a')).toHaveText('↻ 1');
    await expect(mark(page, 'a')).toHaveAccessibleName('Rotated once');
    await expect(page.getByTestId('corc-ctx-a').locator('.value')).toHaveText(/^\d%$/);
    await expect(pane(page, 'a').locator('.elapsed')).toHaveText(/^\ds$/);
    await runTo(page, 38_500);
    await expect(banner(page, 'a')).toBeHidden();
  });

  test('messages pass between Claude panes only, and wait during a rotation', async ({ page }) => {
    await openDemo(page);
    await expect(page.getByTestId('corc-messages')).toContainText('No messages yet');
    const reads = async (body: string, status: string) =>
      expect(messageRow(page, body).locator('.state')).toHaveText(status);
    const second = 'The notes will mention the week format.';
    const third = 'Leap-year cases fixed. Add a line to the notes.';

    await runTo(page, 6_500);
    await reads('Use ISO dates in the notes.', 'Waiting');
    await runTo(page, 21_600);
    await reads(second, 'Waiting · rotation in progress');
    await expect(messageRow(page, second).locator('.route')).toHaveText(
      'draft-release-notes → tidy-date-parser',
    );
    await runTo(page, 31_500);
    await reads(second, 'Confirmed');
    await runTo(page, 36_500);
    await reads(third, 'Delivered');
    await runTo(page, 38_500);
    await reads(third, 'Confirmed');

    const strip = page.getByTestId('corc-messages');
    await expect(strip.getByRole('listitem')).toHaveCount(2);
    await expect(strip).not.toContainText('write-parser-tests');
    await expect(strip).not.toContainText('review-csv-import');
  });
});

test.describe('a rotation that the visitor starts', () => {
  const lines = (page: Page, id: string) => pane(page, id).locator('.lines');

  async function expectAtRest(page: Page) {
    await expect(button(page, 'pause')).toHaveText('Play');
    for (const id of ['a', 'b', 'c', 'd']) {
      await expect(pane(page, id).locator('.word')).toHaveText('Idle');
      await expect(pane(page, id)).toHaveAttribute('data-attention', 'none');
    }
    for (const id of ['a', 'c']) {
      await expect(banner(page, id)).toBeHidden();
      await expect(handoff(page, id)).toBeHidden();
    }
  }

  test('the last handoff of pane c, after two rotations, fits and has nothing left to do', async ({
    page,
  }) => {
    await openDemo(page);
    await runTo(page, RUN_MS);
    await page.getByTestId('corc-rotate-c').click();
    await page.clock.runFor(11_000);
    await expect(lines(page, 'c')).toContainText('Draft ready for review');
    await page.clock.runFor(10_000);
    await expectAtRest(page);
    await page.getByTestId('corc-rotate-c').click();
    await page.clock.runFor(1_000);
    await expect(handoff(page, 'c')).toBeVisible();
    await expect(handoff(page, 'c')).toContainText('Nothing left. Ready for review.');
    await expect(handoff(page, 'c')).not.toContainText('Read the draft');
    for (const width of HANDOFF_WIDTHS) {
      await page.setViewportSize({ width, height: FRAME_HEIGHT });
      expect(await fitProblems(page), `${width}px`).toEqual([]);
    }
  });

  test('at the end: hands over finished work, and comes to rest', async ({ page }) => {
    await openDemo(page);
    await runTo(page, RUN_MS);
    await expectAtRest(page);
    await page.getByTestId('corc-rotate-c').click();
    await expect(banner(page, 'c')).toHaveText('Writing a handoff…');
    await expect(pane(page, 'c').locator('.word')).toHaveText('Working');
    await expect(handoff(page, 'c')).toContainText('Drafted the Fixes and Upgrade sections.');
    await expect(handoff(page, 'c')).not.toContainText('Write the upgrade section');
    await page.clock.runFor(11_000);
    await expect(lines(page, 'c')).toContainText('Draft ready for review');
    await page.clock.runFor(10_000);
    await expectAtRest(page);
    await expect(mark(page, 'c')).toHaveText('↻ 1');
  });

  test('at 3 s: the fresh session picks up the task and finishes it', async ({ page }) => {
    await openDemo(page);
    await runTo(page, 3_000);
    await page.getByTestId('corc-rotate-a').click();
    await page.clock.runFor(1_000);
    await expect(handoff(page, 'a')).toContainText('Add the ISO week format');
    await page.clock.runFor(7_000);
    await expect(lines(page, 'a')).toContainText('Reading the handoff');
    await runTo(page, 18_000);
    await expect(lines(page, 'a')).toContainText('14 passed, 0 failed');
    await runTo(page, RUN_MS);
    await expect(lines(page, 'a').getByText('Reading the handoff')).toHaveCount(1);
    await expectAtRest(page);
  });

  test('both panes at once: two stories, both come to rest', async ({ page }) => {
    await openDemo(page);
    await runTo(page, 24_500);
    await page.getByTestId('corc-rotate-c').click();
    await expect(handoff(page, 'a')).toBeVisible();
    await page.clock.runFor(1_000);
    await expect(handoff(page, 'c')).toBeVisible();
    await runTo(page, RUN_MS);
    await expectAtRest(page);
    await expect(mark(page, 'a')).toHaveText('↻ 1');
    await expect(mark(page, 'c')).toHaveText('↻ 1');
  });
});

test.describe('controls', () => {
  test('Pause freezes time, and Replay returns to the start', async ({ page }) => {
    await openDemo(page);
    await runTo(page, 8_000);
    await button(page, 'pause').click();
    await expect(button(page, 'pause')).toHaveText('Play');
    const frozen = await position(page);
    await page.clock.runFor(5_000);
    expect(await position(page)).toBe(frozen);
    await button(page, 'pause').click();
    await expect(button(page, 'pause')).toHaveText('Pause');
    await page.clock.runFor(1_000);
    expect(await position(page)).toBeGreaterThan(frozen);

    await button(page, 'replay').click();
    expect(await position(page)).toBe(0);
    await expect(page.getByTestId('corc-ctx-a')).toContainText('57%');
  });

  test('Play starts the story again once it has ended', async ({ page }) => {
    await openDemo(page);
    await runTo(page, RUN_MS);
    expect(await position(page)).toBe(RUN_MS);
    await expect(button(page, 'pause')).toHaveText('Play');
    await button(page, 'pause').click();
    expect(await position(page)).toBe(0);
    await expect(button(page, 'pause')).toHaveText('Pause');
  });

  test('Rotate now at 3 s starts the rotation at once', async ({ page }) => {
    await openDemo(page);
    await runTo(page, 3_000);
    await button(page, 'rotate').click();
    await expect(banner(page, 'a')).toHaveText('Rotating when the agent pauses.');
    await expect(button(page, 'rotate')).toHaveAttribute('aria-disabled', 'true');
    await page.clock.runFor(7_000);
    await expect(mark(page, 'a')).toHaveText('↻ 1');
    await expect(button(page, 'rotate')).not.toHaveAttribute('aria-disabled', 'true');
  });

  test("a click on pane a's Rotate during the prompt approves that rotation", async ({ page }) => {
    await openDemo(page);
    await runTo(page, 13_000);
    await page.getByTestId('corc-rotate-a').click();
    await expect(banner(page, 'a')).toHaveText('Rotating when the agent pauses.');
    await runTo(page, RUN_MS);
    await expect(mark(page, 'a')).toHaveText('↻ 1');
  });

  test('a double click on Rotate now rotates pane a once and leaves pane c alone', async ({
    page,
  }) => {
    await openDemo(page);
    await runTo(page, 3_000);
    await button(page, 'rotate').dblclick();
    await runTo(page, 12_000);
    await expect(mark(page, 'a')).toHaveText('↻ 1');
    await expect(mark(page, 'c')).toBeHidden();
    await runTo(page, RUN_MS);
    await expect(mark(page, 'a')).toHaveText('↻ 1');
    await expect(mark(page, 'c')).toBeHidden();
  });

  test('a hidden tab pauses the story and resumes from the same moment', async ({ page }) => {
    await openDemo(page);
    await runTo(page, 5_000);
    const setHidden = (hidden: boolean) =>
      page.evaluate((value) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => value });
        document.dispatchEvent(new Event('visibilitychange'));
      }, hidden);
    await setHidden(true);
    await page.clock.runFor(20_000);
    await setHidden(false);
    expect(await position(page)).toBeLessThan(5_200);
    await page.clock.runFor(1_000);
    expect(await position(page)).toBeGreaterThan(5_500);
  });
});

test.describe('keyboard and screen reader', () => {
  test('Tab reaches every control in order', async ({ page }) => {
    await openDemo(page);
    const order: (string | null)[] = [];
    for (let i = 0; i < 9; i += 1) {
      await page.keyboard.press('Tab');
      const { name, outline } = await page.evaluate(() => ({
        name: document.activeElement!.getAttribute('data-testid'),
        outline: getComputedStyle(document.activeElement!).outlineStyle,
      }));
      order.push(name);
      if (name) expect(outline, `focus ring of ${name}`).toBe('solid');
    }
    const frog = (await page.getByTestId('corc-frog').count()) > 0 ? ['corc-frog'] : [];
    expect(order.slice(0, 8 + frog.length)).toEqual([
      'corc-btn-pause',
      'corc-btn-replay',
      'corc-menubar',
      'corc-minimize',
      'corc-btn-rotate',
      'corc-rotate-a',
      'corc-rotate-c',
      'corc-dock',
      ...frog,
    ]);
  });

  test('Space toggles Pause and never scrolls the page', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 320 });
    await openDemo(page);
    await button(page, 'pause').focus();
    await page.keyboard.press('Space');
    await expect(button(page, 'pause')).toHaveText('Play');
    await page.keyboard.press('Space');
    await expect(button(page, 'pause')).toHaveText('Pause');
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test('focus stays on the Rotate button for the whole rotation', async ({ page }) => {
    await openDemo(page);
    await runTo(page, 3_000);
    await page.getByTestId('corc-rotate-a').focus();
    await page.keyboard.press('Enter');
    const focused = () =>
      page.evaluate(() => document.activeElement?.closest('[data-testid^="corc-pane-"]')?.getAttribute('data-testid'));
    for (let i = 0; i < 6; i += 1) {
      await page.clock.runFor(1_000);
      expect(await focused()).toBe('corc-pane-a');
    }
    await expect(mark(page, 'a')).toHaveText('↻ 1');
  });

  test('the live region speaks at the prompt, the start and the end, for each rotation', async ({ page }) => {
    await openDemo(page);
    const live = page.getByTestId('corc-live');
    await expect(live).toHaveAttribute('role', 'status');
    await expect(live).toHaveAttribute('aria-live', 'polite');
    await expect(live).toHaveText('');
    await live.evaluate((node) => {
      const heard: string[] = [];
      Object.assign(window, { heard });
      new MutationObserver(() => heard.push(node.textContent ?? '')).observe(node, {
        childList: true,
        characterData: true,
        subtree: true,
      });
    });
    for (let ms = 1_000; ms <= RUN_MS; ms += 1_000) await runTo(page, ms);
    await page.getByTestId('corc-rotate-c').click();
    for (let i = 0; i < 16; i += 1) await page.clock.runFor(1_000);
    const heard = await page.evaluate(() => (window as unknown as { heard: string[] }).heard);
    expect(heard).toEqual([
      'tidy-date-parser: Context 85% full. Rotate it to a fresh session now?',
      'tidy-date-parser: Approved. Rotating when the agent pauses.',
      'tidy-date-parser: Rotated.',
      'draft-release-notes: Writing a handoff…',
      'draft-release-notes: Rotated.',
    ]);
  });
});

test.describe('fit', () => {
  for (const width of FIT_WIDTHS) {
    test(`nothing scrolls or gets cut at ${width}px in any phase`, async ({ page }) => {
      await page.setViewportSize({ width, height: FRAME_HEIGHT });
      await openDemo(page);
      for (const ms of [...FIT_TIMES, 19_500].sort((x, y) => x - y)) {
        await runTo(page, ms);
        expect(await fitProblems(page), `${width}px at ${ms} ms`).toEqual([]);
      }
    });
  }

  test('every handoff text fits, at the widths where cells change layout', async ({
    page,
  }) => {
    await openDemo(page);
    const moments = { a: [1_000, 9_000, 33_000, RUN_MS], c: [1_000, 9_000, 29_500, RUN_MS] };
    for (const [id, times] of Object.entries(moments)) {
      const seen = new Set<string>();
      for (const ms of times) {
        await button(page, 'replay').click();
        await runTo(page, ms);
        await page.getByTestId(`corc-rotate-${id}`).click();
        await page.clock.runFor(1_000);
        await expect(handoff(page, id)).toBeVisible();
        seen.add((await handoff(page, id).textContent())!);
        for (const width of HANDOFF_WIDTHS) {
          await page.setViewportSize({ width, height: FRAME_HEIGHT });
          expect(await fitProblems(page), `pane ${id} at ${ms} ms, ${width}px`).toEqual([]);
        }
      }
      expect(seen.size, `pane ${id} shows four different handoffs`).toBe(4);
    }
  });

  test('the desktop says what the demo is, and what a rotation is where there is room', async ({
    page,
  }) => {
    await openDemo(page);
    const about = page.locator('.about');
    const note = page.locator('.note-line');
    const sizes = [[557, 600], [558, 600], [762, 600], [899, 600], [900, 600], [942, 600], [1038, 600], [1440, 600], [942, 480]];
    for (const [width, height] of sizes as [number, number][]) {
      const label = `${width}×${height}`;
      await page.setViewportSize({ width, height });
      await expect(about).toHaveText('A web recreation of a native Mac app. Scripted, with invented data.');
      await expect(note).toBeVisible({ visible: width >= 900 && height >= 600 });
      expect(await fitProblems(page), label).toEqual([]);
      const isClear = await about.evaluate((el) => {
        const rectsOf = (node: Element) => {
          const range = document.createRange();
          range.selectNodeContents(node);
          return [...range.getClientRects()];
        };
        const others = rectsOf(document.querySelector('h1')!);
        return rectsOf(el).every(({ left, right, top, bottom }) => {
          const hit = [left + 1, right - 1].map((x) => document.elementFromPoint(x, (top + bottom) / 2));
          const isOnTitle = others.some((r) => left < r.right + 8 && r.left < right && top < r.bottom && r.top < bottom);
          const isInFrame = left >= 0 && right <= document.documentElement.clientWidth;
          return isInFrame && !isOnTitle && hit.every((each) => each === el);
        });
      });
      expect(isClear, label).toBe(true);
    }
    await page.setViewportSize({ width: 942, height: 600 });
    await expect(note).toHaveText(
      "An agent’s context fills up as it works. A rotation moves the task to a fresh session. Click Corc to ask a question.",
    );
  });

  test("at the panel's full width, each pane shows its name and its account whole", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1038, height: FRAME_HEIGHT });
    await openDemo(page);
    for (let round = 0; round < 2; round += 1) {
      for (const id of ['a', 'c']) await page.getByTestId(`corc-rotate-${id}`).click();
      await page.clock.runFor(9_000);
    }
    const accounts = { a: 'Claude · Personal', b: 'Codex · Personal', c: 'Claude · Work', d: 'Codex · Personal' };
    for (const [id, account] of Object.entries(accounts)) {
      await expect(pane(page, id).locator('.chip')).toHaveText(account, { useInnerText: true });
      const hidden = await pane(page, id)
        .locator('.label')
        .evaluate((el) => el.scrollWidth - el.clientWidth);
      expect(hidden, `label of pane ${id}`).toBe(0);
    }
    await expect(mark(page, 'c')).toHaveText('↻ 2');
  });

  test('where the status word does not fit, each status has its own dot shape', async ({ page }) => {
    await page.setViewportSize({ width: 560, height: FRAME_HEIGHT });
    await openDemo(page);
    const shape = (id: string) =>
      pane(page, id)
        .locator('.dot')
        .evaluate((el) => {
          const { borderRadius, borderTopWidth, transform } = getComputedStyle(el);
          return [borderRadius, borderTopWidth, transform].join(' ');
        });
    await runTo(page, 4_800);
    await expect(pane(page, 'b')).toHaveAttribute('data-status', 'waiting');
    const [working, waiting] = [await shape('a'), await shape('b')];
    await runTo(page, RUN_MS);
    const idle = await shape('b');
    expect(new Set([working, waiting, idle]).size).toBe(3);
  });

  test('a full run never shifts the layout', async ({ page }) => {
    await recordShifts(page);
    await openDemo(page);
    await paintSteps(page, RUN_MS);
    await page.getByTestId('corc-rotate-c').click();
    await page.waitForTimeout(600);
    await paintSteps(page, 16_000);
    expect(await shiftsSoFar(page)).toEqual([]);
  });
});

test.describe('on a touch screen, such as a phone held sideways', () => {
  const WIDTHS = [480, 625, 667, 844, 932, 1024, 1440];
  const NAMES = [
    'corc-minimize',
    'corc-btn-pause',
    'corc-btn-replay',
    'corc-btn-rotate',
    'corc-rotate-a',
    'corc-rotate-c',
    'corc-frog',
  ];
  const DESKTOP_NAMES = [
    'corc-btn-pause',
    'corc-btn-replay',
    'corc-menubar',
    'corc-dock',
    'corc-dock-window',
    'corc-frog',
  ];

  const boxes = (page: Page) =>
    page.evaluate(() =>
      [...document.querySelectorAll('.corc, .corc *')].map((el) => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return [el.className, x, y, width, height].join(' ');
      }),
    );

  const hitArea = (page: Page, name: string) =>
    page.getByTestId(name).evaluate((button) => {
      const box = button.getBoundingClientRect();
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      const reach = (dx: number, dy: number) => {
        let steps = 0;
        while (document.elementFromPoint(x + dx * (steps + 1), y + dy * (steps + 1)) === button) steps += 1;
        return steps;
      };
      return { width: reach(-1, 0) + reach(1, 0) + 1, height: reach(0, -1) + reach(0, 1) + 1 };
    });

  async function expectTapSizes(page: Page, names: string[], when: string) {
    for (const name of names) {
      if (name === 'corc-frog' && (await page.getByTestId(name).count()) === 0) continue;
      const area = await hitArea(page, name);
      expect(area.width, `${name}, width, ${when}`).toBeGreaterThanOrEqual(44);
      expect(area.height, `${name}, height, ${when}`).toBeGreaterThanOrEqual(44);
    }
  }

  test('every button has a 44px hit area, and the layout stays the same', async ({
    page,
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({ baseURL, hasTouch: true });
    const touch = await context.newPage();
    await openDemo(page);
    await openDemo(touch);
    expect(await touch.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(false);
    for (const width of WIDTHS) {
      for (const each of [page, touch]) await each.setViewportSize({ width, height: FRAME_HEIGHT });
      await expect.poll(async () => (await boxes(touch)).join() === (await boxes(page)).join(), `${width}px`).toBe(true);
      expect(await fitProblems(touch), `${width}px`).toEqual([]);
      await expectTapSizes(touch, NAMES, `${width}px`);
    }
    await touch.getByTestId('corc-minimize').tap();
    await expect(touch.getByTestId('corc-window')).toBeHidden();
    for (const width of WIDTHS) {
      await touch.setViewportSize({ width, height: FRAME_HEIGHT });
      await expectTapSizes(touch, DESKTOP_NAMES, `minimized, ${width}px`);
    }
    await touch.getByTestId('corc-menubar').tap();
    await expectTapSizes(touch, ['corc-menu-open'], 'the menu');
    await context.close();
  });
});

test.describe('on the project page', () => {
  test('the panel loads the desktop page and never the phone page', async ({ page }) => {
    const { requests } = await openPanel(page, DEMO);
    expect(requests).toContain(DEMO);
    expect(requests).not.toContain(PHONE_DEMO);
    await expect(page.locator('.demo-panel iframe:visible')).toHaveCount(1);
    await expect(page.locator('.demo-panel iframe:visible')).toHaveAttribute(
      'title',
      'Corc the Cyborg: scripted agent grid',
    );
  });

  test('the demo fits the real panel in every phase', async ({ page }) => {
    const { frame } = await openPanel(page, DEMO);
    for (const ms of FIT_TIMES) {
      await runTo(page, ms, frame);
      expect(await fitProblems(frame), `at ${ms} ms`).toEqual([]);
    }
  });
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('opens on the finished story with no motion', async ({ page }) => {
    await openDemo(page);
    expect(await position(page)).toBe(RUN_MS);
    await expect(mark(page, 'a')).toHaveText('↻ 1');
    await expect(page.getByTestId('corc-live')).toHaveText('');
    const duration = await page
      .getByTestId('corc-ctx-a')
      .locator('.fill')
      .evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(duration).toBe('0s');
    await page.clock.runFor(5_000);
    expect(await position(page)).toBe(RUN_MS);
  });
});

test('without JavaScript a short summary shows', async ({ browser, baseURL }) => {
  const viewport = { width: 940, height: FRAME_HEIGHT };
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL, viewport });
  const page = await context.newPage();
  await page.goto(DEMO);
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
  await openDemo(page);
  await runTo(page, 24_500);
  await button(page, 'pause').click();
  await button(page, 'pause').click();
  await runTo(page, RUN_MS);
  await button(page, 'rotate').click();
  await page.clock.runFor(8_000);
  await button(page, 'replay').click();
  await page.clock.runFor(2_000);
  expect(problems).toEqual([]);
});
