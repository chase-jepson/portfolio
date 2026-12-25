import { gzipSync } from 'node:zlib';
import { expect, test, type FrameLocator, type Locator, type Page, type Response } from '@playwright/test';
import { brokenRules, isPrivateDataMissing, privateRules } from '../unit/helpers/private-data';
import { delayScripts, layoutShift } from './layout-shift';

const PAGE = '/work/winston-adoption/';
const DEMO = '/demos/winston-adoption/';
const RECAP = 'How did your Green Wednesday go?';
const SEARCH = 'What do shoppers search for and not find?';
const BACKSTOCK =
  'Check every hour we’re open. Text me if the floor is out of a product we still have in backstock.';
const WIDTHS = [320, 360, 390, 430, 600, 768, 960, 1024, 1280, 1440];
const PHONE_FRAMES = [
  { width: 348, height: 675 },
  { width: 278, height: 480 },
];
const MAX_GZIP_BYTES = 90 * 1024;
const READY_MAX_MS = 1000;
const FAST_4G = { offline: false, latency: 150, downloadThroughput: 9_000_000 / 8, uploadThroughput: 1_500_000 / 8 };

type Root = Page | FrameLocator;
const isDesktop = () => test.info().project.name === 'desktop';
const isPhone = () => test.info().project.name === 'phone';
const slide = (root: Root) => root.locator('.wa-slide[data-current]');
const headline = (root: Root) => slide(root).locator('h2');
const status = (root: Root) => root.locator('[data-status]');
const BANNER_LINE = 'This banner opens a chat with a question ready to send. I wrote sample questions for this demo.';
const storeSwitch = (root: Root) => root.getByRole('switch', { name: 'Online store in the chosen group' });
const part = (root: Root, name: string) => root.getByRole('tab', { name: new RegExp(name) });

const WEBINAR = 'One Friday at a dispensary, run two ways.';
const popup = (root: Root, name: string) => root.getByRole('dialog', { name });
const launcher = (root: Root) => root.getByRole('button', { name: 'Open Green Wednesday recap' });
const pick = (root: Root, name: string) => root.getByRole('radio', { name }).check();
const counts = (root: Root) =>
  root.locator('[data-counts] > div:not(.wp-log__outside)').evaluateAll((rows) => rows.map((row) => `${row.children[0]!.textContent}: ${row.children[1]!.textContent}`));

async function openDemo(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto(DEMO);
  await expect(page.locator('#demo')).toHaveAttribute('data-ready', 'true');
  return errors;
}

async function openWithClock(page: Page) {
  await page.clock.install({ time: 0 });
  const errors = await openDemo(page);
  const now = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(now + 100);
  return errors;
}

async function openOnProjectPage(page: Page) {
  await page.goto(PAGE);
  await page.locator('.demo-panel').scrollIntoViewIfNeeded();
  const frame = page.frameLocator('.demo-panel iframe:visible');
  await expect(frame.locator('#demo')).toHaveAttribute('data-ready', 'true');
  return frame;
}

test('one switch, and the same home page asks a different first question', async ({ page }) => {
  const frame = await openOnProjectPage(page);
  await expect(headline(frame)).toHaveText(RECAP);
  await expect(frame.locator('[data-rotation] li').first()).toContainText('Holiday recap');
  await expect(frame.locator('[data-why]')).toContainText('Green Wednesday is the big cannabis shopping day before Thanksgiving.');
  await expect(frame.locator('[data-november]')).toHaveText('On November 18, I took the win-back slide out because the feature behind it wasn’t open to everyone yet.');

  await storeSwitch(frame).check();
  await expect(headline(frame)).toHaveText(SEARCH);
  await expect(frame.locator('[data-rotation] li').first()).toContainText('Empty searches20 s');
  await expect(frame.locator('[data-rotation]')).not.toContainText('Holiday recap');
  await expect(frame.locator('[data-gone]')).toHaveText('Not for this store: Holiday recap.');
  await expect(frame.locator('[data-why]')).toContainText('This store qualifies for the search slide.');
  await expect(frame.locator('.wa-dot[aria-current] .wa-dot__mark')).toHaveCSS('width', '16px');
  await expect(frame.locator('.wa-dot')).toHaveCount(5);
  await expect(frame.locator('[data-rotation] li')).toHaveText(['Empty searches20 s', 'Pricing report10 s', 'Vendor to call10 s', 'Catalog audit10 s', 'General introduction10 s']);
  if (!isPrivateDataMissing) expect(brokenRules((await frame.locator('.wa-slide').allTextContents()).join('\n'), privateRules('winston-adoption-slides'))).toEqual([]);

  await storeSwitch(frame).uncheck();
  await expect(headline(frame)).toHaveText(RECAP);
  await expect(frame.locator('[data-rotation]')).not.toContainText('Empty searches');
  await expect(frame.locator('[data-gone]')).toHaveText('Not for this store: Empty searches.');
});

