import type { FrameLocator, Page } from '@playwright/test';
import {
  DEVICES,
  PAULINA,
  expect,
  openDemo,
  openDemoInProject,
  saveProfile,
  screen,
  stubMicrophone,
  stubSpeech,
  test,
} from './helpers/chido';
import { longestItems, playSession } from './helpers/chido-lesson';
import { saveDueWords, startReview } from './helpers/chido-review';

type Root = Page | FrameLocator;

const PANEL_WIDTH = 1038;
const SHORT_PANEL = 480;
const PANEL_HEIGHTS = [SHORT_PANEL, 600, 660, 720, 760];
const PHONE_WIDTHS = [320, 390];
const ANSWERS = 4;

function hiddenParts(root: Root, selectors: string[]): Promise<string[]> {
  return screen(root).evaluate((panel, wanted) => {
    const page = panel.ownerDocument;
    const glass = page.querySelector('.glass')!.getBoundingClientRect();
    const isBar = (element: Element) =>
      element.checkVisibility() &&
      (!element.matches('.screen-header') || getComputedStyle(element).position === 'sticky') &&
      (!element.matches('.session-foot') || element.textContent !== '');
    const bars = [
      ...page.querySelectorAll('.tabs, .status-time, .status-icons, .camera, .home-indicator'),
      ...panel.querySelectorAll('.screen-header, .session-foot'),
    ].filter(isBar);
    const covers = (bar: Element, part: DOMRect) => {
      const box = bar.getBoundingClientRect();
      const width = Math.min(box.right, part.right) - Math.max(box.left, part.left);
      const height = Math.min(box.bottom, part.bottom) - Math.max(box.top, part.top);
      return width > 0.5 && height > 0.5;
    };
    return wanted.flatMap((selector) => {
      const parts = [...panel.querySelectorAll(selector)];
      if (parts.length === 0) return [`${selector} is missing`];
      return parts.flatMap((element) => {
        const box = element.getBoundingClientRect();
        const name = `${selector} "${element.textContent!.trim().slice(0, 30)}"`;
        const isOutside = box.top < glass.top - 0.5 || box.bottom > glass.bottom + 0.5;
        const over = bars.filter((bar) => !bar.contains(element) && covers(bar, box)).map((bar) => `${name} is under .${bar.classList[0]}`);
        return isOutside ? [`${name} is off the screen`, ...over] : over;
      });
    });
  }, selectors);
}

const QUESTION = '.stage';
const CHOICES = '[data-options] button';
const CONTINUE = '.session-foot button';
const partsBelow = (type: string) =>
  type === 'speakCompare' ? { before: '.speak-choice > *', after: '.spoken-outcome p' } : { before: CHOICES, after: CHOICES };
const WRONG_WORDS = 'no sé cómo se dice esto en español pero lo voy a intentar otra vez';
const clipped = (root: Root) =>
  screen(root)
    .locator(CHOICES)
    .evaluateAll((buttons) =>
      buttons.filter((b) => b.firstElementChild!.getBoundingClientRect().height > b.clientHeight).map((b) => b.textContent),
    );
const scrollToEnd = (root: Root) => screen(root).evaluate((panel) => panel.scrollTo(0, panel.scrollHeight));
const scrollToStart = (root: Root) => screen(root).evaluate((panel) => panel.scrollTo(0, 0));
const scrollTop = (root: Root) => screen(root).evaluate((panel) => panel.scrollTop);
const scrollRange = (root: Root) => screen(root).evaluate((panel) => panel.scrollHeight - panel.clientHeight);

async function expectNothingHidden(root: Root, needsScroll: boolean) {
  let answered = 0;
  await playSession(root, {
    miss: 'all',
    say: 'skip',
    onCard: async (type) => {
      expect(await scrollTop(root), `${type} starts at the top`).toBe(0);
      if (type === 'flashcard') {
        expect(await hiddenParts(root, ['[data-exercise] h2', CONTINUE]), type).toEqual([]);
        await scrollToEnd(root);
        return;
      }
      const { before } = partsBelow(type);
      if (type !== 'speakCompare') await expect(screen(root).locator(CHOICES)).toHaveCount(ANSWERS);
      expect(await clipped(root), type).toEqual([]);
      expect(await hiddenParts(root, [QUESTION]), `${type}, before the answer`).toEqual([]);
      if (needsScroll) await scrollToEnd(root);
      else expect(await scrollRange(root), `${type} fits the screen`).toBe(0);
      expect(await hiddenParts(root, [before]), `${type}, before the answer`).toEqual([]);
      if (needsScroll) await scrollToStart(root);
    },
    onAnswered: async (type) => {
      answered += 1;
      const { after } = partsBelow(type);
      const parts = needsScroll ? [after, CONTINUE] : [QUESTION, after, CONTINUE];
      if (!needsScroll) expect(await scrollRange(root), `${type} fits the screen, answered`).toBe(0);
      await expect.poll(() => hiddenParts(root, parts), `${type}, after the answer`).toEqual([]);
      if (needsScroll) await scrollToEnd(root);
    },
  });
  expect(answered).toBeGreaterThan(ANSWERS);
}

async function openWordiestReview(page: Page) {
  await stubSpeech(page, PAULINA);
  await stubMicrophone(page, { hears: WRONG_WORDS });
  await saveDueWords(page, longestItems());
}

for (const device of DEVICES) {
  for (const height of PANEL_HEIGHTS) {
    test(`no bar covers a question or an answer: ${device}, ${height}px`, async ({ page }) => {
      test.skip(test.info().project.name !== 'desktop', 'this test sets its own panel size');
      await page.setViewportSize({ width: PANEL_WIDTH, height });
      await saveProfile(page, { device });
      await openWordiestReview(page);
      await openDemo(page);
      await startReview(page);
      await expectNothingHidden(page, height === SHORT_PANEL);
    });
  }
}

for (const width of PHONE_WIDTHS) {
  test(`no bar covers a question or an answer: a phone, ${width}px`, async ({ page }) => {
    test.skip(test.info().project.name !== 'phone', 'these are phone widths');
    await page.setViewportSize({ width, height: 844 });
    await openWordiestReview(page);
    const frame = await openDemoInProject(page);
    await startReview(frame);
    await expectNothingHidden(frame, false);
  });
}

test('the card count stays on one line beside the longest title: a phone, 320px', async ({ page }) => {
  test.skip(test.info().project.name !== 'phone', 'this is a phone width');
  await page.setViewportSize({ width: 320, height: 844 });
  await stubSpeech(page, PAULINA);
  const frame = await openDemoInProject(page);
  await frame.locator('button[data-topic="social-and-nightlife"]').click();
  const count = frame.locator('.count');
  await expect(count).toHaveText(/^1 \/ \d\d$/);
  const { height, lineHeight } = await count.evaluate((element) => ({
    height: element.getBoundingClientRect().height,
    lineHeight: Number.parseFloat(getComputedStyle(element).lineHeight),
  }));
  expect(height).toBeLessThan(lineHeight * 1.5);
});
