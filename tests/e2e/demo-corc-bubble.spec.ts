import { expect, test, type Page } from '@playwright/test';
import answers from '../../src/demos/corc/answers.json' with { type: 'json' };
import {
  DEMO,
  RUN_MS,
  banner,
  box,
  button,
  frog,
  mark,
  minimize,
  openAt,
  openDemo,
  openPanel,
  pane,
  part,
  recordShifts,
  runTo,
  settle,
  shiftsSoFar,
} from './corc-demo';

const PANEL_WIDTHS = [942, 1038];
const SIZES = [558, 768, 942, 1038].flatMap((width) =>
  [480, 600, 760, 800].filter((height) => width >= 900 || height >= 600).map((height) => [width, height] as const),
);
const ASK = 'Pane "tidy-date-parser" is almost full (85%). Rotate it to a fresh session now?';
const DONE = 'Pane "tidy-date-parser" rotated. A fresh session took over from the handoff.';
const ANSWERED_MS = 1_600;
const LONGEST = answers.reduce((best, each) => (each.answer.length > best.answer.length ? each : best));

test.beforeEach(({}, info) => {
  test.skip(info.project.name !== 'desktop', 'sets its own sizes');
  test.skip(process.env.PUBLIC_CORC_AVATAR_OFF === '1', 'this build has no frog');
});

const bubble = (page: Page) => part(page, 'bubble');
const notice = (page: Page) => part(page, 'bubble-notice');
const questions = (page: Page) => part(page, 'bubble-question');
const question = (page: Page, name: string) => bubble(page).getByRole('button', { name });
const reply = (page: Page) => part(page, 'bubble-reply');

for (const width of PANEL_WIDTHS) {
  test.describe(`at the panel's width of ${width}px`, () => {
    test('the mouse rotates a pane from the bubble while the window is minimized, and comes back to it', async ({
      page,
    }) => {
      await openAt(page, width);
      await runTo(page, 3_000);
      await minimize(page);
      await expect(bubble(page)).toBeHidden();
      await runTo(page, 12_100);
      await expect(part(page, 'bubble-words')).toHaveText(ASK);
      await runTo(page, 20_000);
      await expect(part(page, 'bubble-words')).toHaveText(ASK);
      await bubble(page).getByRole('button', { name: 'Rotate', exact: true }).click();
      await expect(bubble(page)).toBeHidden();
      await page.clock.runFor(7_000);
      await expect(part(page, 'bubble-words')).toHaveText(DONE);
      await expect(part(page, 'window')).toBeHidden();
      await bubble(page).getByRole('button', { name: 'Show pane' }).click();
      await settle(page);
      await expect(bubble(page)).toBeHidden();
      await expect(part(page, 'window')).toBeVisible();
      await expect(mark(page, 'a')).toHaveText('↻ 1');
      await expect(pane(page, 'a').locator('.lines')).toContainText('Resumed from handoff · session 2');
      await expect(pane(page, 'a')).toBeFocused();
    });

    test('the keyboard does the same, and the focus is never lost', async ({ page }) => {
      await openAt(page, width);
      await part(page, 'minimize').focus();
      await page.keyboard.press('Enter');
      await runTo(page, 12_100);
      await expect(frog(page)).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(part(page, 'bubble-yes')).toBeFocused();
      await expect(notice(page)).toHaveAccessibleName(ASK);
      await page.keyboard.press('Tab');
      await expect(part(page, 'bubble-no')).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Enter');
      await expect(frog(page)).toBeFocused();
      await page.clock.runFor(7_000);
      await page.keyboard.press('Tab');
      await expect(part(page, 'bubble-show')).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(pane(page, 'a')).toBeFocused();
      await expect(pane(page, 'a')).toHaveAccessibleName('tidy-date-parser');
      await settle(page);
      await expect(mark(page, 'a')).toHaveText('↻ 1');
      await page.keyboard.press('Enter');
      await page.clock.runFor(500);
      await expect(banner(page, 'a')).toHaveText('Rotated.');
    });
  });
}

