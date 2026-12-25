import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { CONSULTING_PAGES } from '../../src/data/consulting';
import { SHOW_CONSULTING } from '../../src/data/consulting-switch';
import { SERVICE_LIST } from '../../src/data/services';
import { INQUIRY_PATH } from '../../src/lib/inquiry';
import {
  FAILED, HUB, INQUIRER, LINKEDIN, MESSAGE, SERVICE_PAGE, THANKS, TITLE, UNSURE, answerWith, chosenService, expectTyped,
  fillIn, holdAnswer, inquiryButton, inquiryDialog, openInquiry, sayNo, sayYes, sendButton,
} from './helpers/inquiry-form';
import { layoutShift } from './layout-shift';

test.skip(!SHOW_CONSULTING, 'this build has no consulting section');

const SERVICES = [
  'Retail Operations', 'Internal Software Implementation', 'Customer Implementation', 'Data Migration',
  'Product Management', 'Development', 'Not sure yet',
];
const PLACES = [
  { path: HUB, button: TITLE, service: 'Not sure yet' },
  { path: '/about/', button: 'Get in touch', service: 'Not sure yet' },
  ...CONSULTING_PAGES.map(({ slug, inquiry }) => ({
    path: `${HUB}${slug}/`,
    button: TITLE,
    service: SERVICE_LIST.find(({ id }) => id === inquiry)!.name as string,
  })),
];
const MIN_TAP_PX = 44;

const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText());
const standInForLinkedIn = (context: BrowserContext) =>
  context.route(LINKEDIN, (route) => route.fulfill({ contentType: 'text/html', body: 'LinkedIn stand-in' }));

for (const { path, button, service } of PLACES) {
  test(`${path} opens the form with "${service}", and closing it changes nothing`, async ({ page }) => {
    await page.goto(path);
    const opener = inquiryButton(page, button);
    await opener.scrollIntoViewIfNeeded();
    const place = async () => [await opener.boundingBox(), await page.evaluate(() => window.scrollY)];
    const before = await place();
    await opener.click();
    const dialog = inquiryDialog(page);
    await expect(dialog.getByLabel('Name')).toBeFocused();
    await expect(dialog.getByRole('button', { name: 'Close' })).toBeHidden();
    expect(await place()).toEqual(before);
    expect(await chosenService(dialog)).toBe(service);
    expect(await dialog.getByLabel('Service').locator('option').allTextContents()).toEqual(SERVICES);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
    expect(await place()).toEqual(before);
    expect(await layoutShift(page)).toBe(0);
  });
}

test('a visitor changes the service and sends the inquiry', async ({ page }) => {
  const bodies = await answerWith(page, sayYes);
  const dialog = await openInquiry(page);
  await fillIn(dialog, INQUIRER);
  await dialog.getByLabel('Service').selectOption('Product Management');
  await sendButton(dialog).click();
  await expect(dialog.getByText(THANKS)).toBeFocused();
  expect(bodies).toEqual([
    {
      name: 'Dana Lee', email: 'dana@example.com', company: 'Example Shop', service: 'product-management',
      description: INQUIRER['Project description'], subject: '', elapsedMs: expect.any(Number),
      id: expect.stringMatching(/^[0-9a-f]{32}$/),
    },
  ]);
  await dialog.getByRole('button', { name: 'Close' }).click();
  await inquiryButton(page).click();
  await expectTyped(dialog, { Name: '', Email: '', Company: '', 'Project description': '' });
  expect(await chosenService(dialog)).toBe('Data Migration');
});

test('"Not sure yet" goes out, and so does an inquiry without a company', async ({ page }) => {
  const bodies = await answerWith(page, sayYes);
  const dialog = await openInquiry(page, HUB);
  await fillIn(dialog, { ...INQUIRER, Company: '' });
  await sendButton(dialog).click();
  await expect(dialog.getByText(THANKS)).toBeVisible();
  expect(bodies[0]).toMatchObject({ service: 'not-sure-yet', company: '' });
});