test('where the rebuild stops, a button leads to a part that the visitor has not seen', async ({ page }) => {
  await openDemo(page);
  const wayOn = page.locator('[data-stop]').getByRole('button');
  const send = () => page.getByRole('button', { name: 'Send', exact: true }).click();
  await slide(page).getByRole('button', { name: 'See my Green Wednesday recap' }).click();
  await send();
  await expect(wayOn).toHaveText('Next: the popups');
  await wayOn.click();
  await expect(part(page, 'Popups')).toHaveAttribute('aria-selected', 'true');
  await expect(part(page, 'Popups')).toBeFocused();

  await part(page, 'Home page').click();
  await slide(page).getByRole('button', { name: 'See my Green Wednesday recap' }).click();
  await send();
  await expect(wayOn).toHaveText('Next: the starter tasks');
  await wayOn.click();
  await page.getByRole('button', { name: 'Set up Backstock alert' }).click();
  await send();
  await expect(wayOn).toHaveText('Back to the banner');
  await expect(wayOn).toBeInViewport({ ratio: 1 });
  await wayOn.click();
  await expect(part(page, 'Home page')).toHaveAttribute('aria-selected', 'true');
});

test('the line about the chat fits whichever banner opened it', async ({ page }) => {
  const frame = await openOnProjectPage(page);
  await slide(frame).getByRole('button', { name: 'See my Green Wednesday recap' }).click();
  await expect(frame.getByLabel('Message to Winston')).toHaveValue(/Green Wednesday/);
  await expect(frame.locator('[data-line]')).toHaveText(BANNER_LINE);
});

test('the example opens, the question goes into a new chat, and a starter task writes its request', async ({ page }) => {
  const frame = await openOnProjectPage(page);
  await storeSwitch(frame).check();
  await slide(frame).getByRole('button', { name: 'See an example' }).click();
  const dialog = frame.getByRole('dialog', { name: SEARCH });
  await expect(dialog.locator('tr')).toHaveText(['sugar free gummies46 searches', 'cbn31 searches', '5 pack prerolls22 searches']);
  await expect(status(frame)).toHaveText('Paused while the example is open.');
  await dialog.getByRole('button', { name: 'Ask Winston' }).click();

  await expect(frame.getByRole('heading', { name: 'New chat' })).toBeVisible();
  await expect(frame.getByLabel('Message to Winston')).toHaveValue('Which searches on my online menu found nothing last month?');
  await expect(frame.locator('[data-line]')).toHaveText(BANNER_LINE);

  await part(frame, 'Starter tasks').click();
  await expect(frame.locator('.wa-task')).toHaveCount(4);
  await frame.getByRole('button', { name: 'Show all 8' }).click();
  await expect(frame.locator('.wa-task')).toHaveCount(8);
  await expect(frame.locator('.wa-task__ok')).toHaveCount(4);
  await frame.getByRole('button', { name: 'Show fewer' }).click();
  await expect(frame.locator('.wa-task')).toHaveCount(4);

  await frame.getByRole('button', { name: 'Set up Backstock alert' }).click();
  await expect(frame.getByRole('heading', { name: /Backstock alert · [A-Z][a-z]+ \d+/ })).toBeVisible();
  await expect(frame.getByLabel('Message to Winston')).toHaveValue(BACKSTOCK);
  await expect(frame.locator('[data-line]')).toContainText('Nothing runs until it’s sent.');
  await frame.getByRole('button', { name: 'Send' }).click();
  await expect(frame.locator('[data-sent]')).toHaveText(BACKSTOCK);
  await expect(frame.locator('[data-stop]')).toContainText('This is where the rebuild stops.');
  await expect(frame.getByRole('button', { name: 'Send' })).toBeDisabled();

  await part(frame, 'Home page').click();
  await expect(headline(frame)).toHaveText(SEARCH);
});

test('the campaign slide waits 20 seconds, the others 10, and after the last one the first comes back', async ({ page }) => {
  test.skip(!isDesktop(), 'timing does not depend on the device');
  await openWithClock(page);
  await expect(status(page)).toHaveText('Slide 1. It stays 20 seconds.');
  await page.clock.runFor(18_000);
  await expect(headline(page)).toHaveText(RECAP);
  await page.clock.runFor(2_500);
  await expect(headline(page)).toHaveText('How do you compare to the competition?');
  await expect(status(page)).toHaveText('Slide 2. It stays 10 seconds.');
  await page.clock.runFor(7_000);
  await expect(slide(page)).toHaveAttribute('data-slide', 'pricing');
  for (const id of ['vendor', 'audit', 'hello', 'holiday-recap']) {
    await page.clock.runFor(10_000);
    await expect(slide(page)).toHaveAttribute('data-slide', id);
  }
  await expect(page.locator('.wa-dot[aria-current]')).toHaveAccessibleName('Slide 1: Holiday recap');

  await page.locator('.wa-dot').nth(2).click();
  await expect(slide(page)).toHaveAttribute('data-slide', 'vendor');
  await page.clock.runFor(9_500);
  await expect(slide(page)).toHaveAttribute('data-slide', 'vendor');
});