test('the news of a rotation goes after 10 s, and gives the focus back', async ({ page }) => {
  await openAt(page, 942);
  await minimize(page);
  await runTo(page, 12_500);
  await part(page, 'bubble-yes').click();
  await page.clock.runFor(7_000);
  await part(page, 'bubble-show').focus();
  await page.clock.runFor(10_000);
  await expect(bubble(page)).toBeHidden();
  await expect(frog(page)).toBeFocused();
});

test.describe('who answers the ask', () => {
  test('nobody touched anything: the bubble shows it for 6 s, and then the story answers', async ({ page }) => {
    await openAt(page, 942);
    await page.mouse.move(640, 420);
    await runTo(page, 12_100);
    await expect(part(page, 'bubble-words')).toHaveText(ASK);
    const at = await box(page, 'bubble');
    expect(640 > at.x && 640 < at.x + at.width && 420 > at.y && 420 < at.y + at.height).toBe(true);
    await page.waitForTimeout(200);
    await runTo(page, 18_300);
    await expect(bubble(page)).toBeVisible();
    await runTo(page, 18_700);
    await expect(bubble(page)).toBeHidden();
    await expect(banner(page, 'a')).toHaveText('Approved. Rotating when the agent pauses.');
  });

  test('a visitor on the way to a button gets the time to press it', async ({ page }) => {
    await openAt(page, 942);
    await runTo(page, 12_500);
    const at = await box(page, 'bubble');
    await page.mouse.move(at.x + 20, at.y + 20);
    await page.mouse.move(at.x + 40, at.y + 30);
    await runTo(page, 30_000);
    await expect(part(page, 'bubble-words')).toHaveText(ASK);
    await expect(pane(page, 'a')).toHaveAttribute('data-attention', 'ask');
  });

  test('Later closes the bubble, leaves the banner in the pane, and is the last word', async ({ page }) => {
    await openAt(page, 942);
    await runTo(page, 12_500);
    await notice(page).getByRole('button', { name: 'Later', exact: true }).click();
    await expect(bubble(page)).toBeHidden();
    await expect(frog(page)).toBeFocused();
    await runTo(page, RUN_MS);
    await frog(page).click();
    await expect(notice(page)).toBeHidden();
    await page.keyboard.press('Escape');
    await minimize(page);
    await expect(bubble(page)).toBeHidden();
    await part(page, 'dock').click();
    await settle(page);
    await expect(banner(page, 'a')).toHaveText('Context 85% full. Rotate it to a fresh session now?');
    await expect(pane(page, 'a')).toHaveAttribute('data-attention', 'ask');
    await expect(mark(page, 'a')).toBeHidden();
    await part(page, 'rotate-a').click();
    await page.clock.runFor(8_000);
    await expect(mark(page, 'a')).toHaveText('↻ 1');
  });

  test("the pane's own button answers the bubble, too", async ({ page }) => {
    await openAt(page, 942);
    await runTo(page, 12_500);
    await expect(bubble(page)).toBeVisible();
    await part(page, 'rotate-a').click();
    await expect(bubble(page)).toBeHidden();
    await expect(part(page, 'rotate-a')).toBeFocused();
  });

  test('a window that comes back in the middle of a rotation shows the right step', async ({ page }) => {
    await openAt(page, 942);
    await minimize(page);
    await runTo(page, 12_500);
    await part(page, 'bubble-yes').click();
    await page.clock.runFor(1_500);
    await part(page, 'dock').click();
    await settle(page);
    await expect(banner(page, 'a')).toHaveText('Writing a handoff…');
    await expect(bubble(page)).toBeHidden();
    await page.clock.runFor(6_000);
    await expect(banner(page, 'a')).toHaveText('Rotated.');
    await expect(bubble(page)).toBeHidden();
  });
});

