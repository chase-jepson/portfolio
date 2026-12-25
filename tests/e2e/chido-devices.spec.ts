import type { Page } from '@playwright/test';
import {
  DEVICES,
  PAULINA,
  expect,
  firstItems,
  micLog,
  openDemo,
  openDemoInProject,
  openTab,
  overflow,
  saveProfile,
  screen,
  stubSpeech,
  test,
  topicItems,
  watchErrors,
  type Device,
} from './helpers/chido';
import { answerCard, playSession, readFlashcard, readFlashcards } from './helpers/chido-lesson';
import { queueWords, saveDueWords } from './helpers/chido-review';
import { delayScripts, layoutShift } from './layout-shift';

const LABEL: Record<Device, string> = { iphone: 'iPhone', ipad: 'iPad', mac: 'Mac' };
const TABS = ['Lessons', 'Scenarios', 'Games', 'Review', 'Profile'] as const;
const PANEL_WIDTH = 1038;
const PANEL_HEIGHTS = [480, 600, 720, 900];
const WINDOW_HEIGHTS = [768, 900, 1200];
const NARROWEST_FRAMED = 640;
const PHONE_WIDTHS = [278, 320, 348, 390, 430];
const MIN_TEXT = 13;
const MORPH_MS = 600;
const MIN_TAP_IN_DEVICE = 28;
const MIN_TAP_ON_PHONE = 44;

const deviceOption = (page: Page, device: Device) => page.getByRole('radio', { name: LABEL[device] });
const tab = (page: Page, name: string) => page.getByRole('tab', { name });
const pick = (page: Page, device: Device) => page.locator(`.device-switch [data-for="${device}"]`).click();
const box = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!;
const progress = (page: Page) => page.getByRole('progressbar');

async function switchTo(page: Page, device: Device) {
  await pick(page, device);
  await expect(page.locator('html')).toHaveAttribute('data-device', device);
}