test('it waits for an open example, the keyboard, and a hidden tab, and then gives the slide its full time', async ({ page }) => {
  test.skip(!isDesktop(), 'timing does not depend on the device');
  await openWithClock(page);
  await page.clock.runFor(15_000);
  await slide(page).getByRole('button', { name: 'See an example' }).click();
  await page.clock.runFor(60_000);
  await expect(headline(page)).toHaveText(RECAP);
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await expect(status(page)).toHaveText('Slide 1. It stays 20 seconds.');
  await page.clock.runFor(19_500);
  await expect(headline(page)).toHaveText(RECAP);
  await page.clock.runFor(1_000);
  await expect(slide(page)).toHaveAttribute('data-slide', 'pricing');

  await page.locator('#demo').click({ position: { x: 5, y: 5 } });
  for (let n = 0; n < 12 && !(await page.evaluate(() => !!document.activeElement?.closest('.wa-banner'))); n += 1) {
    await page.keyboard.press('Tab');
  }
  await expect(status(page)).toHaveText('Paused while you use the keyboard in the banner.');
  await page.clock.runFor(30_000);
  await expect(slide(page)).toHaveAttribute('data-slide', 'pricing');
  await storeSwitch(page).focus();
  await expect(status(page)).toHaveText('Slide 2. It stays 10 seconds.');

  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(status(page)).toHaveText('Paused while this tab is hidden.');
  await page.clock.runFor(30_000);
  await expect(slide(page)).toHaveAttribute('data-slide', 'pricing');
});

test('a mouse click on a dot does not stop the rotation', async ({ page }) => {
  test.skip(!isDesktop(), 'timing does not depend on the device');
  await openWithClock(page);
  await page.locator('.wa-dot').nth(2).click();
  await expect(status(page)).toHaveText('Slide 3. It stays 10 seconds.');
  await page.clock.runFor(10_500);
  await expect(slide(page)).toHaveAttribute('data-slide', 'audit');
});

test('a pause button holds the banner until the visitor plays it again', async ({ page }) => {
  test.skip(!isDesktop(), 'timing does not depend on the device');
  await openWithClock(page);
  await page.getByRole('button', { name: 'Pause the banner' }).click();
  await page.clock.runFor(200);
  await expect(status(page)).toHaveText('Paused.');
  await page.clock.runFor(60_000);
  await expect(headline(page)).toHaveText(RECAP);
  await page.locator('.wa-dot').nth(2).click();
  await page.clock.runFor(30_000);
  await expect(slide(page)).toHaveAttribute('data-slide', 'vendor');
  await part(page, 'Starter tasks').click();
  await part(page, 'Home page').click();
  await page.clock.runFor(30_000);
  await expect(headline(page)).toHaveText(RECAP);
  await page.getByRole('button', { name: 'Play the banner' }).click();
  await page.clock.runFor(200);
  await page.clock.runFor(20_500);
  await expect(slide(page)).toHaveAttribute('data-slide', 'pricing');
});

