import { expect, type FrameLocator, type Page } from '@playwright/test';

export const DEMO = '/demos/distributor-migration/';
export const PROJECT = '/work/distributor-migration/';

export type Screen = Page | FrameLocator;

export const button = (screen: Screen, name: string | RegExp) => screen.getByRole('button', { name, exact: typeof name === 'string' });
export const guide = (screen: Screen) => screen.getByRole('complementary', { name: 'What to try' });

export const tiles = (screen: Screen) => screen.locator('.dm-tile b');

export async function openDemo(page: Page) {
  await page.goto(DEMO);
  await ready(page);
}
export const ready = (screen: Screen) => expect(screen.getByText('0 of 4 available stores selected')).toBeVisible();

export async function toErrors(screen: Screen) {
  await button(screen, 'Set it up for me').click();
  await expect(screen.getByText('Loaded sample-distributors.csv')).toBeVisible();
  await button(screen, 'Next').click();
  await expect(tiles(screen)).toHaveText(['18', '7', '4', '0']);
  await button(screen, /Errors$/).click();
}

export async function fixCells(screen: Screen) {
  await toErrors(screen);
  await button(screen, 'Fix them for me').click();
  await expect(tiles(screen)).toHaveText(['23', '2', '3', '3'], { timeout: 15_000 });
}

export async function toReady(screen: Screen) {
  await fixCells(screen);
  await addTerm(screen);
}

export async function addTerm(screen: Screen) {
  await button(screen, 'Store Details').click();
  await button(screen, 'Add to Wrenfold - Northgate').first().click();
  await button(screen, 'Add Payment Term').click();
  await expect(screen.getByText('4 of 4 selected stores ready')).toBeVisible();
}

export async function toImport(screen: Screen) {
  await toReady(screen);
  await button(screen, 'Close').click();
  await button(screen, 'Next').click();
  await button(screen, 'Confirm Import').click();
  await expect(screen.getByRole('heading', { name: 'Import in Progress' })).toBeVisible();
}

export const storeCard = (screen: Screen, name: string) => screen.locator('.dm-run', { hasText: name });
