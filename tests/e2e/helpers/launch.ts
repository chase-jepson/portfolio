import { expect, type FrameLocator, type Page } from '@playwright/test';

export const DEMO = '/demos/launch-automation/';
type Root = Page | FrameLocator;

export async function openDemo(page: Page) {
  await page.goto(DEMO);
  await expect(page.locator('#launch')).toHaveAttribute('data-ready', '');
}

export const main = (root: Root, name?: string) => (name ? root.locator('#main-button', { hasText: name }) : root.locator('#main-button'));
export const words = (root: Root) => root.locator('[data-part="words"]');
export const tool = (root: Root, id: string) => root.locator(`[data-tool="${id}"]`);
export const formOf = (root: Root) => root.getByRole('dialog', { name: 'Weedy' });

export const caseField = (root: Root, name: string) => tool(root, 'salesforce').locator(`[data-field="${name}"] .sf-value`);

export const jumpTo = (page: Page, step: string) => page.locator(`#go-${step}`).click();

export async function playToQuietDay(page: Page) {
  for (const name of ['Fill it in for me', 'Send it', 'Next: be the engineer', 'Set it to Done', 'Next: move the launch', 'Make it June 25', 'Next: break it', 'Set it to Done']) {
    await main(page, name).click({ timeout: 15_000 });
  }
  await expect(main(page)).toHaveText('Show me', { timeout: 15_000 });
}