test('reduced motion: the banner never turns, and nothing moves', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openWithClock(page);
  await expect(status(page)).toHaveText('Not rotating: your device asks for less motion.');
  await page.clock.runFor(120_000);
  await expect(headline(page)).toHaveText(RECAP);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);

  await storeSwitch(page).check();
  await slide(page).getByRole('button', { name: 'See an example' }).click();
  await page.clock.runFor(200);
  await expect(page.getByRole('dialog').locator('tr').last()).toHaveText('5 pack prerolls22 searches');
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await page.clock.runFor(200);
  await part(page, 'Starter tasks').click();
  await page.getByRole('button', { name: 'Set up Morning sales report' }).click();
  await page.clock.runFor(200);
  await expect(page.getByLabel('Message to Winston')).toHaveValue(/same weekday last week\.$/);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test('keyboard: arrows move between the three parts, and every control works with Enter', async ({ page }) => {
  await openDemo(page);
  await part(page, 'Home page').focus();
  await page.keyboard.press('ArrowRight');
  await expect(part(page, 'Popups')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(part(page, 'Starter tasks')).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Scheduled', level: 1 })).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(part(page, 'Home page')).toHaveAttribute('aria-selected', 'true');

  await page.keyboard.press('Tab');
  await expect(storeSwitch(page)).toBeFocused();
  await page.keyboard.press('Space');
  await expect(headline(page)).toHaveText(SEARCH);
  await slide(page).getByRole('button', { name: 'See an example' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(slide(page).getByRole('button', { name: 'See an example' })).toBeFocused();
  expect(await page.locator('.wa-slide:not([data-current]) button').evaluateAll((buttons) => buttons.every((button) => button.closest('[inert]')))).toBe(true);
});

test('every slide fits in the banner, and the banner keeps one height, at every width', async ({ page }) => {
  test.skip(!isDesktop(), 'sets its own widths');
  for (const width of [278, 300, 348, 390, 500, 640, 700, 761, 860, 919, 920, 1038]) {
    await page.setViewportSize({ width, height: 800 });
    await openDemo(page);
    const heights = new Set<number>();
    for (const store of [false, true]) {
      await storeSwitch(page).setChecked(store);
      for (let dot = 0; dot < 5; dot += 1) {
        await page.locator('.wa-dot').nth(dot).click();
        const fit = await page.locator('.wa-banner').evaluate((banner) => {
          const box = banner.getBoundingClientRect();
          const current = banner.querySelector('.wa-slide[data-current]')!;
          const parts = [...current.querySelectorAll('h2, p, button, .wa-peek')].map((part) => part.getBoundingClientRect());
          const dots = banner.querySelector('.wa-dots')!.getBoundingClientRect();
          const overlapsDots = parts.some((part) => part.width > 0 && part.right > dots.left && part.left < dots.right && part.bottom > dots.top && part.top < dots.bottom);
          const outside = parts.some((part) => part.width > 0 && (part.left < box.left || part.right > box.right + 0.5 || part.bottom > box.bottom + 0.5));
          return { height: Math.round(box.height), overlapsDots, outside, sideways: banner.scrollWidth - banner.clientWidth };
        });
        heights.add(fit.height);
        expect(fit, `${width}px, slide ${dot + 1}, ${store ? 'online' : 'shops'}`).toMatchObject({ overlapsDots: false, outside: false, sideways: 0 });
      }
    }
    expect([...heights], `heights at ${width}px`).toHaveLength(1);
    if (width >= 920) expect([...heights]).toEqual([196]);
  }
});

test('no sideways scroll, on the page or in the demo, in every part', async ({ page }) => {
  test.skip(!isDesktop(), 'sets its own widths');
  const overflow = (locator: Locator) => locator.evaluate((element) => element.scrollWidth - element.clientWidth);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(PAGE);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `page at ${width}px`).toBeLessThanOrEqual(width);
    await page.locator('.demo-panel').scrollIntoViewIfNeeded();
    const frame = page.frameLocator('.demo-panel iframe:visible');
    await expect(frame.locator('#demo')).toHaveAttribute('data-ready', 'true');
    const check = async (state: string) => {
      expect(await overflow(frame.locator('html')), `${state} at ${width}px`).toBeLessThanOrEqual(0);
      for (const part of await frame.locator('.wa-banner, .wa-winston__main, .wa-strip, .wp, .wp-stage, .wp-popup, .wp-log').all()) {
        expect(await overflow(part), `${state}, a part at ${width}px`).toBeLessThanOrEqual(0);
      }
    };
    await check('home page');
    await storeSwitch(frame).check();
    await slide(frame).getByRole('button', { name: 'See an example' }).click();
    await check('example');
    await frame.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
    await part(frame, 'Popups').click();
    await expect(popup(frame, RECAP)).toBeVisible();
    await check('recap popup');
    await popup(frame, RECAP).getByRole('button', { name: 'Close recap' }).click();
    await check('corner card');
    await pick(frame, 'Webinar invitation');
    await check('webinar popup');
    await popup(frame, WEBINAR).getByRole('button', { name: 'Register' }).click();
    await check('after Register');
    await part(frame, 'Starter tasks').click();
    await frame.getByRole('button', { name: 'Show all 8' }).click();
    await check('starter tasks');
    await frame.getByRole('button', { name: 'Set up Win-back campaign' }).click();
    await frame.getByRole('button', { name: 'Send' }).click();
    await check('chat');
  }
});

for (const { width, height } of PHONE_FRAMES) {
  test(`a phone frame of ${width} by ${height}: the switch and the question show at once, and every target is 44 px`, async ({ page }) => {
    test.skip(!isPhone(), 'phone sizes');
    await page.setViewportSize({ width, height });
    await openDemo(page);
    await expect(storeSwitch(page)).toBeInViewport();
    await expect(headline(page)).toBeInViewport({ ratio: 1 });
    await storeSwitch(page).check();
    await expect(headline(page)).toHaveText(SEARCH);
    await expect(headline(page)).toBeInViewport({ ratio: 1 });

    const tooSmall = () =>
      page.locator('button:visible, [role="switch"], textarea:visible').evaluateAll((controls) =>
        controls
          .filter((control) => !control.closest('[inert]'))
          .filter((control) => {
            const box = (control.closest('label') ?? control).getBoundingClientRect();
            const isText = control.matches('textarea');
            return box.height < 44 || (isText && parseFloat(getComputedStyle(control).fontSize) < 16);
          })
          .map((control) => `${control.getAttribute('aria-label') ?? control.textContent} ${control.getBoundingClientRect().height}`),
      );
    expect(await tooSmall(), 'home page').toEqual([]);
    await part(page, 'Popups').click();
    await expect(popup(page, RECAP)).toBeVisible();
    expect(await tooSmall(), 'recap popup').toEqual([]);
    await pick(page, 'Webinar invitation');
    expect(await tooSmall(), 'webinar popup').toEqual([]);
    await part(page, 'Starter tasks').click();
    await page.getByRole('button', { name: 'Show all 8' }).click();
    expect(await tooSmall(), 'starter tasks').toEqual([]);
    await page.getByRole('button', { name: 'Set up Huddle pairings' }).click();
    expect(await tooSmall(), 'chat').toEqual([]);
  });
}

test('the Scheduled page keeps the measured sizes of the live one', async ({ page }) => {
  test.skip(!isDesktop(), 'the original was measured in one window');
  await page.setViewportSize({ width: 1456, height: 1056 });
  await openDemo(page);
  await part(page, 'Starter tasks').click();
  await page.getByRole('button', { name: 'Show all 8' }).click();
  const size = async (locator: Locator) => {
    const { width, height } = (await locator.boundingBox())!;
    return [Math.round(width), Math.round(height)];
  };
  expect(await size(page.locator('.wa-side'))).toEqual([256, 1000]);
  expect(await size(page.getByRole('button', { name: 'New task in chat' }))).toEqual([169, 44]);
  expect(await size(page.locator('.wa-tasks').first())).toEqual([1024, 147]);
  expect(await size(page.locator('.wa-task').first())).toEqual([1022, 72]);
  expect(await size(page.getByRole('button', { name: 'Set up Morning sales report' }))).toEqual([85, 40]);
  expect(await size(page.locator('.wa-task__ok').first())).toEqual([106, 24]);
  expect(await size(page.locator('.wa-menu__item[aria-current]'))).toEqual([239, 40]);
  const h1 = await page.getByRole('heading', { name: 'Scheduled', level: 1 }).evaluate((element) => getComputedStyle(element).fontSize);
  expect(h1).toBe('32px');
});

async function tabTo(page: Page, locator: Locator) {
  for (let n = 0; n < 20 && !(await locator.evaluate((element) => element === document.activeElement)); n += 1) {
    await page.keyboard.press('Tab');
  }
  await expect(locator).toBeFocused();
}

const ring = (locator: Locator) =>
  locator.evaluate((element) => {
    const { outlineColor, outlineStyle, outlineWidth } = getComputedStyle(element);
    return { outlineColor, outlineStyle, outlineWidth };
  });

test('the keyboard ring shows on every slide: white on green and navy, navy on cream', async ({ page }) => {
  test.skip(!isDesktop(), 'the colors do not depend on the device');
  await openDemo(page);
  const white = { outlineColor: 'rgb(255, 255, 255)', outlineStyle: 'solid', outlineWidth: '2px' };
  const navy = { outlineColor: 'rgb(27, 41, 66)', outlineStyle: 'solid', outlineWidth: '2px' };
  const example = slide(page).getByRole('button', { name: 'See an example' });
  await tabTo(page, example);
  expect(await ring(example), 'green holiday recap').toEqual(white);
  await tabTo(page, page.locator('.wa-dot').first());
  expect(await ring(page.locator('.wa-dot').first()), 'a dot on the green slide').toEqual(white);

  const pricing = page.locator('.wa-dot').nth(1);
  await tabTo(page, pricing);
  await page.keyboard.press('Enter');
  await expect(slide(page)).toHaveAttribute('data-slide', 'pricing');
  expect(await ring(pricing), 'a dot on the navy slide').toEqual(white);

  const hello = page.locator('.wa-dot').nth(4);
  await tabTo(page, hello);
  await page.keyboard.press('Enter');
  await expect(slide(page)).toHaveAttribute('data-slide', 'hello');
  await page.keyboard.press('Shift+Tab');
  const main = slide(page).getByRole('button', { name: 'Open Winston' });
  await tabTo(page, main);
  expect(await ring(main), 'the parchment general slide').toEqual(navy);
});

test('it waits while the banner is off screen, and gives the slide its full time when it comes back', async ({ page }) => {
  test.skip(!isDesktop(), 'sets its own window');
  await page.setViewportSize({ width: 1038, height: 300 });
  await openWithClock(page);
  await page.clock.runFor(15_000);
  await page.locator('.wa-home').evaluate((home) => home.scrollTo({ top: home.scrollHeight }));
  await expect(status(page)).toHaveText('Paused while the banner is off screen.');
  await page.clock.runFor(30_000);
  await expect(headline(page)).toHaveText(RECAP);
  await page.locator('.wa-home').evaluate((home) => home.scrollTo({ top: 0 }));
  await expect(status(page)).toHaveText('Slide 1. It stays 20 seconds.');
  await page.clock.runFor(19_000);
  await expect(headline(page)).toHaveText(RECAP);
  await page.clock.runFor(2_000);
  await expect(slide(page)).toHaveAttribute('data-slide', 'pricing');
});

test('the December banner shows its own example card with a live zero-result search', async ({ page }) => {
  test.skip(!isDesktop(), 'the compact banner uses an example button');
  await openWithClock(page);
  await expect(slide(page)).toHaveCSS('background-color', 'rgb(14, 79, 59)');
  await expect(slide(page).locator('.wa-peek')).toHaveCSS('height', '162px');
  await storeSwitch(page).check();
  await expect(slide(page)).toHaveCSS('background-color', 'rgb(27, 41, 66)');
  await expect(slide(page).locator('.wa-peek__result')).toContainText('0 products');
  await page.clock.runFor(4500);
  await expect(slide(page).locator('.wa-peek__query')).toHaveText('cbn');
});

test('the search example types its three searches one by one', async ({ page }) => {
  test.skip(!isDesktop(), 'timing does not depend on the device');
  await openWithClock(page);
  await storeSwitch(page).check();
  await slide(page).getByRole('button', { name: 'See an example' }).click();
  await page.clock.runFor(160);
  const rows = page.getByRole('dialog').locator('tr');
  await expect(rows.first().locator('th')).toHaveText(/^sugar/);
  await expect(rows.first().locator('th')).not.toHaveText('sugar free gummies');
  await expect(rows.first().locator('td')).toHaveText('');
  await expect(rows.last()).toHaveText('');
  await page.clock.runFor(2_000);
  await expect(rows).toHaveText(['sugar free gummies46 searches', 'cbn31 searches', '5 pack prerolls22 searches']);
});

for (const { width, height } of PHONE_FRAMES) {
  test(`a phone frame of ${width} by ${height}: each task's person stays on its title's line, and the example's words keep apart`, async ({ page }) => {
    test.skip(!isPhone(), 'phone sizes');
    await page.setViewportSize({ width, height });
    await openDemo(page);
    await storeSwitch(page).check();
    await slide(page).getByRole('button', { name: 'See an example' }).click();
    const rows = page.getByRole('dialog').locator('tr');
    await expect(rows.last()).toHaveText('5 pack prerolls22 searches');
    const gaps = await rows.evaluateAll((all) =>
      all.map((row) => {
        const box = (cell: Element) => {
          const range = document.createRange();
          range.selectNodeContents(cell);
          return range.getBoundingClientRect();
        };
        return Math.round(box(row.querySelector('td')!).left - box(row.querySelector('th')!).right);
      }),
    );
    for (const gap of gaps) expect(gap, `room between the search and its count: ${gaps.join(', ')}`).toBeGreaterThanOrEqual(12);
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();

    await part(page, 'Starter tasks').click();
    await page.getByRole('button', { name: 'Show all 8' }).click();
    for (const row of await page.locator('.wa-task').all()) {
      const person = row.locator('.wa-task__person');
      if ((await person.count()) === 0) continue;
      const [title, who] = await Promise.all([row.locator('.wa-task__title').boundingBox(), person.boundingBox()]);
      const middle = (box: { y: number; height: number }) => box.y + box.height / 2;
      expect(Math.abs(middle(title!) - middle(who!)), `${await row.locator('.wa-task__title').textContent()}: person on the title's line`).toBeLessThan(6);
    }
  });
}

test('loading never shifts the layout', async ({ page }) => {
  await delayScripts(page);
  await openDemo(page);
  expect(await layoutShift(page)).toBe(0);
});

test('loads fast on 4G, within its size budget, and asks nobody else for anything', async ({ page }) => {
  test.skip(!isDesktop(), 'does not depend on the device');
  const responses: Response[] = [];
  page.on('response', (response) => responses.push(response));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', FAST_4G);
  const times: number[] = [];
  for (let run = 0; run < 3; run += 1) {
    await page.goto('about:blank');
    responses.length = 0;
    await page.goto(DEMO, { waitUntil: 'commit' });
    times.push(await page.evaluate(() => new Promise<number>((resolve) => {
      const check = () => (document.querySelector('[data-ready="true"]') ? resolve(performance.now()) : requestAnimationFrame(check));
      check();
    })));
  }
  await page.waitForLoadState('networkidle');
  const sizes = await Promise.all(responses.map(async (response) => gzipSync(await response.body()).length));
  const total = sizes.reduce((sum, each) => sum + each, 0);
  const median = times.toSorted((a, b) => a - b)[1]!;
  console.log(`winston-adoption on fast 4G: ${times.map(Math.round).join(', ')} ms, ${total} bytes gzip`);
  expect(median).toBeLessThan(READY_MAX_MS);
  expect(total).toBeLessThanOrEqual(MAX_GZIP_BYTES);
  const { host } = new URL(page.url());
  expect(responses.filter((response) => new URL(response.url()).host !== host)).toEqual([]);
});

test('no errors in the console on the whole path', async ({ page }) => {
  const errors = await openDemo(page);
  await storeSwitch(page).check();
  await slide(page).getByRole('button', { name: 'See my missed searches' }).click();
  await part(page, 'Starter tasks').click();
  await page.getByRole('button', { name: 'New task in chat' }).click();
  await expect(page.getByLabel('Message to Winston')).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Send' })).toBeDisabled();
  await page.getByLabel('Message to Winston').fill('What sold best yesterday?');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.locator('[data-sent]')).toHaveText('What sold best yesterday?');
  expect(errors).toEqual([]);
});