test.describe('in the panel', () => {
  test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'each test sets its own panel size'));

  test('an iPhone has its tabs at the bottom, an iPad at the top, and a Mac in a sidebar with groups', async ({ page }) => {
    await page.setViewportSize({ width: PANEL_WIDTH, height: 720 });
    await openDemo(page);
    const inGlass = async () => {
      const [tabs, glass] = [await box(page, '.tabs'), await box(page, '.glass')];
      return {
        top: tabs.y - glass.y,
        bottom: glass.y + glass.height - tabs.y - tabs.height,
        left: tabs.x - glass.x,
        right: glass.x + glass.width - tabs.x - tabs.width,
      };
    };
    const group = page.locator('.tab-group-label');
    const icons = page.locator('.tab .icon');

    expect((await inGlass()).bottom).toBeLessThan(20);
    expect((await inGlass()).top).toBeGreaterThan(400);
    await expect(icons.first()).toBeVisible();
    await expect(group.first()).toBeHidden();

    await switchTo(page, 'ipad');
    expect((await inGlass()).top).toBeLessThan(40);
    expect((await inGlass()).bottom).toBeGreaterThan(400);
    await expect(icons.first()).toBeHidden();
    await expect(group.first()).toBeHidden();

    await switchTo(page, 'mac');
    expect((await inGlass()).left).toBeLessThan(12);
    expect((await inGlass()).right).toBeGreaterThan(500);
    await expect(group).toHaveText(['Learn', 'Practice', 'Profile']);
    await expect(group.first()).toBeVisible();
    await expect(tab(page, 'Games')).toBeVisible();
  });

  for (const height of PANEL_HEIGHTS) {
    test(`every device is whole and readable in a panel ${height}px tall`, async ({ page }) => {
      await page.setViewportSize({ width: PANEL_WIDTH, height });
      await openDemo(page);
      for (const device of DEVICES) {
        await switchTo(page, device);
        const [frame, desk, bar] = [await box(page, '.device'), await box(page, '.desk'), await box(page, '.desk-bar')];
        expect(frame.y, `${device} starts under the switch`).toBeGreaterThanOrEqual(bar.y + bar.height);
        expect(frame.y + frame.height, `${device} ends inside the panel`).toBeLessThan(height - 8);
        expect(frame.x).toBeGreaterThan(8);
        expect(frame.x + frame.width).toBeLessThan(PANEL_WIDTH - 8);
        expect(Math.abs(frame.x + frame.width / 2 - (desk.x + desk.width / 2)), `${device} is centered`).toBeLessThan(1);
        for (const name of TABS) {
          await openTab(page, name);
          expect(await overflow(page), `${device}, ${name}`).toBeLessThanOrEqual(0);
          expect(await tooSmall(page, MIN_TAP_IN_DEVICE), `${device}, ${name}`).toEqual([]);
        }
      }
    });
  }

  test('the narrowest panel with a frame still holds every device', async ({ page }) => {
    await page.setViewportSize({ width: NARROWEST_FRAMED, height: 600 });
    await openDemo(page);
    for (const device of DEVICES) {
      await switchTo(page, device);
      const frame = await box(page, '.device');
      expect(frame.x, device).toBeGreaterThanOrEqual(8);
      expect(frame.x + frame.width, device).toBeLessThanOrEqual(NARROWEST_FRAMED - 8);
      expect(await overflow(page), device).toBeLessThanOrEqual(0);
      expect(await tooSmall(page, MIN_TAP_IN_DEVICE), device).toEqual([]);
    }
  });

  test('a switch keeps the open tab, and says that the devices are in sync', async ({ page }) => {
    await openDemo(page);
    await openTab(page, 'Scenarios');
    await expect(page.locator('.synced')).toHaveText('');
    await switchTo(page, 'mac');
    await expect(page.locator('.synced')).toHaveText('Synced');
    await expect(tab(page, 'Scenarios')).toHaveAttribute('aria-selected', 'true');
    await expect(screen(page).getByRole('heading', { level: 1 })).toHaveText('Scenarios');
    await expect(page.locator('.synced')).toHaveText('', { timeout: 4000 });
  });

  test('a switch in the middle of a lesson keeps the card, the answer, and the queue', async ({ page }) => {
    const problems = watchErrors(page);
    await stubSpeech(page, PAULINA);
    await openDemo(page);
    await page.locator('button[data-topic="cdmx-slang"]').click();
    await readFlashcards(page);
    const { word } = await answerCard(page, () => true);
    const options = await screen(page).locator('[data-options] button').allInnerTexts();

    for (const device of ['ipad', 'mac', 'iphone'] as const) {
      await switchTo(page, device);
      await expect(progress(page)).toHaveAttribute('aria-valuenow', '5');
      expect(await screen(page).locator('[data-options] button').allInnerTexts()).toEqual(options);
      await expect(screen(page).locator('[data-feedback]')).toContainText('Not quite');
      await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible();
    }
    await switchTo(page, 'mac');
    await openTab(page, 'Review');
    expect(await queueWords(page)).toEqual([word]);
    await openTab(page, 'Lessons');
    await expect(progress(page)).toHaveAttribute('aria-valuenow', '5');
    expect(problems).toEqual([]);
  });

  test('a review in progress and a lesson in progress don’t mix', async ({ page }) => {
    await saveDueWords(page, topicItems('food-and-drink').slice(0, 2));
    await openDemo(page);
    await page.locator('button[data-topic="cdmx-slang"]').click();
    await readFlashcard(page);
    await openTab(page, 'Review');
    await page.getByRole('button', { name: 'Review due words' }).click();
    await expect(progress(page)).toHaveCount(1);
    await expect(progress(page)).toHaveAttribute('aria-valuenow', '1');
    await openTab(page, 'Lessons');
    await expect(progress(page)).toHaveAttribute('aria-valuenow', '2');
  });

  test('the chosen device is there after a reload, from the first paint on, and nothing shifts', async ({ page }) => {
    await saveDueWords(page, firstItems(14));
    await openDemo(page);
    await switchTo(page, 'mac');
    await expect.poll(() => page.evaluate(() => localStorage.getItem('chido-demo:profile:v1'))).toContain('"device":"mac"');

    await delayScripts(page);
    await page.goto('about:blank');
    await page.goto('/demos/chido/', { waitUntil: 'commit' });
    await expect(page.locator('.chido')).toHaveAttribute('data-ready', 'false');
    const before = await box(page, '.device');
    const title = await box(page, '.tab-panel:not([hidden]) h1');
    expect(before.width, 'a Mac window, not a phone').toBeGreaterThan(600);
    await expect(page.locator('.chido')).toHaveAttribute('data-ready', 'true');
    expect(await box(page, '.device')).toEqual(before);
    expect(await box(page, '.tab-panel:not([hidden]) h1')).toEqual(title);
    await expect(deviceOption(page, 'mac')).toBeChecked();
    expect(await layoutShift(page)).toBe(0);
  });

  test('a saved theme is there from the first paint on', async ({ page }) => {
    await saveProfile(page, { device: 'ipad', theme: 'forest-dark' });
    await delayScripts(page);
    await page.goto('/demos/chido/', { waitUntil: 'commit' });
    const color = () => page.locator('.glass').evaluate((glass) => getComputedStyle(glass).backgroundColor);
    await expect(page.locator('.chido')).toHaveAttribute('data-ready', 'false');
    expect(await color()).toBe('rgb(0, 0, 0)');
    await expect(page.locator('.chido')).toHaveAttribute('data-ready', 'true');
    expect(await color()).toBe('rgb(0, 0, 0)');
  });

  test('a damaged profile falls back, and the demo still saves', async ({ page }) => {
    const problems = watchErrors(page);
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('chido-demo:profile:v1', '{"device":"watch","theme":["chido"],"streakDays":-4');
    });
    await openDemo(page);
    await expect(page.locator('html')).toHaveAttribute('data-device', 'iphone');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'chido');
    await switchTo(page, 'ipad');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-device', 'ipad');
    expect(problems).toEqual([]);
  });

  test('blocked storage: devices still switch', async ({ page }) => {
    const problems = watchErrors(page);
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get() {
          throw new DOMException('blocked', 'SecurityError');
        },
      });
    });
    await openDemo(page);
    for (const device of ['mac', 'ipad', 'iphone'] as const) await switchTo(page, device);
    expect(problems).toEqual([]);
  });

  test('a queue from the first version of the demo shows in Review', async ({ page }) => {
    const items = topicItems('survival-basics').slice(0, 3);
    await saveDueWords(page, items);
    await openDemo(page);
    await openTab(page, 'Review');
    expect((await queueWords(page)).sort()).toEqual(items.map(({ es }) => es).sort());
  });

  test('nothing asks for the microphone on load, on a switch, or on opening a tab', async ({ page }) => {
    await stubSpeech(page, PAULINA);
    await openDemo(page);
    for (const device of DEVICES) {
      await switchTo(page, device);
      for (const name of TABS) await openTab(page, name);
    }
    expect(await micLog(page)).toEqual({ asked: 0, on: 0 });
  });

  test('arrow keys move in the switch', async ({ page }) => {
    await openDemo(page);
    await page.keyboard.press('Tab');
    await expect(deviceOption(page, 'iphone')).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('html')).toHaveAttribute('data-device', 'ipad');
    await expect(deviceOption(page, 'ipad')).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('html')).toHaveAttribute('data-device', 'mac');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('html')).toHaveAttribute('data-device', 'iphone');
    await expect(deviceOption(page, 'iphone')).toBeFocused();
  });

  for (const device of DEVICES) {
    const [next, previous] = device === 'mac' ? ['ArrowDown', 'ArrowUp'] : ['ArrowRight', 'ArrowLeft'];
    test(`the keyboard moves through the tabs and into the app: ${device}`, async ({ page }) => {
      await saveProfile(page, { device });
      await openDemo(page);
      const list = page.getByRole('tablist');
      await expect(list).toHaveAttribute('aria-orientation', device === 'mac' ? 'vertical' : 'horizontal');
      for (let stop = 1; stop <= 3; stop += 1) await page.keyboard.press('Tab');
      await expect(tab(page, 'Lessons')).toBeFocused();

      for (const name of ['Scenarios', 'Games', 'Review', 'Profile', 'Lessons']) {
        await page.keyboard.press(next);
        await expect(tab(page, name)).toBeFocused();
        await expect(tab(page, name)).toHaveAttribute('aria-selected', 'true');
        await expect(screen(page)).toHaveAttribute('aria-labelledby', (await tab(page, name).getAttribute('id'))!);
      }
      await page.keyboard.press(previous);
      await expect(tab(page, 'Profile')).toBeFocused();
      await page.keyboard.press('Home');
      await expect(tab(page, 'Lessons')).toBeFocused();
      await page.keyboard.press('End');
      await expect(tab(page, 'Profile')).toBeFocused();
      await page.keyboard.press('Home');

      await page.keyboard.press('Tab');
      await expect(page.locator('button[data-topic]').first()).toBeFocused();
    });
  }

  test('a tab opened from inside the app takes the focus with it', async ({ page }) => {
    await stubSpeech(page, 'none');
    await openDemo(page);
    await page.locator('button[data-topic="cdmx-slang"]').click();
    await playSession(page, { miss: 'first' });
    await page.getByRole('button', { name: 'Open Review' }).click();
    await expect(tab(page, 'Review')).toHaveAttribute('aria-selected', 'true');
    await expect(screen(page)).toBeFocused();
    await expect(screen(page).locator('[data-queue-due] li')).toHaveCount(1);
  });

  test('a tab that fails to load says so, and a retry opens it', async ({ page }) => {
    await openDemo(page);
    await page.waitForLoadState('networkidle');
    await page.route('**/_astro/*.js', (route) => route.abort());
    await tab(page, 'Scenarios').click();
    await expect(screen(page)).toContainText('This tab didn’t load.');
    await page.unroute('**/_astro/*.js');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(screen(page).locator('.grid-card').first()).toBeVisible();
  });

  test('Scenarios shows the app’s categories, and says where to play them', async ({ page }) => {
    await openDemo(page);
    await openTab(page, 'Scenarios');
    const view = screen(page);
    await expect(view.locator('.badge')).toHaveText('In the app');
    await expect(view.getByRole('heading', { level: 2 })).toHaveText('493 scenarios from daily life in the city');
    await expect(view.locator('li')).toHaveCount(19);
    await expect(view.getByRole('button')).toHaveCount(0);
    await expect(view.getByRole('link')).toHaveAttribute('href', /^https:\/\/apps\.apple\.com\/.+id6761034601$/);
  });

  test('switches in quick succession throw nothing, and the last one wins', async ({ page }) => {
    const problems = watchErrors(page);
    await openDemo(page);
    await page.evaluate(() => {
      for (const device of ['ipad', 'mac', 'iphone', 'mac']) {
        document.querySelector<HTMLElement>(`.device-switch [data-for="${device}"]`)!.click();
      }
    });
    await expect(page.locator('html')).toHaveAttribute('data-device', 'mac');
    await expect(deviceOption(page, 'mac')).toBeChecked();
    await page.waitForTimeout(MORPH_MS);
    expect(problems).toEqual([]);
  });

  test('with reduced motion, a switch is instant', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openDemo(page);
    await page.evaluate(() => {
      const start = document.startViewTransition.bind(document);
      document.startViewTransition = ((run: () => void) => {
        document.documentElement.dataset.morphed = 'yes';
        return start(run);
      }) as typeof start;
    });
    await switchTo(page, 'mac');
    await expect(page.locator('html')).not.toHaveAttribute('data-morphed', 'yes');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await switchTo(page, 'ipad');
    await expect(page.locator('html')).toHaveAttribute('data-morphed', 'yes');
  });
});