test.describe('the questions', () => {
  test('the mouse asks each one', async ({ page }) => {
    await openAt(page, 942);
    await expect(frog(page)).toHaveAttribute('aria-expanded', 'false');
    await frog(page).click();
    await expect(frog(page)).toHaveAttribute('aria-expanded', 'true');
    await expect(questions(page)).toHaveAccessibleName('Ask Corc a question');
    await expect(part(page, 'bubble-field')).toContainText('This demo has no live AI.');
    await expect(part(page, 'bubble-field').getByRole('button')).toHaveText(
      answers.map((each) => each.question),
    );
    for (const { question: words, answer } of answers) {
      await question(page, words).click();
      await expect(part(page, 'bubble-field')).toBeHidden();
      await expect(questions(page)).toHaveAccessibleName(words);
      await expect(reply(page)).toHaveText('Thinking…');
      await page.clock.runFor(ANSWERED_MS);
      await expect(reply(page)).toHaveText(answer);
      await expect(questions(page).getByText('To close this, click Corc again or press Esc.')).toBeVisible();
      await question(page, 'Ask another question').click();
      await expect(reply(page)).toHaveText('');
    }
    await frog(page).click();
    await expect(bubble(page)).toBeHidden();
    await expect(frog(page)).toHaveAttribute('aria-expanded', 'false');
  });

  for (const state of ['open', 'minimized']) {
    test(`the keyboard asks each one, with the window ${state}`, async ({ page }) => {
      await openAt(page, 942);
      if (state === 'minimized') await minimize(page);
      await frog(page).focus();
      await page.keyboard.press('Enter');
      for (const [index, { question: words, answer }] of answers.entries()) {
        if (index > 0) await page.keyboard.press('Tab');
        await expect(question(page, words)).toBeFocused();
        await page.keyboard.press(index % 2 === 0 ? 'Enter' : 'Space');
        await expect(questions(page)).toBeFocused();
        await page.clock.runFor(ANSWERED_MS);
        await expect(reply(page)).toHaveText(answer);
        await expect(questions(page)).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(part(page, 'bubble-again')).toBeFocused();
        await page.keyboard.press('Enter');
      }
      await page.keyboard.press('Escape');
      await expect(bubble(page)).toBeHidden();
      await expect(frog(page)).toBeFocused();
    });
  }

  test('Esc closes them at every step, and an answer on its way is dropped', async ({ page }) => {
    await openAt(page, 942);
    for (const wait of [null, 300, ANSWERED_MS]) {
      await frog(page).click();
      if (wait !== null) {
        await question(page, 'What works with Codex?').click();
        await page.clock.runFor(wait);
      }
      await page.keyboard.press('Escape');
      await expect(bubble(page)).toBeHidden();
      await expect(frog(page)).toBeFocused();
      await page.clock.runFor(ANSWERED_MS);
      await expect(bubble(page)).toBeHidden();
    }
  });

  test('a click elsewhere closes the open field, and an answer stays, as in the app', async ({ page }) => {
    await openAt(page, 942);
    await frog(page).click();
    await page.mouse.click(120, 200);
    await expect(bubble(page)).toBeHidden();
    await frog(page).click();
    await question(page, 'What is Corc?').click();
    await page.clock.runFor(ANSWERED_MS);
    await page.mouse.click(120, 200);
    await expect(reply(page)).toHaveText(answers[0]!.answer);
    await page.keyboard.press('Escape');
    await expect(bubble(page)).toBeHidden();
  });

  test('the first Esc closes an open menu, and the second one the answer', async ({ page }) => {
    await openAt(page, 942);
    await frog(page).click();
    await question(page, 'What is Corc?').click();
    await page.clock.runFor(ANSWERED_MS);
    await part(page, 'menubar').click();
    await page.keyboard.press('Escape');
    await expect(part(page, 'menu-open')).toBeHidden();
    await expect(bubble(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(bubble(page)).toBeHidden();
  });

  for (const state of ['open', 'minimized']) {
    test(`an ask that comes meanwhile shows above them, with the window ${state}`, async ({ page }) => {
      await openAt(page, 942);
      if (state === 'minimized') await minimize(page);
      for (const [index, wait] of [null, 300, ANSWERED_MS].entries()) {
        if (index > 0) await button(page, 'replay').click();
        await runTo(page, 9_000);
        await frog(page).click();
        if (wait !== null) {
          await runTo(page, 11_800 - wait);
          await question(page, LONGEST.question).click();
          await runTo(page, 11_800);
        }
        const kind = await questions(page).getAttribute('data-kind');
        expect(kind).toBe(['field', 'thinking', 'answer'][index]);
        await settle(page);
        const before = (await questions(page).locator('.title').boundingBox())!;
        await runTo(page, 12_200);
        await expect(part(page, 'bubble-words')).toHaveText(ASK);
        await expect(questions(page)).toHaveAttribute('data-kind', kind!);
        const [ask, title] = [(await notice(page).boundingBox())!, (await questions(page).locator('.title').boundingBox())!];
        expect(ask.y + ask.height).toBeLessThan(title.y);
        expect(title).toEqual(before);
        await page.keyboard.press('Escape');
        await expect(questions(page)).toBeHidden();
        await expect(notice(page)).toBeVisible();
        await expect(frog(page)).toBeFocused();
      }
      await frog(page).click();
      await expect(notice(page)).toBeVisible();
      await expect(question(page, answers[0]!.question)).toBeFocused();
      for (const name of ['bubble-no', 'bubble-yes', 'frog']) {
        await page.keyboard.press('Shift+Tab');
        await expect(part(page, name)).toBeFocused();
      }
      await part(page, 'bubble-yes').click();
      await expect(notice(page)).toBeHidden();
      await expect(part(page, 'bubble-field')).toBeVisible();
      await expect(pane(page, 'a')).toHaveAttribute('data-attention', 'swap');
    });
  }

  test('the news of a rotation shows above them, too', async ({ page }) => {
    await openAt(page, 942);
    await minimize(page);
    await runTo(page, 12_500);
    await part(page, 'bubble-yes').click();
    await frog(page).click();
    await page.clock.runFor(7_000);
    await expect(part(page, 'bubble-words')).toHaveText(DONE);
    await expect(part(page, 'bubble-field')).toBeVisible();
  });

  test('they move with the frog, and a drag does not close them', async ({ page }) => {
    await openAt(page, 942);
    await minimize(page);
    await frog(page).click();
    await settle(page);
    const [from, before] = [await box(page, 'frog'), await box(page, 'bubble')];
    await page.mouse.move(from.x + 60, from.y + 40);
    await page.mouse.down();
    await page.mouse.move(from.x - 40, from.y - 20, { steps: 4 });
    await page.mouse.up();
    const after = await box(page, 'bubble');
    expect([before.x - after.x, before.y - after.y]).toEqual([100, 60]);
    await expect(part(page, 'bubble-field')).toBeVisible();
  });
});

test('a screen reader hears each ask once, and each answer once', async ({ page }) => {
  await openAt(page, 942);
  await page.evaluate(() => {
    const heard: string[] = [];
    Object.assign(window, { heard });
    for (const region of document.querySelectorAll('[aria-live], [role="status"], [role="alert"]')) {
      new MutationObserver(() => heard.push(region.textContent ?? '')).observe(region, {
        childList: true,
        characterData: true,
        subtree: true,
      });
    }
  });
  const heard = async () =>
    (await page.evaluate(() => (window as unknown as { heard: string[] }).heard)).filter(Boolean);
  const prompt = 'tidy-date-parser: Context 85% full. Rotate it to a fresh session now?';
  await minimize(page);
  await runTo(page, 13_000);
  expect(await heard()).toEqual([prompt]);
  await part(page, 'bubble-yes').focus();
  await page.clock.runFor(3_000);
  expect(await heard()).toEqual([prompt]);
  await frog(page).click();
  await question(page, 'What is Corc?').click();
  await page.clock.runFor(4_000);
  expect(await heard()).toEqual([prompt, 'Thinking…', answers[0]!.answer]);
});

function placeProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const rect = (name: string) => document.querySelector(name)!.getBoundingClientRect();
    const at = rect('.bubble');
    const art = rect('.frog');
    const clear = art.width * 0.13;
    const problems: string[] = [];
    if (at.width === 0) problems.push('no bubble');
    if (at.left < 0 || at.right > document.documentElement.clientWidth) problems.push('outside, at a side');
    if (at.top < rect('.menubar').bottom) problems.push('on the menu bar');
    const label = rect('.dock-label');
    if (at.bottom > (label.height > 0 ? label.top : rect('.window').bottom)) problems.push('on the dock');
    if (at.right > art.left + clear && at.left < art.right - clear) problems.push('on the frog');
    const el = document.querySelector('.bubble')!;
    if (el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight) problems.push('cut off');
    for (const each of el.querySelectorAll('button, p')) {
      const inner = each.getBoundingClientRect();
      if (inner.width > 0 && inner.right > at.right - 8) problems.push(`${each.textContent} is too wide`);
    }
    return problems;
  });
}