test('without JavaScript, the banner still shows, with a line on what the demo does', async ({ browser, baseURL }) => {
  test.skip(!isDesktop(), 'does not depend on the device');
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto(DEMO);
  await expect(page.locator('.no-script')).toBeVisible();
  await expect(page.locator('.no-script')).toContainText('This demo needs JavaScript.');
  await expect(headline(page)).toHaveText(RECAP);
  await context.close();
});

test('the holiday recap closes, waits in the corner, and comes back', async ({ page }) => {
  const frame = await openOnProjectPage(page);
  await part(frame, 'Popups').click();
  await expect(popup(frame, RECAP)).toBeInViewport();
  await popup(frame, RECAP).getByRole('button', { name: 'Close recap' }).click();
  await expect(popup(frame, RECAP)).toBeHidden();
  await expect(launcher(frame)).toBeInViewport({ ratio: 0.99 });
  await expect(launcher(frame)).toBeFocused();
  await launcher(frame).click();
  await expect(popup(frame, RECAP)).toBeInViewport();
  await expect(frame.locator('[data-events] li')).toHaveText(['Popup shown', 'Corner card clicked', 'Closed', 'Popup shown']);
  expect(await counts(frame)).toEqual(['Popup views: 2', 'Corner card clicks: 1', '“See my recap” clicks, in the popup: 0', '“Sign up free” clicks: 0']);
});

