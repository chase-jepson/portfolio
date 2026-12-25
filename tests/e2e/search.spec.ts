import { expect, test, type Page } from '@playwright/test';
import { PROJECTS, WORK } from './helpers/pages';
import { layoutShift } from './layout-shift';
import { career } from '../../src/data/career';
import { site } from '../../src/data/site';


const ALL = PROJECTS.length + WORK.length;
const box = (page: Page) => page.getByRole('searchbox', { name: 'Search for' });
const shown = (page: Page) => page.locator('[data-results] .card:visible');
const tool = (page: Page, name: string) => page.locator(`[data-tool="${name}"]`);
const openAll = async (page: Page) => {
  for (const more of await page.locator('[data-more]').all()) await more.click();
};
const status = (page: Page) => page.locator('[data-status]');

test('starts with every project, and nothing moves while it loads', async ({ page }) => {
  await page.goto('/search/', { waitUntil: 'networkidle' });
  await expect(shown(page)).toHaveCount(ALL);
  await expect(status(page)).toHaveText(`All ${ALL} projects`);
  expect(await layoutShift(page)).toBe(0);
});

test('results follow the typing, say why, and stay in the address', async ({ page }) => {
  await page.goto('/search/');
  await box(page).fill('rocketlane');
  await expect(shown(page).first().getByRole('heading')).toHaveText('Implementation Automation');
  await expect(shown(page).first().locator('.reason')).toHaveText('Built with Rocketlane');
  await expect(shown(page).first().locator('mark')).toHaveText('Rocketlane');
  await expect(page).toHaveURL('/search/?q=rocketlane');
  await expect(page.locator('[data-others]').getByRole('link').first()).toHaveAttribute('href', /^\/(consulting|about)\//);
  await box(page).fill('');
  await expect(shown(page)).toHaveCount(ALL);
  await expect(page.locator('.reason')).toHaveCount(0);
  await expect(page).toHaveURL('/search/');
});

test('every tool button shows as many projects as it says, and a second press shows all', async ({ page }) => {
  await page.goto('/search/');
  await openAll(page);
  const buttons = await page.locator('[data-tool]').all();
  await expect(page.locator('.group h2')).toHaveText(['Software', 'Skills', 'Retail']);
  expect(buttons.length).toBeGreaterThan(25);
  for (const button of buttons) {
    const count = Number(await button.locator('span').innerText());
    await button.click();
    await expect(shown(page), (await button.getAttribute('data-tool'))!).toHaveCount(count);
    await expect(page.locator('[data-tool][aria-current]')).toHaveCount(1);
  }
  await buttons.at(-1)!.click();
  await expect(shown(page)).toHaveCount(ALL);
});

test('finds a skill and a retail term by the other names people use for them', async ({ page }) => {
  await page.goto('/search/');
  const ways = { 'supply chain': 'Suppliers', onboarding: 'Implementation', 'upsell': 'Upselling', dashboards: 'Data analysis', 'product manager': 'Product management' };
  for (const [query, topic] of Object.entries(ways)) {
    await box(page).fill(query);
    await expect(page.locator('.card:visible .reason').filter({ hasText: `About ` }).filter({ hasText: topic }).first(), query).toBeVisible();
  }
});

test('a shared address opens with its results, and Tab follows their order', async ({ page }) => {
  await page.goto('/search/?q=Zapier');
  await expect(box(page)).toHaveValue('Zapier');
  await expect(tool(page, 'Zapier')).toHaveAttribute('aria-current', 'true');
  const links = shown(page).getByRole('link');
  await links.first().focus();
  await page.keyboard.press('Tab');
  await expect(links.nth(1)).toBeFocused();
  await links.first().press('Enter');
  await expect(page).toHaveURL(/\/work\/[\w-]+\/$/);
});

test('no result says so, and what a visitor types never becomes HTML', async ({ page }) => {
  await page.goto(`/search/?q=${encodeURIComponent('<img src=x onerror=alert(1)>')}`);
  await expect(status(page)).toContainText('No project for “<img src=x');
  await expect(page.locator('main img[src="x"]')).toHaveCount(0);
  await expect(shown(page)).toHaveCount(0);
});

test('a search without a project still points to the pages that fit', async ({ page }) => {
  await page.goto('/search/?q=claude%20code%20skills');
  await expect(page.locator('[data-others]').getByRole('link', { name: /^AI skills/ })).toHaveAttribute('href', '/skills/');
});

test('a search for an earlier employer leads to my LinkedIn profile and my résumé, each in a new tab', async ({ page }) => {
  const { company } = career.find(({ id }) => id.endsWith('-pos-implementation-specialist'))!;
  await page.goto('/search/');
  await box(page).fill(company.toLowerCase());
  await box(page).press('Enter');
  await expect(page.locator('[data-status]')).toHaveText(`No project for “${company.toLowerCase()}”, but see these pages:`);
  const links = page.locator('[data-others] a');
  await expect(links).toHaveText(['My LinkedIn profile (opens in a new tab)', 'My résumé (opens in a new tab)', 'About: my career']);
  await expect(links.nth(0)).toHaveAttribute('href', site.linkedin);
  await expect(links.nth(1)).toHaveAttribute('href', site.resume);
  for (const index of [0, 1]) await expect(links.nth(index)).toHaveAttribute('target', '_blank');
  await expect(links.nth(0)).toBeInViewport();
  await expect(page.locator('.bar .pause')).toBeHidden();
  await box(page).fill('');
  await expect(page.locator('.bar .pause')).toBeVisible();
});

test('on a phone, Search closes the keyboard and shows the results', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'a laptop has room for both');
  await page.goto('/search/');
  await box(page).fill('pricing');
  await box(page).press('Enter');
  await expect(box(page)).not.toBeFocused();
  await expect(shown(page).first()).toBeInViewport({ ratio: 0.5 });
  await page.goto('/search/?q=Upselling');
  await expect(tool(page, 'Upselling')).toBeInViewport({ ratio: 1 });
});

