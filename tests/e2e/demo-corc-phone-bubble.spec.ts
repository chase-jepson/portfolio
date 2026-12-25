import { expect, test, type Page } from '@playwright/test';
import answers from '../../src/demos/corc/answers.json' with { type: 'json' };
import {
  FRAME_HEIGHT,
  PHONE_DEMO,
  RUN_MS,
  banner,
  box,
  button,
  frog,
  handoff,
  mark,
  openDemo,
  openPanel,
  part,
  recordShifts,
  runTo,
  settle,
  shiftsSoFar,
} from './corc-demo';

const WIDTHS = [278, 309, 320, 339, 348, 360, 390, 430, 639];
const ASK = 'Pane "tidy-date-parser" is almost full (85%). Rotate it to a fresh session now?';
const ANSWERED_MS = 1_600;
const LONGEST = answers.reduce((best, each) => (each.answer.length > best.answer.length ? each : best));

test.beforeEach(({}, info) => {
  test.skip(info.project.name !== 'phone', 'the phone demo page');
  test.skip(process.env.PUBLIC_CORC_AVATAR_OFF === '1', 'this build has no frog');
});

const open = (page: Page) => openDemo(page, PHONE_DEMO);
const bubble = (page: Page) => part(page, 'bubble');
const question = (page: Page, name: string) => bubble(page).getByRole('button', { name });
const reply = (page: Page) => part(page, 'bubble-reply');
const ask = (page: Page) => part(page, 'bubble-ask');

async function answerOf(page: Page, words: string) {
  await question(page, words).tap();
  await page.clock.runFor(ANSWERED_MS);
}

test('a tap on Corc opens the four questions, and Corc answers each one', async ({ page }) => {
  await open(page);
  await expect(frog(page)).toHaveAccessibleDescription('Ask Corc a question');
  await expect(frog(page)).toHaveAttribute('aria-expanded', 'false');
  await frog(page).tap();
  await expect(frog(page)).toHaveAttribute('aria-expanded', 'true');
  await expect(part(page, 'bubble-question')).toHaveAccessibleName('Ask Corc a question');
  await expect(part(page, 'bubble-field')).toContainText('This demo has no live AI.');
  await expect(part(page, 'bubble-field').getByRole('button')).toHaveText(
    answers.map((each) => each.question),
  );
  for (const { question: words, answer } of answers) {
    await question(page, words).tap();
    await expect(reply(page)).toHaveText('Thinking…');
    await page.clock.runFor(ANSWERED_MS);
    await expect(reply(page)).toHaveText(answer);
    await expect(bubble(page).getByText('To close this, tap Corc again.')).toBeVisible();
    await question(page, 'Ask another question').tap();
    await expect(part(page, 'bubble-field')).toBeVisible();
  }
  await frog(page).tap();
  await expect(bubble(page)).toBeHidden();
  await expect(frog(page)).toHaveAttribute('aria-expanded', 'false');
});

test('the sign beside Corc is in its name, for a visitor who says what they see', async ({ page }) => {
  await open(page);
  const sign = () =>
    page.locator('.cue').evaluate((cue) => {
      const { content } = getComputedStyle(cue, '::before');
      return content.replaceAll('"', '');
    });
  expect(await sign()).toBe('Ask me');
  await expect(frog(page)).toHaveAccessibleName('Corc: Ask me');
  await frog(page).tap();
  expect(await sign()).toBe('Close');
  await expect(frog(page)).toHaveAccessibleName('Corc: Close');
  await frog(page).tap();
  await expect(frog(page)).toHaveAccessibleName('Corc: Ask me');
});

test('two quick taps never zoom the page, on any button', async ({ page }) => {
  await open(page);
  await frog(page).tap();
  const buttons = page.locator('.corc button');
  await expect(buttons).toHaveCount(9);
  const actions = await buttons.evaluateAll((all) => all.map((each) => getComputedStyle(each).touchAction));
  expect(new Set(actions)).toEqual(new Set(['manipulation']));
});