test.describe('in the project page', () => {
  test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'each test sets its own window'));

  const ROOMY_PANEL = 720;
  const MAX_UNEVEN = 8;
  const stageOf = (page: Page) => page.locator('.demo-panel .stage');

  for (const height of WINDOW_HEIGHTS) {
    test(`every device is whole in the frame, with even margins, in a window ${height}px tall`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height });
      const frame = await openDemoInProject(page);
      const stage = (await stageOf(page).boundingBox())!;
      const bar = (await page.locator('.demo-panel .bar').boundingBox())!;
      expect(stage.height + bar.height, 'the panel fits the window').toBeLessThanOrEqual(height);
      if (height >= 900) expect(stage.height).toBeGreaterThanOrEqual(ROOMY_PANEL);
      for (const device of DEVICES) {
        await frame.locator(`.device-switch [data-for="${device}"]`).click();
        await expect(frame.locator('html')).toHaveAttribute('data-device', device);
        const room = await frame.locator('html').evaluate(() => {
          const [device, choices] = ['.device', '.device-switch'].map((s) => document.querySelector(s)!.getBoundingClientRect());
          const { clientWidth, clientHeight } = document.documentElement;
          return { above: device.top - choices.bottom, below: clientHeight - device.bottom, left: device.left, right: clientWidth - device.right };
        });
        expect(Math.min(room.above, room.below, room.left, room.right), `${device} is whole: ${JSON.stringify(room)}`).toBeGreaterThan(0);
        expect(Math.abs(room.left - room.right), `${device} is centered`).toBeLessThanOrEqual(1);
        expect(Math.abs(room.above - room.below), `${device}: ${JSON.stringify(room)}`).toBeLessThanOrEqual(MAX_UNEVEN);
      }
    });
  }
});

