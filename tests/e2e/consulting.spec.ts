import { existsSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { CONSULTING, CONSULTING_PAGES, SERVICES, contactMessage, servicesFor } from '../../src/data/consulting';
import { PROJECTS, WORK } from './helpers/pages';
import { LINKEDIN } from './helpers/inquiry-form';
import { SHOW_CONSULTING } from '../../src/data/consulting-switch';
import { layoutShift } from './layout-shift';

test.skip(!SHOW_CONSULTING, 'this build has no consulting section');

const HUB = '/consulting/';
const ENTRIES = [...PROJECTS, ...WORK];
const PAGES = [HUB, ...CONSULTING_PAGES.map(({ slug }) => `${HUB}${slug}/`)];
const WIDTHS = [320, 360, 390, 430, 768, 960, 1024, 1440];
const MIN_TAP_PX = 44;
const PERSON_ID = 'https://chasejepson.com/about/#person';
const PRICING = 'Project-based. Write to me about scope and rates.';
const WHERE = /Mexico City/;
const HINT = 'Opens LinkedIn in a new tab, and copies a short message for you to paste.';
const COPIED = 'The message is copied. Paste it when you write to me on LinkedIn.';

const isOnSite = (slug: string) => existsSync(`src/content/projects/${slug}.md`);
const desktopOnly = () => test.skip(test.info().project.name !== 'desktop', 'does not depend on the device');
const contact = (page: Page) => page.locator('.contact');
const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText());

test('Rocketlane is one visible link away from the hub and from the internal page', async ({ page }) => {
  for (const path of [HUB, `${HUB}internal-software-implementation/`]) {
    await page.goto(path);
    const href = `/consulting/rocketlane-setup/${path === HUB ? '' : '#what'}`;
    await expect(page.locator(`main a[href="${href}"]:visible`)).toHaveCount(1);
  }
});

test('the hub links to each service and to About', async ({ page }) => {
  await page.goto(HUB);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(CONSULTING.h1);
  await expect(page.locator('main').getByRole('link', { name: 'More about me' })).toHaveAttribute('href', '/about/');
  for (const service of SERVICES) {
    await expect(page.locator('main').getByRole('link', { name: service.name, exact: true })).toHaveAttribute(
      'href',
      `${HUB}${service.slug}/`,
    );
  }
});

for (const service of CONSULTING_PAGES) {
  const path = `${HUB}${service.slug}/`;

  test(`${service.slug}: the title and heading answer the buyer's question`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveTitle(`${service.title} · Chase Jepson`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(service.h1);
    for (const { question, answer } of service.questions) {
      const box = page.locator('details').filter({ has: page.getByRole('heading', { level: 2, name: question }) });
      await expect(box.locator('p').first()).toBeHidden();
      await expect(box.locator('p').first()).toHaveText(answer[0]!);
      await box.locator('summary').press('Enter');
      await expect(box.locator('p').first()).toBeVisible();
    }
  });

  test(`${service.slug}: links back to the page above it`, async ({ page }) => {
    await page.goto(path);
    const parent = service.slug === 'rocketlane-setup' ? `${HUB}internal-software-implementation/` : HUB;
    await expect(page.locator('.breadcrumb').getByRole('link')).toHaveAttribute('href', parent);
  });

  test(`${service.slug}: links to each proof page that is on the site, and to none that isn't`, async ({ page }) => {
    await page.goto(path);
    const proof = page.locator('.proof');
    const shown = service.proof.filter(({ slug }) => isOnSite(slug));
    await expect(proof.getByRole('link')).toHaveCount(shown.length);
    for (const { slug } of shown) {
      const title = ENTRIES.find((entry) => entry.slug === slug)!.data.title;
      await expect(proof.getByRole('link', { name: title })).toHaveAttribute('href', `/work/${slug}/`);
    }
  });

  test(`${service.slug}: carries a service that the person provides`, async ({ page }) => {
    desktopOnly();
    await page.goto(path);
    const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
    const offers = blocks.map((text) => JSON.parse(text)).filter((node) => node['@type'] === 'Service');
    expect(offers).toHaveLength(1);
    expect(offers[0].name).toBe(service.name);
    expect(offers[0].provider['@id']).toBe(PERSON_ID);
  });
}