test('there is nothing to minimize, and Corc does not move', async ({ page }) => {
  await open(page);
  for (const name of ['minimize', 'window', 'dock', 'menubar']) await expect(part(page, name)).toHaveCount(0);
  const before = await box(page, 'frog');
  await frog(page).focus();
  await page.keyboard.press('ArrowLeft');
  expect(await box(page, 'frog')).toEqual(before);
});

function bubbleProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const rect = (el: Element) => el.getBoundingClientRect();
    const find = (selector: string) => document.querySelector(selector)!;
    const frame = document.documentElement;
    const problems: string[] = [];
    if (frame.scrollWidth > frame.clientWidth || frame.scrollHeight > frame.clientHeight) problems.push('the page scrolls');
    const [bubble, ask] = ['bubble', 'bubble-ask'].map((name) => find(`[data-testid="corc-${name}"]`));
    if (rect(bubble!).width === 0) problems.push('no bubble');
    const boxes = [bubble!, ask!].filter((el) => rect(el).width > 0);
    if (rect(boxes[0]!).top < rect(find('.toolbar')).bottom) problems.push('on the title row');
    if (rect(boxes.at(-1)!).bottom > rect(find('.tools')).top - 4) problems.push('on the buttons');
    if (boxes.length > 1 && rect(bubble!).bottom > rect(ask!).top - 6) problems.push('the bubble is on the ask');
    const message = document.createRange();
    const texts = document.querySelectorAll('.chat .text');
    if (texts.length > 0) message.selectNodeContents([...texts].at(-1)!);
    if (boxes.length > 1 && message.getBoundingClientRect().bottom > rect(ask!).top) problems.push('the ask is on a message');
    for (const el of boxes) {
      const at = rect(el);
      if (at.left < 4 || at.right > frame.clientWidth - 4) problems.push('too wide for the frame');
      if (el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth) problems.push('cut off');
      for (const each of [el, ...el.querySelectorAll('button, p')].filter((one) => one.matches('button, p'))) {
        const inner = rect(each);
        if (inner.width === 0) continue;
        const isInside = each === el || (inner.left >= at.left + 8 && inner.right <= at.right - 8);
        if (!isInside) problems.push(`"${each.textContent}" is too wide`);
        if (each.scrollWidth > each.clientWidth) problems.push(`"${each.textContent}" is cut`);
        if (each.matches('button') && inner.height < 44) problems.push(`"${each.textContent}" is ${inner.height}px high`);
        const size = parseFloat(getComputedStyle(each).fontSize);
        if (size < (each.matches('.small') ? 12 : 14)) problems.push(`"${each.textContent}" is ${size}px text`);
      }
    }
    return problems;
  });
}

test.describe('the bubble fits', () => {
  for (const when of ['alone', 'with the ask']) {
    test(`at every width, ${when}`, async ({ page }) => {
      await open(page);
      if (when === 'with the ask') await runTo(page, 12_500);
      await frog(page).tap();
      const check = async (what: string) => {
        await expect(ask(page)).toBeVisible({ visible: when === 'with the ask' });
        for (const width of WIDTHS) {
          await page.setViewportSize({ width, height: FRAME_HEIGHT });
          await settle(page);
          expect(await bubbleProblems(page), `${what}, ${width}px`).toEqual([]);
        }
      };
      await check('the questions');
      for (const { question: words } of answers) {
        await answerOf(page, words);
        await check(words);
        await question(page, 'Ask another question').tap();
      }
    });
  }

  test('in the real panel of a 320px phone', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    const { frame } = await openPanel(page, PHONE_DEMO);
    await frame.getByTestId('corc-frog').tap();
    const shown = frame.getByTestId('corc-bubble');
    await expect(shown).toBeVisible();
    const inside = await shown.evaluate((el) => {
      const { left, right, bottom } = el.getBoundingClientRect();
      const { clientWidth } = document.documentElement;
      return { clientWidth, isWhole: left >= 4 && right <= clientWidth - 4 && el.scrollHeight <= el.clientHeight, bottom };
    });
    expect(inside).toMatchObject({ clientWidth: 278, isWhole: true });
  });
});