test.describe('the bubble stays inside the panel', () => {
  const KINDS: Record<string, (page: Page) => Promise<void>> = {
    'the ask': async (page) => runTo(page, 12_500),
    'the questions': async (page) => frog(page).press('Enter'),
    'the longest answer': async (page) => {
      await frog(page).press('Enter');
      await question(page, LONGEST.question).click();
      await page.clock.runFor(ANSWERED_MS);
      await expect(reply(page)).toHaveText(LONGEST.answer);
    },
    'the ask above the questions': async (page) => {
      await runTo(page, 12_500);
      await frog(page).press('Enter');
    },
    'the ask above the longest answer': async (page) => {
      await runTo(page, 12_500);
      await frog(page).press('Enter');
      await question(page, LONGEST.question).click();
      await page.clock.runFor(ANSWERED_MS);
    },
  };

  for (const [name, open] of Object.entries(KINDS)) {
    test(`${name}, wherever the frog is, at every size`, async ({ page }) => {
      test.setTimeout(90_000);
      await openAt(page, 942);
      await minimize(page);
      await open(page);
      const places = [0, 0.35, 1].flatMap((right) => [0, 0.5, 0.65, 1].map((down) => ({ right, down })));
      for (const [width, height] of SIZES) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(50);
        for (const { right, down } of places) {
          const from = await box(page, 'frog');
          await page.mouse.move(from.x + 30, from.y + from.height - 8);
          await page.mouse.down();
          const x = 30 + right * (width - from.width);
          const y = from.height + down * (height - 84 - from.height);
          await page.mouse.move(x, y);
          await page.mouse.up();
          expect((await box(page, 'frog')).x, `${width}×${height}`).toBeCloseTo(x - 30, -1);
          expect(await placeProblems(page), `${width}×${height}, frog at ${x},${y}`).toEqual([]);
        }
      }
    });
  }

  test('questions and answers leave every Rotate button free, in the panel of a 1024px window', async ({
    page,
  }) => {
    await openAt(page, 942);
    await frog(page).press('Enter');
    const covered = () =>
      page.evaluate(() => {
        const at = document.querySelector('.bubble')!.getBoundingClientRect();
        return [...document.querySelectorAll('.pane .rotate')].filter((button) => {
          const { left, right, top, bottom } = button.getBoundingClientRect();
          return left < at.right && right > at.left && top < at.bottom && bottom > at.top;
        }).length;
      });
    for (const { question: words } of answers) {
      for (const height of [480, 600]) {
        await page.setViewportSize({ width: 942, height });
        await page.waitForTimeout(50);
        expect(await covered(), `the questions, ${height}px`).toBe(0);
      }
      await question(page, words).click();
      await page.clock.runFor(ANSWERED_MS);
      for (const height of [480, 600]) {
        await page.setViewportSize({ width: 942, height });
        await page.waitForTimeout(50);
        expect(await covered(), `${words}, ${height}px`).toBe(0);
      }
      await question(page, 'Ask another question').click();
    }
  });

  test('beside the docked frog, the ask leaves its own pane in view', async ({ page }) => {
    await openAt(page, 942);
    await runTo(page, 12_500);
    await expect(bubble(page)).toBeVisible();
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(50);
      const [ask, its] = [await box(page, 'bubble'), (await pane(page, 'a').boundingBox())!];
      const isClear = ask.x >= its.x + its.width || ask.y >= its.y + its.height;
      expect(isClear, `${width}×${height}`).toBe(true);
      expect(await placeProblems(page), `${width}×${height}`).toEqual([]);
    }
  });

  test('the real panel on the project page shows it whole', async ({ page }) => {
    for (const [width, height] of [[1024, 768], [1440, 900]] as const) {
      await page.setViewportSize({ width, height });
      const { frame } = await openPanel(page, DEMO);
      await runTo(page, 12_500, frame);
      const words = frame.getByTestId('corc-bubble-words');
      await words.scrollIntoViewIfNeeded();
      await expect(words).toHaveText(ASK);
      await expect(words).toBeInViewport({ ratio: 1 });
    }
  });
});