test('each button of the recap gets its own row and its own line in the log', async ({ page }) => {
  await openDemo(page);
  await part(page, 'Popups').click();
  await popup(page, RECAP).getByRole('button', { name: 'Sign up free' }).click();
  await expect(page.locator('[data-events] li').first()).toHaveText('“Sign up free” clicked');
  expect(await counts(page)).toEqual(['Popup views: 1', 'Corner card clicks: 0', '“See my recap” clicks, in the popup: 0', '“Sign up free” clicks: 1']);
  await launcher(page).click();
  await popup(page, RECAP).getByRole('button', { name: 'See my recap' }).click();
  await expect(page.locator('[data-events] li').first()).toHaveText('“See my recap” clicked');
  expect(await counts(page)).toEqual(['Popup views: 2', 'Corner card clicks: 1', '“See my recap” clicks, in the popup: 1', '“Sign up free” clicks: 1']);

  await pick(page, 'Webinar invitation');
  await popup(page, WEBINAR).getByRole('button', { name: 'Remind me later' }).click();
  await expect(page.locator('[data-events] li').first()).toHaveText('“Remind me later”: back in a day');
});

for (const x of [0.1, 0.3, 0.5, 0.7, 0.9]) {
  test(`a double click opens or closes a popup once, and never presses what appears under the pointer: card at ${x}`, async ({ page }) => {
    await openDemo(page);
    await part(page, 'Popups').click();
    const close = page.getByRole('button', { name: 'Close recap' });
    const lines = page.locator('[data-events] li');
    let seen = 1;
    for (const y of [0.15, 0.5, 0.85]) {
      await close.click();
      const { width, height } = (await launcher(page).boundingBox())!;
      await launcher(page).dblclick({ position: { x: width * x, y: height * y } });
      seen += 3;
      await expect(lines, `card at ${x}, ${y}`).toHaveCount(seen);
      await expect(popup(page, RECAP)).toBeVisible();
    }
    await popup(page, RECAP).getByRole('button', { name: 'See my recap' }).dblclick();
    await expect(lines).toHaveCount(seen + 1);
    await expect(popup(page, RECAP)).toBeHidden();
  });
}