test('the sign beside Corc stands clear of the title, and Corc is easy to tap', async ({ page }) => {
  await open(page);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: FRAME_HEIGHT });
    const at = await box(page, 'frog');
    expect(at.width, `${width}px`).toBeGreaterThanOrEqual(48);
    expect(at.height, `${width}px`).toBeGreaterThanOrEqual(48);
    const gap = await page.locator('.cue').evaluate((cue) => {
      const range = document.createRange();
      range.selectNodeContents(document.querySelector('.toolbar > :first-child')!);
      return cue.getBoundingClientRect().left - Math.max(...[...range.getClientRects()].map((r) => r.right));
    });
    expect(gap, `${width}px`).toBeGreaterThanOrEqual(6);
    const row = page.locator('.toolbar');
    expect(await row.evaluate((el) => el.scrollHeight - el.clientHeight), `title at ${width}px`).toBe(0);
  }
});

test.describe('closing it', () => {
  test('a tap anywhere else closes the questions, and an answer, too', async ({ page }) => {
    await open(page);
    for (const isAnswered of [false, true]) {
      await frog(page).tap();
      if (isAnswered) await answerOf(page, 'What is Corc?');
      await expect(bubble(page)).toBeVisible();
      const messages = await box(page, 'messages');
      await page.touchscreen.tap(messages.x + 20, messages.y + messages.height - 10);
      await expect(bubble(page)).toBeHidden();
    }
  });

  test('a finger that scrolls the page leaves it open, also when it starts on the bubble', async ({ page }) => {
    const { frame } = await openPanel(page, PHONE_DEMO);
    await frame.getByTestId('corc-frog').tap();
    await expect(frame.getByTestId('corc-bubble')).toBeVisible();
    const cdp = await page.context().newCDPSession(page);
    for (const name of ['corc-bubble-question', 'corc-messages']) {
      const at = (await frame.getByTestId(name).boundingBox())!;
      const before = await page.evaluate(() => scrollY);
      await cdp.send('Input.synthesizeScrollGesture', {
        x: at.x + 40,
        y: Math.min(at.y + at.height - 10, 800),
        yDistance: -80,
        gestureSourceType: 'touch',
      });
      expect(await page.evaluate(() => scrollY), name).toBeGreaterThan(before + 40);
      await expect(frame.getByTestId('corc-bubble')).toBeVisible();
    }
  });

  test('with a keyboard: Enter opens it, Esc closes it, and the focus is never lost', async ({ page }) => {
    await open(page);
    await page.keyboard.press('Tab');
    await expect(frog(page)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(question(page, answers[0]!.question)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(part(page, 'bubble-question')).toBeFocused();
    await page.clock.runFor(ANSWERED_MS);
    await page.keyboard.press('Tab');
    await expect(part(page, 'bubble-again')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(bubble(page)).toBeHidden();
    await expect(frog(page)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(button(page, 'pause')).toBeFocused();
  });
});

test.describe('the ask', () => {
  test('comes in under an open bubble, and moves nothing that the visitor reads', async ({ page }) => {
    await open(page);
    await runTo(page, 9_000);
    await frog(page).tap();
    await answerOf(page, LONGEST.question);
    await settle(page);
    const before = await box(page, 'bubble-reply');
    await expect(ask(page)).toBeHidden();
    await runTo(page, 12_200);
    await expect(ask(page)).toHaveText(ASK);
    expect(await box(page, 'bubble-reply')).toEqual(before);
    const [talk, at] = [await box(page, 'bubble'), await box(page, 'bubble-ask')];
    expect(at.y).toBeGreaterThan(talk.y + talk.height);
    await frog(page).tap();
    await expect(banner(page, 'a')).toHaveText('Context 85% full. Rotate it to a fresh session now?');
  });

  test('stays in its place above the buttons, at every step of a question', async ({ page }) => {
    await open(page);
    await runTo(page, 12_500);
    await frog(page).tap();
    await settle(page);
    const before = await box(page, 'bubble-ask');
    expect((await box(page, 'btn-rotate')).y - (before.y + before.height)).toBeLessThan(24);
    for (const { question: words } of answers) {
      await question(page, words).tap();
      await expect(reply(page)).toHaveText('Thinking…');
      expect(await box(page, 'bubble-ask'), 'while Corc thinks').toEqual(before);
      await page.clock.runFor(ANSWERED_MS);
      await expect(part(page, 'bubble-again')).toBeVisible();
      expect(await box(page, 'bubble-ask'), words).toEqual(before);
      await question(page, 'Ask another question').tap();
    }
  });

  for (const how of ['tap', 'press']) {
    test(`a ${how} on Rotate now answers it, and the bubble makes way for the handoff`, async ({ page }) => {
      await open(page);
      await runTo(page, 9_000);
      await frog(page).tap();
      await runTo(page, 12_500);
      if (how === 'tap') await button(page, 'rotate').tap();
      else await button(page, 'rotate').press('Enter');
      await expect(bubble(page)).toBeHidden();
      await expect(banner(page, 'a')).toHaveText('Rotating when the agent pauses.');
      await page.clock.runFor(1_500);
      await expect(handoff(page, 'a')).toBeInViewport({ ratio: 1 });
    });
  }

  test('waits for the visitor once they have used Corc, also after a replay', async ({ page }) => {
    await open(page);
    await runTo(page, 2_000);
    await frog(page).tap();
    await frog(page).tap();
    for (const _round of [1, 2]) {
      await runTo(page, RUN_MS);
      await expect(banner(page, 'a')).toHaveText('Context 85% full. Rotate it to a fresh session now?');
      await expect(mark(page, 'a')).toBeHidden();
      await button(page, 'replay').tap();
    }
    await runTo(page, 13_000);
    await button(page, 'rotate').tap();
    await page.clock.runFor(8_000);
    await expect(mark(page, 'a')).toHaveText('↻ 1');
  });
});

test('a screen reader hears the ask once, and each answer once', async ({ page }) => {
  await open(page);
  await frog(page).tap();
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
  await answerOf(page, 'What is Corc?');
  await runTo(page, 13_000);
  const heard = await page.evaluate(() => (window as unknown as { heard: string[] }).heard);
  expect(heard.filter(Boolean)).toEqual([
    'Thinking…',
    answers[0]!.answer,
    'tidy-date-parser: Context 85% full. Rotate it to a fresh session now?',
  ]);
});

for (const order of ['pick, answer, ask', 'ask, pick, answer']) {
  test(`nothing shifts when Corc thinks, answers, and gets an ask: ${order}`, async ({ page }) => {
    await recordShifts(page);
    await open(page);
    await frog(page).tap();
    if (order.startsWith('ask')) await runTo(page, 13_000);
    await question(page, LONGEST.question).tap();
    await page.waitForTimeout(600);
    await page.clock.runFor(ANSWERED_MS);
    await expect(reply(page)).toHaveText(LONGEST.answer);
    await page.waitForTimeout(100);
    await runTo(page, 13_000);
    await expect(ask(page)).toBeVisible();
    expect(await shiftsSoFar(page)).toEqual([]);
  });
}

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('the questions work, and nothing moves', async ({ page }) => {
    await open(page);
    const moving = () => page.evaluate(() => document.getAnimations().length);
    await frog(page).tap();
    expect(await moving()).toBe(0);
    await question(page, 'What is Corc?').tap();
    expect(await moving()).toBe(0);
    await page.clock.runFor(ANSWERED_MS);
    await expect(reply(page)).toHaveText(answers[0]!.answer);
  });
});