function tooSmall(page: Page, minTap: number): Promise<string[]> {
  return page.evaluate(
    ([minText, minControl]) => {
      const isShown = (element: Element) => element.checkVisibility() && !element.closest('[aria-hidden="true"] svg');
      const texts = [...document.querySelectorAll('.device *')].filter(
        (el) => isShown(el) && [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim() !== ''),
      );
      const small = texts
        .filter((el) => Number.parseFloat(getComputedStyle(el).fontSize) < minText)
        .map((el) => `${getComputedStyle(el).fontSize} "${el.textContent!.trim()}"`);
      const tight = [...document.querySelectorAll('.device :is(button, a, input)')]
        .filter(isShown)
        .filter((el) => {
          const { width, height } = (el.closest('label:has([type="checkbox"])') ?? el).getBoundingClientRect();
          return Math.min(width, height) < minControl;
        })
        .map((el) => `a small "${el.textContent || el.getAttribute('aria-label') || el.closest('label')?.textContent}"`);
      return [...small, ...tight];
    },
    [MIN_TEXT, minTap] as const,
  );
}

test.describe('on a real phone', () => {
  test.beforeEach(() => test.skip(test.info().project.name !== 'phone', 'these are phone widths'));

  test('there is no frame and no switch, and the app fills the panel', async ({ page }) => {
    const frame = await openDemoInProject(page);
    await expect(frame.locator('.device-switch')).toBeHidden();
    await expect(frame.locator('.status-time')).toBeHidden();
    const [outer, app] = [(await page.locator('iframe').first().boundingBox())!, (await frame.locator('.glass').boundingBox())!];
    expect(Math.round(app.width)).toBe(Math.round(outer.width));
    expect(Math.round(app.height)).toBe(Math.round(outer.height));
    const bar = (await frame.locator('.tabs').boundingBox())!;
    expect(outer.y + outer.height - bar.y - bar.height).toBeLessThan(20);
  });

  test('a saved Mac doesn’t reach the phone', async ({ page }) => {
    await saveProfile(page, { device: 'mac' });
    await openDemo(page);
    await expect(page.getByRole('tablist')).toHaveAttribute('aria-orientation', 'horizontal');
    await expect(page.locator('.tab-group-label').first()).toBeHidden();
    await expect(page.locator('.window-buttons')).toBeHidden();
    expect((await box(page, '.tabs')).height).toBeLessThan(80);
  });

  for (const width of PHONE_WIDTHS) {
    test(`every tab fits at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 600 });
      await openDemo(page);
      for (const name of TABS) {
        await openTab(page, name);
        expect(await overflow(page), name).toBeLessThanOrEqual(0);
        expect(await tooSmall(page, MIN_TAP_ON_PHONE), name).toEqual([]);
        const labels = await page.locator('.tab span').evaluateAll((spans) => spans.map((span) => span.getBoundingClientRect()).map(({ left, right }) => ({ left, right })));
        expect(labels[0].left).toBeGreaterThan(0);
        expect(labels.at(-1)!.right).toBeLessThan(width);
        for (let i = 1; i < labels.length; i += 1) expect(labels[i].left - labels[i - 1].right).toBeGreaterThan(2);
      }
    });
  }
});