test('the popups never scroll the project page', async ({ page }) => {
  const frame = await openOnProjectPage(page);
  const push = (button: Locator) => button.evaluate((element: HTMLElement) => element.click());
  await page.evaluate(() => scrollBy(0, -200));
  const scrolled = await page.evaluate(() => scrollY);
  await push(part(frame, 'Popups'));
  await expect(popup(frame, RECAP)).toBeVisible();
  await push(frame.getByRole('button', { name: 'Close recap' }));
  await expect(launcher(frame)).toBeFocused();
  await push(launcher(frame));
  await expect(popup(frame, RECAP)).toBeFocused();
  await push(frame.getByRole('radio', { name: 'Webinar invitation' }));
  await push(popup(frame, WEBINAR).getByRole('button', { name: 'Register' }));
  await expect(frame.getByRole('button', { name: 'Show the popup again' })).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(scrolled);
});

test('Register and Sign in on the webinar popup are recorded apart, and neither one leaves the page', async ({ page }) => {
  const frame = await openOnProjectPage(page);
  const elsewhere: string[] = [];
  page.on('request', (request) => new URL(request.url()).host !== new URL(page.url()).host && elsewhere.push(request.url()));
  page.context().on('page', (opened) => elsewhere.push(opened.url()));
  await part(frame, 'Popups').click();
  await pick(frame, 'Webinar invitation');
  await popup(frame, WEBINAR).getByRole('button', { name: 'Register' }).click();
  expect(await counts(frame)).toEqual(['Popup views: 1', '“Register” clicks: 1', '“Sign in” clicks: 0']);
  await expect(frame.locator('[data-after]')).toContainText('Here, nobody gets registered.');
  await frame.getByRole('button', { name: 'Show the popup again' }).click();
  await popup(frame, WEBINAR).getByRole('button', { name: 'Sign in with Treez' }).click();
  expect(await counts(frame)).toEqual(['Popup views: 2', '“Register” clicks: 1', '“Sign in” clicks: 1']);
  await expect(frame.locator('[data-pendo]')).toContainText('Pendo’s own report would say “2 clicks.”');
  await expect(frame.locator('.wp-log__outside')).toContainText('Registrations');
  await expect(frame.locator('.wp-log__outside dd')).toHaveText('not counted here');

  await part(frame, 'Home page').click();
  await part(frame, 'Popups').click();
  expect(await counts(frame)).toEqual(['Popup views: 2', '“Register” clicks: 1', '“Sign in” clicks: 1']);
  expect(elsewhere).toEqual([]);
  await expect(frame.locator('.wp a')).toHaveCount(0);
});

