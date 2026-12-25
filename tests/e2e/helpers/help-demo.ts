import { expect, test, type FrameLocator, type Page } from '@playwright/test';

export const DEMO_PATH = '/demos/help-inside-the-app/';
export const PAGE_PATH = '/work/help-inside-the-app/';
export const MONDAY = new Date('2026-12-21T10:00:00');
export const TOUR = 'Add an Automated Collection';

export type Scope = Page | FrameLocator;

export const button = (page: Scope, name: string | RegExp) => page.getByRole('button', { name, exact: true });
export const card = (page: Scope) => page.getByRole('dialog');
export const hint = (page: Scope) => page.getByRole('status');

const FRAMES: Record<string, { width: number; height: number }> = {
  phone: { width: 348, height: 675 },
  laptop: { width: 942, height: 614 },
  desktop: { width: 1038, height: 720 },
};

export async function openDemo(page: Page, isFrameSize = true) {
  if (isFrameSize) await page.setViewportSize(FRAMES[test.info().project.name]!);
  await page.clock.setFixedTime(MONDAY);
  await page.goto(DEMO_PATH);
  await expect(page.locator('.hd')).toHaveAttribute('data-ready', 'true');
}

export async function openPlan(page: Page, isFrameSize = true) {
  await openDemo(page, isFrameSize);
  await button(page, 'The plan').click();
  await expect(page.getByRole('heading', { name: 'Welcome to Organization Settings' })).toBeVisible();
}

export async function openMenu(page: Page, isFrameSize = true) {
  await openDemo(page, isFrameSize);
  await button(page, 'The help menu').click();
  await expect(card(page)).toHaveAccessibleName('Welcome to Catalog');
}

export const TOUR_STEPS: { name: string; does: (page: Scope) => Promise<void> }[] = [
  { name: 'the question', does: (page) => button(page, `Launch guide: ${TOUR}`).click() },
  { name: 'Add Collection', does: (page) => button(page, 'Proceed').click() },
  { name: 'the window', does: (page) => button(page, 'Add Collection').click() },
  { name: 'the name and the category', does: (page) => button(page, 'Create').click() },
  {
    name: 'the rules',
    does: async (page) => {
      await page.getByLabel('Product collection name').fill('Movie Night');
      await button(page, 'Edible').click();
    },
  },
  {
    name: 'Save',
    does: async (page) => {
      await button(page, 'Filter of the included rule 1').click();
      await page.getByRole('option', { name: 'Brand' }).click();
      await button(page, 'Values of the included rule 1').click();
      await page.getByRole('option', { name: 'Little Comet' }).click();
    },
  },
];

export const partsOutside = (page: Page) =>
  page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const scrollsSideways = (element: Element | null): boolean =>
      element !== null && (['auto', 'scroll'].includes(getComputedStyle(element).overflowX) && !element.matches('main, .hd-form__scroll, .hd-help, .hd-board__close, .hd-list__scroll')
        ? true
        : scrollsSideways(element.parentElement));
    return [...document.querySelectorAll('.hd *')]
      .filter((element) => element.checkVisibility() && !element.closest('.k-hidden, .hd-shade, svg'))
      .filter((element) => {
        const { left, right } = element.getBoundingClientRect();
        return (left < -0.5 || right > width + 0.5) && !scrollsSideways(element.parentElement);
      })
      .map((element) => `${element.tagName}.${element.className}`);
  });
