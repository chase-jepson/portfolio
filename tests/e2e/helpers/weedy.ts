import { expect, type FrameLocator, type Page } from '@playwright/test';

export const DEMO = '/demos/weedy/';

export async function openDemo(page: Page) {
  await page.goto(DEMO);
  await expect(page.locator('#weedy')).toHaveAttribute('data-ready', '');
}

type Root = Page | FrameLocator;

export const panelOf = (root: Root) => root.getByRole('dialog', { name: 'Weedy' });
export const nextOf = (root: Root) => panelOf(root).locator('[data-action="next"]');

export async function fillAndNext(page: Page, screens: readonly string[]) {
  for (const heading of screens) {
    await expect(panelOf(page).locator('[data-part="body"]')).toHaveAttribute('aria-label', heading);
    await page.getByRole('button', { name: 'Fill it in for me' }).click();
    await nextOf(page).click();
  }
}

export const pickDay = (page: Page, name: string) => page.locator('select[data-action="scenario"]').selectOption({ label: name });