test('keyboard: the arrows pick a campaign, Escape closes its popup, and the focus follows', async ({ page }) => {
  await openDemo(page);
  await part(page, 'Popups').focus();
  await page.keyboard.press('Enter');
  await expect(popup(page, RECAP)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(popup(page, RECAP)).toBeHidden();
  await expect(launcher(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(popup(page, RECAP)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Close recap' })).toBeFocused();

  await page.getByRole('radio', { name: 'Holiday recap' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(popup(page, WEBINAR)).toBeVisible();
  await popup(page, WEBINAR).getByRole('button', { name: 'Remind me later' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Show the popup again' })).toBeFocused();
  expect(await counts(page)).toEqual(['Popup views: 1', '“Register” clicks: 0', '“Sign in” clicks: 0']);
});

test('the popups load only when a visitor opens them, and nothing moves under reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const files: string[] = [];
  page.on('request', (request) => files.push(new URL(request.url()).pathname));
  await openDemo(page);
  expect(files.filter((file) => /Popups/.test(file))).toEqual([]);
  await part(page, 'Popups').click();
  await expect(popup(page, RECAP)).toBeVisible();
  expect(files.filter((file) => /Popups/.test(file)).length).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

for (const { width, height } of PHONE_FRAMES) {
  test(`a phone frame of ${width} by ${height}: each popup starts at its top, and what follows a press is in view`, async ({ page }) => {
    test.skip(!isPhone(), 'phone sizes');
    await page.setViewportSize({ width, height });
    await openDemo(page);
    await part(page, 'Popups').click();
    await popup(page, RECAP).getByRole('button', { name: 'Close recap' }).click();
    await expect(launcher(page)).toBeInViewport({ ratio: 0.99 });
    await launcher(page).click();
    await expect(page.getByRole('button', { name: 'Close recap' })).toBeInViewport({ ratio: 0.99 });
    await page.locator('.wp').evaluate((part) => part.scrollTo({ top: part.scrollHeight }));
    await pick(page, 'Webinar invitation');
    await expect(page.getByRole('button', { name: 'Close invitation' })).toBeInViewport({ ratio: 0.99 });
    await expect(popup(page, WEBINAR).getByRole('button', { name: 'Register' })).toBeInViewport({ ratio: 0.99 });
    await popup(page, WEBINAR).getByRole('button', { name: 'Register' }).click();
    await expect(page.locator('[data-after]')).toBeInViewport({ ratio: 0.99 });
    await expect(page.locator('[data-tally]')).toHaveText('Simulated log: Register 1 · Sign in 0');
    await expect(page.locator('[data-tally]')).toBeInViewport({ ratio: 0.99 });
    await pick(page, 'Holiday recap');
    await popup(page, RECAP).getByRole('button', { name: 'Sign up free' }).click();
    await expect(page.locator('[data-tally]')).toHaveText('Simulated log: Corner card 1 · See my recap 0 · Sign up free 1');
    await expect(page.locator('[data-tally]')).toBeInViewport({ ratio: 0.99 });
  });
}