test('nothing shifts when Corc thinks, answers, or asks', async ({ page }) => {
  await recordShifts(page);
  await openAt(page, 942);
  await frog(page).click();
  await question(page, LONGEST.question).click();
  await page.waitForTimeout(600);
  await page.clock.runFor(ANSWERED_MS);
  await expect(reply(page)).toHaveText(LONGEST.answer);
  await page.waitForTimeout(100);
  await page.waitForTimeout(600);
  await runTo(page, 13_000);
  await expect(part(page, 'bubble-words')).toBeVisible();
  await expect(reply(page)).toBeVisible();
  expect(await shiftsSoFar(page)).toEqual([]);
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('asks and questions work, and nothing moves', async ({ page }) => {
    await openAt(page, 942);
    const moving = () => page.evaluate(() => document.getAnimations().length);
    await frog(page).click();
    expect(await moving()).toBe(0);
    await question(page, 'What is Corc?').click();
    expect(await moving()).toBe(0);
    await page.clock.runFor(ANSWERED_MS);
    await expect(reply(page)).toHaveText(answers[0]!.answer);
    await page.keyboard.press('Escape');
    await button(page, 'replay').click();
    await runTo(page, 13_000);
    await expect(part(page, 'bubble-words')).toHaveText(ASK);
    expect(await moving()).toBe(0);
  });
});

