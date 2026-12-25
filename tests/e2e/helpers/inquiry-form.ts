import { expect, type Locator, type Page, type Route } from '@playwright/test';
import { INQUIRY_PATH } from '../../../src/lib/inquiry';

export const LINKEDIN = 'https://www.linkedin.com/in/chasejepson/';
export const HUB = '/consulting/';
export const TITLE = 'Discuss a project';
export const SERVICE_PAGE = '/consulting/data-migration/';
export const INQUIRER = {
  Name: 'Dana Lee',
  Email: 'dana@example.com',
  Company: 'Example Shop',
  'Project description': 'We move two stores.\nIt starts in spring.',
};
export const MESSAGE =
  'Hi Chase, I’d like to discuss a project.\n\nService: Data Migration\n\nWe move two stores.\nIt starts in spring.\n\n' +
  'Dana Lee, Example Shop\ndana@example.com';
export const THANKS = 'Thanks, Dana. Your project details are on their way to my inbox.';
export const FAILED = 'That didn’t send. Try again, or message me on LinkedIn.';
export const UNSURE = 'I couldn’t confirm that it sent. Try again with the same details, or message me on LinkedIn.';

export const inquiryButton = (page: Page, name = TITLE) => page.locator('main').getByRole('button', { name }).first();
export const inquiryDialog = (page: Page) => page.getByRole('dialog', { name: TITLE });
export const sendButton = (dialog: Locator) => dialog.getByRole('button', { name: 'Send message' });
export const chosenService = (dialog: Locator) =>
  dialog.getByLabel('Service').evaluate((select: HTMLSelectElement) => select.selectedOptions[0]?.textContent);

export async function openInquiry(page: Page, path = SERVICE_PAGE, name = TITLE) {
  await page.goto(path);
  await inquiryButton(page, name).click();
  const dialog = inquiryDialog(page);
  await expect(dialog).toBeVisible();
  return dialog;
}

export async function fillIn(dialog: Locator, values: Record<string, string> = INQUIRER) {
  for (const [label, value] of Object.entries(values)) await dialog.getByLabel(label).fill(value);
}

export async function expectTyped(dialog: Locator, values: Record<string, string> = INQUIRER) {
  for (const [label, value] of Object.entries(values)) await expect(dialog.getByLabel(label)).toHaveValue(value);
}

export async function answerWith(page: Page, answer: (route: Route, count: number) => Promise<void>) {
  const bodies: Record<string, unknown>[] = [];
  await page.route(`**${INQUIRY_PATH}`, async (route) => {
    bodies.push(route.request().postDataJSON());
    await answer(route, bodies.length);
  });
  return bodies;
}

export async function holdAnswer(page: Page, answer = sayYes) {
  let release = () => {};
  const bodies = await answerWith(page, async (route) => {
    await new Promise<void>((resolve) => (release = resolve));
    await answer(route);
  });
  return { bodies, release: () => release() };
}

export const sayYes = (route: Route) => route.fulfill({ json: { ok: true } });
export const sayNo = (route: Route) => route.fulfill({ status: 502, json: { ok: false } });