test('a visitor sends an inquiry with the keyboard only', async ({ page }) => {
  const bodies = await answerWith(page, sayYes);
  await page.goto(SERVICE_PAGE);
  const button = inquiryButton(page);
  const dialog = inquiryDialog(page);
  await button.focus();
  const scrollY = () => page.evaluate(() => window.scrollY);
  const before = await scrollY();
  await page.keyboard.press('Space');
  await expect(dialog.getByLabel('Name')).toBeFocused();
  expect(await scrollY()).toBe(before);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(button).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog.getByLabel('Name')).toBeFocused();
  await page.keyboard.type(INQUIRER.Name);
  const typed: Record<string, string> = { Email: INQUIRER.Email, Service: 'Dev', 'Project description': 'Two stores.' };
  for (const label of ['Email', 'Company', 'Service', 'Project description']) {
    await page.keyboard.press('Tab');
    await expect(dialog.getByLabel(label)).toBeFocused();
    await page.keyboard.type(typed[label] ?? '');
  }
  for (const label of ['Send message', 'Cancel']) {
    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('button', { name: label })).toBeFocused();
  }
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(dialog.getByText(THANKS)).toBeFocused();
  expect(bodies).toMatchObject([{ service: 'development', description: 'Two stores.' }]);
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(button).toBeFocused();
});

test('missing fields get plain words, and the first one takes focus', async ({ page }) => {
  const bodies = await answerWith(page, sayYes);
  const dialog = await openInquiry(page);
  await sendButton(dialog).click();
  await expect(dialog.getByLabel('Name')).toBeFocused();
  await expect(dialog.getByLabel('Name')).toHaveAccessibleDescription('Please add your name.');
  await expect(dialog.getByLabel('Email')).toHaveAccessibleDescription('Please add your email, so I can reply.');
  const description = dialog.getByLabel('Project description');
  await expect(description).toHaveAccessibleDescription('Please tell me about your project.');
  await fillIn(dialog, { Name: 'Dana', Email: 'dana@example.com' });
  await sendButton(dialog).click();
  await expect(description).toBeFocused();
  await description.fill('Two stores.');
  await expect(description).not.toHaveAttribute('aria-invalid');
  expect(bodies).toEqual([]);
});

test('after a failed send everything stays, also the service, and a retry is the same form', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const bodies = await answerWith(page, (route, count) => (count === 1 ? sayNo(route) : sayYes(route)));
  const dialog = await openInquiry(page);
  await fillIn(dialog, INQUIRER);
  await dialog.getByLabel('Service').selectOption('Development');
  await sendButton(dialog).click();
  await expect(dialog.getByRole('alert')).toHaveText(FAILED);
  await expectTyped(dialog, INQUIRER);
  expect(await chosenService(dialog)).toBe('Development');
  await expect(sendButton(dialog)).toBeInViewport({ ratio: 1 });
  await sendButton(dialog).click();
  await expect(dialog.getByText(THANKS)).toBeVisible();
  expect(bodies).toHaveLength(2);
  expect(bodies[1]).toMatchObject({ id: bodies[0]!.id, service: 'development' });
});

