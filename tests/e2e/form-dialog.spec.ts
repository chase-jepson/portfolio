import { expect, test, type Page } from '@playwright/test';
import { SHOW_CONSULTING } from '../../src/data/consulting-switch';
import { CHECK_EMAIL } from '../../src/lib/form-rules';
import {
  HUB, INQUIRER, LINKEDIN, THANKS, TITLE, answerWith, expectTyped, fillIn, holdAnswer, inquiryButton, inquiryDialog,
  openInquiry, sayYes, sendButton,
} from './helpers/inquiry-form';

test.skip(!SHOW_CONSULTING, 'this build has no inquiry form');

const FORM_ID = /^[0-9a-f]{32}$/;
const lastButton = (page: Page) => page.locator('main').getByRole('button', { name: TITLE }).last();

test('a visitor sends an inquiry by hand, and pressing Send again does nothing', async ({ page, isMobile }) => {
  const { bodies, release } = await holdAnswer(page);
  const dialog = await openInquiry(page);
  await fillIn(dialog);
  const press = async (label: string) => {
    const button = dialog.getByRole('button', { name: label });
    await (isMobile ? button.tap({ force: true }) : button.click({ force: true }));
  };
  await press('Send message');
  await press('Sending…');
  await expect.poll(() => bodies.length).toBe(1);
  await press('Sending…');
  release();
  await expect(dialog.getByText(THANKS)).toBeFocused();
  await expect(dialog.getByRole('textbox')).toHaveCount(0);
  expect(bodies).toEqual([
    {
      name: INQUIRER.Name, email: INQUIRER.Email, company: INQUIRER.Company, service: 'data-migration',
      description: INQUIRER['Project description'], subject: '', elapsedMs: expect.any(Number), id: expect.stringMatching(FORM_ID),
    },
  ]);
  await press('Close');
  await expect(dialog).toBeHidden();
  await expect(inquiryButton(page)).toBeFocused();
  await inquiryButton(page).click();
  await expectTyped(dialog, { Name: '', Email: '', Company: '', 'Project description': '' });
});

test('missing fields get plain words, next to the field and out loud', async ({ page }) => {
  const bodies = await answerWith(page, sayYes);
  const dialog = await openInquiry(page);
  await sendButton(dialog).click();
  const name = dialog.getByLabel('Name');
  const email = dialog.getByLabel('Email');
  await expect(name).toBeFocused();
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(name).toHaveAccessibleDescription('Please add your name.');
  await expect(email).toHaveAccessibleDescription('Please add your email, so I can reply.');
  const [field, error] = [await name.boundingBox(), await dialog.getByText('Please add your name.').boundingBox()];
  expect(error!.y - (field!.y + field!.height)).toBeLessThan(12);

  await name.fill('Dana');
  await expect(name).not.toHaveAttribute('aria-invalid');
  await expect(name).toHaveAccessibleDescription('');
  await email.fill('dana@example');
  await email.press('Enter');
  await expect(email).toBeFocused();
  await expect(email).toHaveAccessibleDescription(CHECK_EMAIL);
  await email.fill('dana@example.com');
  await expect(email).not.toHaveAttribute('aria-invalid');
  expect(bodies).toEqual([]);
});

test('Escape, Cancel and a click outside close the form and keep the text', async ({ page }) => {
  const dialog = await openInquiry(page);
  await fillIn(dialog);
  const sheet = (await dialog.locator('.sheet').boundingBox())!;
  const outside = { x: sheet.x + sheet.width / 2, y: sheet.y - 4 };
  const ways = {
    escape: () => page.keyboard.press('Escape'),
    cancel: () => dialog.getByRole('button', { name: 'Cancel' }).click(),
    outside: () => page.mouse.click(outside.x, outside.y),
  };
  for (const [way, close] of Object.entries(ways)) {
    await close();
    await expect(dialog, way).toBeHidden();
    await expect(inquiryButton(page), way).toBeFocused();
    await lastButton(page).click();
    await expectTyped(dialog);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await inquiryButton(page).click();
    await expectTyped(dialog);
  }
});

test('selecting text and letting go outside does not close the form', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a mouse gesture');
  const dialog = await openInquiry(page);
  await fillIn(dialog);
  const name = (await dialog.getByLabel('Name').boundingBox())!;
  await page.mouse.move(name.x + 60, name.y + 20);
  await page.mouse.down();
  await page.mouse.move(20, name.y + 20, { steps: 5 });
  await page.mouse.up();
  await expect(dialog).toBeVisible();
});

test('closing while it sends still shows the answer on the next opening', async ({ page }) => {
  const { bodies, release } = await holdAnswer(page);
  const dialog = await openInquiry(page);
  await fillIn(dialog);
  await sendButton(dialog).click();
  await expect.poll(() => bodies.length).toBe(1);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  const answered = page.waitForResponse('**/api/**');
  release();
  await answered;
  await expect(inquiryButton(page)).toBeFocused();
  await inquiryButton(page).click();
  await expect(dialog.getByText(THANKS)).toBeFocused();
});

test('a name with markup in it is only text', async ({ page }) => {
  await answerWith(page, sayYes);
  const dialog = await openInquiry(page);
  await fillIn(dialog, { Name: '<img/src=x> Lee', Email: 'dana@example.com', 'Project description': 'Hi.' });
  await sendButton(dialog).click();
  await expect(dialog.getByText('Thanks, <img/src=x>.')).toBeVisible();
  await expect(dialog.locator('img')).toHaveCount(0);
});

