import { expect, test, type Page } from '@playwright/test';
import { CONSULTING_PAGES, SERVICES } from '../../src/data/consulting';
import { START, viewOf } from '../../src/lib/connection-map';
import { SHOW_CONSULTING } from '../../src/data/consulting-switch';
import { layoutShift } from './layout-shift';

test.skip(!SHOW_CONSULTING, 'this build has no consulting section');

const HUB = '/consulting/';
const MAP_PAGES = ['/consulting/internal-software-implementation/', '/consulting/rocketlane-setup/'];
const MIN_TAP_PX = 44;
const cards = (page: Page) => page.locator('.service');
const cell = (page: Page, tool: string, value: string) => page.locator(`[data-tool="${tool}"] [data-value="${value}"]`);

test('the hub shows six skills as headlines, each with its problem, and the whole card opens the service', async ({ page, isMobile }) => {
  await page.goto(HUB);
  expect(await layoutShift(page)).toBe(0);
  await expect(cards(page)).toHaveCount(SERVICES.length);
  for (const [index, { slug, name, problem }] of SERVICES.entries()) {
    const card = cards(page).nth(index);
    await expect(card.getByRole('heading', { level: 2 }).getByRole('link', { name, exact: true })).toHaveAttribute('href', `${HUB}${slug}/`);
    await expect(card.locator('.problem')).toHaveText(`“${problem}”`);
    const [skill, line] = await card.locator('h2, .problem').evaluateAll((all) => all.map((one) => parseFloat(getComputedStyle(one).fontSize)));
    expect(skill! / line!).toBeGreaterThan(1.4);
  }
  const scene = cards(page).nth(1).locator('.scene-box');
  await scene.scrollIntoViewIfNeeded();
  const { x, y, width, height } = (await scene.boundingBox())!;
  const point = [x + width / 2, y + height / 2] as const;
  if (isMobile) await page.touchscreen.tap(...point);
  else await page.mouse.click(...point);
  await expect(page).toHaveURL(`${HUB}${SERVICES[1]!.slug}/`);
});

test('every card on the hub has a moving picture of its own', async ({ page }) => {
  await page.goto(HUB);
  const scenes = await page.locator('.service .scene-box').evaluateAll((all) => all.map((one) => one.getAttribute('data-scene')));
  expect(scenes.every(Boolean)).toBe(true);
  expect(new Set(scenes).size).toBe(SERVICES.length);
  await expect(page.locator('.scene-box iframe').first()).toBeAttached();
});

test('the controls are easy to tap on a phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'tap targets matter on touch screens');
  await page.goto(HUB);
  for (const target of await page.locator('.service, .service .also, .bar button').all()) {
    expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(MIN_TAP_PX);
  }
  await page.goto(MAP_PAGES[0]!);
  for (const button of await page.locator('[data-action]').all()) {
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(MIN_TAP_PX);
  }
});

for (const path of MAP_PAGES) {
  test(`one new launch date reaches every tool: ${path}`, async ({ page }) => {
    await page.goto(path);
    expect(await layoutShift(page)).toBe(0);
    const next = viewOf({ ...START, weeks: 1 });
    await page.getByRole('button', { name: 'Move the launch a week later' }).click();
    await expect(cell(page, 'rocketlane', 'launch')).toHaveText(next.launch);
    await expect(cell(page, 'salesforce', 'migration')).toHaveText(next.migration);
    await expect(cell(page, 'jira', 'migration')).toHaveText(next.migration);
    await expect(page.locator('[data-message]')).toContainText('You changed one date.');
  });
}

test('finishing the migration works by keyboard, tells Salesforce, and keeps the focus on a button', async ({ page }) => {
  await page.goto(MAP_PAGES[1]!);
  await page.getByRole('button', { name: 'Finish the migration' }).focus();
  await page.keyboard.press('Enter');
  await expect(cell(page, 'jira', 'status')).toHaveText('Done');
  await expect(cell(page, 'salesforce', 'status')).toHaveText('Done');
  await expect(page.getByRole('button', { name: 'Move the launch a week later' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Start again' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(cell(page, 'jira', 'status')).toHaveText('In progress');
});

test('nothing on the map or the hub moves for a visitor who asked for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(MAP_PAGES[0]!);
  await page.getByRole('button', { name: 'Move the launch a week later' }).click();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await page.goto(HUB, { waitUntil: 'networkidle' });
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test('without a script, the hub still lists its services and the map shows its first state', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto(MAP_PAGES[0]!);
  await expect(page.locator('[data-map] button').first()).toBeHidden();
  await expect(page.locator('[data-tool]')).toHaveCount(4);
  await page.goto(HUB);
  await expect(page.locator('.service:visible h2 a')).toHaveText(SERVICES.map(({ name }) => name));
  await context.close();
});

const visibleWords = (page: Page) =>
  page.evaluate(() => {
    const main = document.querySelector('main')!;
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    let words = 0;
    while (walker.nextNode()) {
      const parent = walker.currentNode.parentElement!;
      if (parent.closest('script, style, textarea')) continue;
      if (!parent.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      words += walker.currentNode.textContent!.match(/[\p{L}\p{N}][^\s]*/gu)?.length ?? 0;
    }
    return words;
  });
const shownHeight = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((element) => {
    const { top, bottom } = element.getBoundingClientRect();
    return Math.min(bottom, innerHeight) - Math.max(top, 0);
  });
const MAX_WORDS = { hub: 180, servicePage: 220 };
const MIN_SHOWN_PX = 150;

test('the hub is short, with a picture and a skill in the first screen', async ({ page }) => {
  await page.goto(HUB);
  const words = await visibleWords(page);
  expect(words).toBeGreaterThan(50);
  expect(words).toBeLessThanOrEqual(MAX_WORDS.hub);
  expect(await shownHeight(page, '.scene-box')).toBeGreaterThanOrEqual(MIN_SHOWN_PX);
  await expect(cards(page).first().getByRole('heading')).toBeInViewport({ ratio: 1 });
});

for (const { slug } of CONSULTING_PAGES) {
  test(`${slug}: short, with a picture and a way to write in the first screen`, async ({ page }) => {
    await page.goto(`${HUB}${slug}/`);
    const words = await visibleWords(page);
    expect(words).toBeGreaterThan(50);
    expect(words).toBeLessThanOrEqual(MAX_WORDS.servicePage);
    expect(await shownHeight(page, '.specimen, [data-map]')).toBeGreaterThanOrEqual(MIN_SHOWN_PX);
    await expect(page.locator('main').getByRole('button', { name: 'Discuss a project' }).first()).toBeInViewport({ ratio: 1 });
  });
}