test.describe('the message to paste elsewhere', () => {
  async function openFailed(page: Page, context: BrowserContext) {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await standInForLinkedIn(context);
    await answerWith(page, sayNo);
    const dialog = await openInquiry(page);
    await fillIn(dialog, INQUIRER);
    await expect(dialog.getByRole('button', { name: 'Copy my message' })).toBeHidden();
    await sendButton(dialog).click();
    await expect(dialog.getByRole('alert')).toHaveText(FAILED);
    return dialog;
  }

  test('a button copies what the visitor typed, and opens nothing', async ({ page, context }) => {
    const dialog = await openFailed(page, context);
    await dialog.getByRole('button', { name: 'Copy my message' }).click();
    await expect(dialog.getByRole('status')).toHaveText('Your message is copied. Paste it wherever you like.');
    await expect(dialog.getByRole('status')).toBeInViewport({ ratio: 1 });
    expect(await clipboard(page)).toBe(MESSAGE);
    expect(context.pages()).toHaveLength(1);
    await expectTyped(dialog, INQUIRER);
  });

  test('the LinkedIn link copies it too, and opens LinkedIn in a new tab', async ({ page, context }) => {
    const dialog = await openFailed(page, context);
    const newTab = context.waitForEvent('page');
    await dialog.getByRole('alert').getByRole('link', { name: 'LinkedIn' }).click();
    await expect(await newTab).toHaveURL(LINKEDIN);
    await page.bringToFront();
    expect(await clipboard(page)).toBe(MESSAGE);
    await expectTyped(dialog, INQUIRER);
  });

  test('if the browser won’t copy, the message shows, selected, and follows an edit', async ({ page, context }) => {
    await page.addInitScript(() => void (document.execCommand = () => false));
    const dialog = await openFailed(page, context);
    await dialog.getByRole('button', { name: 'Copy my message' }).click();
    await expect(dialog.getByRole('status')).toHaveText('Your browser didn’t copy your message. Copy it here:');
    const text = dialog.getByRole('textbox', { name: 'Your message' });
    await expect(text).toHaveValue(MESSAGE);
    await expect(text).toBeFocused();
    const selected = () => text.evaluate((area: HTMLTextAreaElement) => area.value.slice(area.selectionStart, area.selectionEnd));
    expect(await selected()).toBe(MESSAGE);
    await dialog.getByLabel('Service').selectOption('Development');
    await expect(text).toHaveValue(MESSAGE.replace('Data Migration', 'Development'));
    await sendButton(dialog).click();
    await expect(dialog.getByRole('alert')).toHaveText(FAILED);
    await expect(text).toBeHidden();
  });
});

test('when the answer gets lost, the form says that it can’t tell, and a retry is the same form', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const bodies = await answerWith(page, (route, count) => (count === 1 ? route.abort('connectionreset') : count === 2 ? sayNo(route) : sayYes(route)));
  const dialog = await openInquiry(page);
  await fillIn(dialog, INQUIRER);
  for (const tries of [1, 2]) {
    await sendButton(dialog).click();
    await expect.poll(() => bodies.length).toBe(tries);
    await expect(dialog.getByRole('alert')).toHaveText(UNSURE);
  }
  await expect(sendButton(dialog)).toBeInViewport({ ratio: 1 });
  await sendButton(dialog).click();
  await expect(dialog.getByRole('alert')).toHaveCount(0);
  await expect.poll(() => bodies.length).toBe(3);
  expect(new Set(bodies.map(({ id }) => id)).size).toBe(1);
});

test('closing keeps the text and the chosen service', async ({ page }) => {
  const dialog = await openInquiry(page);
  await fillIn(dialog, INQUIRER);
  await dialog.getByLabel('Service').selectOption('Not sure yet');
  const ways = {
    Escape: () => page.keyboard.press('Escape'),
    Cancel: () => dialog.getByRole('button', { name: 'Cancel' }).click(),
  };
  for (const [way, close] of Object.entries(ways)) {
    await close();
    await expect(dialog, way).toBeHidden();
    await inquiryButton(page).click();
    await expectTyped(dialog, INQUIRER);
    expect(await chosenService(dialog), way).toBe('Not sure yet');
  }
});