test('nothing stays behind in the browser', async ({ page, context }) => {
  await answerWith(page, sayYes);
  const dialog = await openInquiry(page);
  await fillIn(dialog);
  await sendButton(dialog).click();
  await expect(dialog.getByText(THANKS)).toBeVisible();
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
  expect(await context.cookies()).toEqual([]);
});

test.describe('loading', () => {
  const countDialogFiles = (page: Page) => {
    const urls: string[] = [];
    page.on('request', (request) => {
      if (/\/_astro\/dialog-[\w-]+\.js$/.test(request.url())) urls.push(request.url());
    });
    return urls;
  };

  test('the form does not load with the page, only when a visitor reaches for a button', async ({ page, isMobile }) => {
    const loaded = countDialogFiles(page);
    await page.goto(HUB, { waitUntil: 'networkidle' });
    expect(loaded).toEqual([]);
    await expect(page.locator('dialog')).toHaveCount(0);
    if (isMobile) await inquiryButton(page).focus();
    else await inquiryButton(page).hover();
    await expect.poll(() => loaded.length).toBe(1);
    await expect(page.locator('dialog')).toHaveCount(0);
    await inquiryButton(page).click();
    await expect(inquiryDialog(page)).toBeVisible();
    expect(loaded).toHaveLength(1);
  });

  test('if the form cannot load, the button goes to LinkedIn', async ({ page }) => {
    await page.route('**/_astro/dialog-*.js', (route) => route.abort());
    await page.route(LINKEDIN, (route) => route.fulfill({ contentType: 'text/html', body: 'LinkedIn stand-in' }));
    await page.goto(HUB);
    await inquiryButton(page).click();
    await expect(page).toHaveURL(LINKEDIN);
  });

  test('if the form hangs, the button goes to LinkedIn after 5 seconds', async ({ page }) => {
    await page.route('**/_astro/dialog-*.js', () => {});
    await page.route(LINKEDIN, (route) => route.fulfill({ contentType: 'text/html', body: 'LinkedIn stand-in' }));
    await page.goto(HUB);
    const started = Date.now();
    await inquiryButton(page).click();
    await expect(page).toHaveURL(LINKEDIN, { timeout: 8_000 });
    expect(Date.now() - started).toBeGreaterThan(4_500);
  });

  test('a slow form still opens, and the page stays', async ({ page }) => {
    await page.route('**/_astro/dialog-*.js', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 2_000));
      await route.continue();
    });
    await page.goto(HUB);
    await inquiryButton(page).click();
    await expect(inquiryDialog(page)).toBeVisible();
    await page.waitForTimeout(4_000);
    await expect(inquiryDialog(page)).toBeVisible();
    await expect(page).toHaveURL(HUB);
  });
});

test.describe('on the screen', () => {
  test('with a phone keyboard open, the field in use and the buttons stay above it', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phones only');
    await page.addInitScript(() => {
      const view = { height: 0, offsetTop: 0 };
      const real = Object.getOwnPropertyDescriptor(VisualViewport.prototype, 'height')!.get!;
      Object.defineProperty(VisualViewport.prototype, 'height', {
        get() { return view.height || real.call(this); },
      });
      Object.defineProperty(VisualViewport.prototype, 'offsetTop', { get: () => view.offsetTop });
      (window as any).showKeyboard = (height: number, offsetTop: number) => {
        Object.assign(view, { height, offsetTop });
        window.visualViewport!.dispatchEvent(new Event('resize'));
      };
    });
    const dialog = await openInquiry(page);
    await fillIn(dialog);
    const VISIBLE = { top: 40, height: 400 };
    await dialog.getByLabel('Project description').focus();
    await page.evaluate(({ height, top }) => (window as any).showKeyboard(height, top), VISIBLE);
    const box = (await dialog.boundingBox())!;
    expect([box.y, box.height]).toEqual([VISIBLE.top, VISIBLE.height]);
    for (const target of [dialog.getByLabel('Project description'), sendButton(dialog)]) {
      await target.focus();
      const { y, height } = (await target.boundingBox())!;
      expect(y).toBeGreaterThanOrEqual(VISIBLE.top);
      expect(y + height).toBeLessThanOrEqual(VISIBLE.top + VISIBLE.height);
    }
  });

  test('the form uses the site’s type', async ({ page }) => {
    const dialog = await openInquiry(page);
    const family = (selector: string) =>
      dialog.locator(selector).first().evaluate((element) => getComputedStyle(element).fontFamily);
    const role = (name: string) =>
      page.evaluate((token) => getComputedStyle(document.documentElement).getPropertyValue(token).trim(), name);
    const normal = (value: string) => value.replace(/["']/g, '').replace(/\s*,\s*/g, ',');
    expect(normal(await family('h2'))).toBe(normal(await role('--serif')));
    for (const selector of ['form > p', 'input', 'select', 'textarea', '.privacy']) {
      expect(normal(await family(selector)), selector).toBe(normal(await role('--text')));
    }
    for (const selector of ['label', 'button']) {
      expect(normal(await family(selector)), selector).toBe(normal(await role('--mono')));
    }
  });
});