test('typing works at once on a laptop, and a phone keeps its keyboard closed', async ({ page, isMobile }) => {
  await page.goto('/');
  await page.locator('header').getByRole('link', { name: 'Search' }).click();
  await expect(page).toHaveURL('/search/');
  if (isMobile) return expect(box(page)).not.toBeFocused();
  await expect(box(page)).toBeFocused();
  await page.keyboard.type('sql');
  await expect(status(page)).toContainText('for “sql”');
});

test('after a press on a button the first result is on the screen', async ({ page, isMobile }) => {
  await page.goto('/search/');
  await tool(page, 'Implementation').click();
  await expect(shown(page).first().getByRole('heading')).toHaveText('Catalog rollout');
  await expect(shown(page).first().getByRole('heading')).toBeInViewport({ ratio: 1 });
  await expect(shown(page).first().locator('.scene-box')).toBeInViewport({ ratio: 1 });
  if (!isMobile) expect(await page.evaluate(() => scrollY)).toBe(0);
});

test('every button can be reached without a sideways scroll', async ({ page }) => {
  await page.goto('/search/');
  const buttons = page.locator('[data-tool]');
  expect(await buttons.filter({ visible: true }).count()).toBeLessThan(await buttons.count());
  await openAll(page);
  const { width } = page.viewportSize()!;
  for (const button of await buttons.all()) {
    await expect(button).toBeVisible();
    const { x, width: size } = (await button.boundingBox())!;
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x + size).toBeLessThanOrEqual(width);
  }
  expect(await page.locator('.tools').evaluateAll((rows) => rows.filter((row) => row.scrollWidth > row.clientWidth).length)).toBe(0);
  await expect(page.locator('[data-more]').first()).toHaveAttribute('aria-expanded', 'true');
  await page.locator('[data-more]').first().click();
  await expect(tool(page, 'Next.js')).toBeHidden();
});

test('on a phone every button is at least 44px tall', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'tap targets matter on touch screens');
  await page.goto('/search/');
  await openAll(page);
  const heights = await page.locator('[data-tool], [data-more], .pause').evaluateAll((all) => all.map((one) => one.getBoundingClientRect().height));
  expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
});

test('a result never prints the same sentence twice: the summary gets the marks', async ({ page }) => {
  await page.goto('/search/?q=paperwork');
  const card = shown(page).first();
  const summary = await card.locator('.summary').innerText();
  await expect(card.locator('.summary mark')).toHaveText('paperwork');
  await expect(card.locator('.reason')).toHaveCount(0);
  await box(page).fill('');
  await expect(page.locator('.summary mark')).toHaveCount(0);
  await expect(page.locator('.card').filter({ hasText: 'Weedy' }).first().locator('.summary')).toHaveText(summary);
});

test('the results show no list numbers', async ({ page }) => {
  await page.goto('/search/');
  await expect(page.locator('.poster-number').filter({ hasText: /\d/ })).toHaveCount(0);
});

test('the keyboard can skip the buttons', async ({ page, isMobile }) => {
  test.skip(isMobile, 'needs a keyboard');
  await page.goto('/search/');
  await page.getByRole('button', { name: 'Search', exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to the results' })).toBeInViewport();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(shown(page).first().getByRole('link')).toBeFocused();
});

test('the icon in the header leads here from every kind of page', async ({ page }) => {
  for (const path of ['/', '/work/', '/work/weedy/']) {
    await page.goto(path);
    await page.locator('header').getByRole('link', { name: 'Search' }).click();
    await expect(page).toHaveURL('/search/');
  }
});

test('nothing overflows at any width, with results shown', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'sets its own widths');
  await page.goto('/search/?q=sql');
  for (const width of [320, 360, 390, 640, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), `${width}px`).toBeLessThanOrEqual(width);
  }
});

test('without scripts the page still lists every project', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto('/search/');
  await expect(shown(page)).toHaveCount(ALL);
  await expect(page.locator('.search-box')).toBeHidden();
  await context.close();
});