for (const { slug, data } of ENTRIES) {
  test(`a proof page links back to its services: ${slug}`, async ({ page }) => {
    desktopOnly();
    await page.goto(`/work/${slug}/`);
    const links = page.locator('.consulting-link a');
    const expected = servicesFor(slug).map((service) => `${HUB}${service.slug}/`);
    await expect(links, data.title).toHaveCount(expected.length);
    for (const [index, href] of expected.entries()) await expect(links.nth(index)).toHaveAttribute('href', href);
  });
}

for (const path of PAGES) {
  test(`says where I work and how pricing works: ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(contact(page)).toContainText(PRICING);
    await expect(contact(page)).toContainText(WHERE);
    await expect(contact(page).getByRole('link', { name: 'Message me on LinkedIn' })).toHaveAccessibleDescription(HINT);
  });

  test(`no sideways scroll at any width, and nothing moves on load: ${path}`, async ({ page }) => {
    await page.goto(path);
    expect(await layoutShift(page)).toBe(0);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect.soft(contentWidth, `${width}px`).toBeLessThanOrEqual(width);
    }
  });

  test(`links outside running text are easy to tap on a phone: ${path}`, async ({ page, isMobile }) => {
    test.skip(!isMobile, 'tap targets matter on touch screens');
    await page.goto(path);
    const boxes = await page.locator('main a.tap').evaluateAll((links) =>
      links.map((link) => ({ text: link.textContent, height: link.getBoundingClientRect().height })),
    );
    expect(boxes.map(({ text }) => text!.trim())).toContain('Message me on LinkedIn');
    for (const { text, height } of boxes) expect(height, text!).toBeGreaterThanOrEqual(MIN_TAP_PX);
  });
}

test('the LinkedIn link opens LinkedIn, and copies a message about the service', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await context.route(LINKEDIN, (route) => route.fulfill({ contentType: 'text/html', body: 'LinkedIn stand-in' }));
  const [service] = SERVICES;
  await page.goto(`${HUB}${service!.slug}/`);
  const link = contact(page).getByRole('link', { name: 'Message me on LinkedIn' });
  await expect(link).toHaveAttribute('href', LINKEDIN);
  const newTab = context.waitForEvent('page');
  await link.click();
  await expect(await newTab).toHaveURL(LINKEDIN);
  await page.bringToFront();
  expect(await clipboard(page)).toBe(contactMessage(service));
  await expect(contact(page).getByRole('status')).toHaveText(COPIED);
  await expect(link).toHaveAccessibleDescription(COPIED);
});

test('when copying fails, show the message before a separate action opens LinkedIn', async ({ page, context }) => {
  await page.addInitScript(() => void (document.execCommand = () => false));
  await context.route(LINKEDIN, (route) => route.fulfill({ contentType: 'text/html', body: 'LinkedIn stand-in' }));
  await page.goto(HUB);
  await contact(page).getByRole('link', { name: 'Message me on LinkedIn' }).click();
  const text = contact(page).getByRole('textbox', { name: 'Text to paste on LinkedIn' });
  await expect(text).toBeVisible();
  await expect(text).toHaveValue(contactMessage());
  expect(context.pages()).toHaveLength(1);
  await expect(text).toBeFocused();
  await expect(contact(page).getByRole('status')).toContainText('Copy it below, then open LinkedIn.');

  await page.keyboard.press('Tab');
  await expect(contact(page).getByRole('link', { name: 'Open LinkedIn' })).toBeFocused();
  const newTab = page.waitForEvent('popup');
  await page.keyboard.press('Enter');
  await expect(await newTab).toHaveURL(LINKEDIN);
  expect(context.pages()).toHaveLength(2);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the LinkedIn link offers navigation only', async ({ page, context }) => {
    await context.route(LINKEDIN, (route) => route.fulfill({ contentType: 'text/html', body: 'LinkedIn stand-in' }));
    await page.goto(HUB);
    const link = contact(page).getByRole('link', { name: 'Message me on LinkedIn' });
    await expect(link).toHaveAccessibleDescription('Opens LinkedIn in a new tab.');
    const newTab = page.waitForEvent('popup');
    await link.click();
    await expect(await newTab).toHaveURL(LINKEDIN);
  });
});