test('on a touch screen, a tap works everywhere, and every button is 44px high', async ({ browser, baseURL }) => {
  const viewport = { width: 942, height: 480 };
  const context = await browser.newContext({ baseURL, viewport, hasTouch: true });
  const page = await context.newPage();
  await openDemo(page);
  const heights = () =>
    bubble(page)
      .getByRole('button')
      .evaluateAll((all) => all.map((each) => each.getBoundingClientRect().height));
  await frog(page).tap();
  expect(await heights()).toEqual([44, 44, 44, 44]);
  expect(await placeProblems(page)).toEqual([]);
  await question(page, 'What is Corc?').tap();
  await page.clock.runFor(ANSWERED_MS);
  await expect(reply(page)).toHaveText(answers[0]!.answer);
  expect(await heights()).toEqual([44]);
  await frog(page).tap();
  await runTo(page, 12_500);
  expect(await heights()).toEqual([44, 44]);
  expect(await placeProblems(page)).toEqual([]);
  await part(page, 'minimize').tap();
  await settle(page);
  await frog(page).tap();
  expect((await placeProblems(page)).filter((problem) => problem !== 'cut off')).toEqual([]);
  await expect(part(page, 'bubble-yes')).toBeInViewport({ ratio: 1 });
  for (const each of await bubble(page).locator('button:visible, .small:visible').all()) {
    await each.scrollIntoViewIfNeeded();
    const [inner, outer] = [(await each.boundingBox())!, await box(page, 'bubble')];
    expect(inner.y).toBeGreaterThanOrEqual(outer.y);
    expect(inner.y + inner.height).toBeLessThanOrEqual(outer.y + outer.height);
  }
  await question(page, 'What works with Codex?').tap();
  await page.clock.runFor(ANSWERED_MS);
  await expect(reply(page)).toHaveText(answers[3]!.answer);
  await part(page, 'bubble-yes').tap();
  await expect(pane(page, 'a')).toHaveAttribute('data-attention', 'swap');
  await context.close();
});