test('while it sends, the fields lock and focus stays in the form, and closing still shows the answer later', async ({ page }) => {
  const { bodies, release } = await holdAnswer(page);
  await page.clock.install({ time: new Date('2026-12-21T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-21T12:00:01Z'));
  await page.goto(SERVICE_PAGE);
  await page.clock.runFor(1_000);
  await inquiryButton(page).click();
  const dialog = inquiryDialog(page);
  await fillIn(dialog, INQUIRER);
  await sendButton(dialog).click();
  await dialog.getByLabel('Service').focus();
  await page.clock.runFor(3_000);
  await expect.poll(() => bodies.length).toBe(1);
  await expect(dialog.getByLabel('Service')).toBeDisabled();
  await expect(dialog.getByLabel('Project description')).not.toBeEditable();
  await expect(dialog.getByRole('button', { name: 'Sending…' })).toBeFocused();
  expect(await chosenService(dialog)).toBe('Data Migration');

  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toBeHidden();
  const answered = page.waitForResponse(`**${INQUIRY_PATH}`);
  release();
  await answered;
  await expect(inquiryButton(page)).toBeFocused();
  await inquiryButton(page).click();
  await expect(dialog.getByText(THANKS)).toBeFocused();
});

test('the closing of About keeps its words and every way to say hi', async ({ page }) => {
  await page.goto('/about/');
  const closing = page.locator('#say-hi');
  await expect(closing.getByRole('heading')).toHaveText('Say hi');
  await expect(closing.getByText('Thanks for spending the day with me.')).toBeVisible();
  expect(await closing.locator('.contact a').allInnerTexts()).toEqual([
    'Get in touch', 'My résumé\n(opens in a new tab)', 'LinkedIn\n(opens in a new tab)', 'GitHub\n(opens in a new tab)',
  ]);
});

test('without JavaScript every button is a link to LinkedIn', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  await standInForLinkedIn(context);
  const page = await context.newPage();
  for (const { path, button } of PLACES) {
    await page.goto(path);
    const link = page.locator('main').getByRole('link', { name: button }).first();
    await expect(link, path).toHaveAttribute('href', LINKEDIN);
    await link.click();
    await expect(page, path).toHaveURL(LINKEDIN);
  }
  await context.close();
});

const SIZES = [
  [320, 480], [320, 568], [360, 640], [390, 500], [390, 844], [430, 932], [768, 1024], [960, 600], [1440, 900],
] as const;
for (const [width, height] of SIZES) {
  test(`fits a window of ${width}x${height}, also at its tallest`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await answerWith(page, sayNo);
    const dialog = await openInquiry(page);
    await sendButton(dialog).click();
    const controls = dialog.locator('input:not([tabindex="-1"]), select, textarea, button').filter({ visible: true });
    expect(await controls.count()).toBe(7);
    const checkFit = async () => {
      const { sideways, pageWidth, sheet } = await dialog.evaluate((element) => ({
        sideways: element.scrollWidth - element.clientWidth,
        pageWidth: document.documentElement.scrollWidth,
        sheet: element.querySelector('.sheet')!.getBoundingClientRect().toJSON(),
      }));
      expect(sideways).toBe(0);
      expect(pageWidth).toBeLessThanOrEqual(width);
      expect(Math.abs(sheet.left - (width - sheet.right)), 'centered').toBeLessThanOrEqual(1);
      expect(sheet.left).toBeGreaterThanOrEqual(8);
      expect(sheet.right).toBeLessThanOrEqual(width - 8);
      for (const control of await controls.all()) {
        const box = (await control.boundingBox())!;
        expect(box.height).toBeGreaterThanOrEqual(MIN_TAP_PX);
        expect(box.x).toBeGreaterThan(sheet.left);
        expect(box.x + box.width).toBeLessThan(sheet.right);
        const [font, isField] = await control.evaluate((item) => [
          parseFloat(getComputedStyle(item).fontSize), item.tagName !== 'BUTTON',
        ]);
        if (isField) expect(font).toBeGreaterThanOrEqual(16);
      }
      for (const edge of [dialog.getByRole('heading'), dialog.getByText('I only use this to reply to you.')]) {
        await edge.scrollIntoViewIfNeeded();
        await expect(edge).toBeInViewport({ ratio: 1 });
      }
    };
    await checkFit();
    await fillIn(dialog, INQUIRER);
    await sendButton(dialog).click();
    await expect(dialog.getByRole('alert')).toHaveText(FAILED);
    expect(await controls.count()).toBe(8);
    await checkFit();
  });
}
