import { expect, test, type Page } from '@playwright/test';

const DEMO = '/demos/prompt-to-product/';
const EDITED = 'Lemon Static Two';
const ADDED = 'Night Bus';

const TABS = ['History log', 'Export'] as const;
type Tab = (typeof TABS)[number];
type Kind = 'edit' | 'copy' | 'new';
type Cover = 'nothing' | 'the log' | 'the export';
type Answer = 'Yes' | 'No' | 'Close' | 'Escape';

const CASES: readonly (readonly [Kind, Cover])[] = [
  ['edit', 'nothing'], ['edit', 'the log'], ['edit', 'the export'],
  ['copy', 'nothing'], ['copy', 'the export'],
  ['new', 'nothing'], ['new', 'the export'],
];
const answersFor = (kind: Kind, at: number): readonly Answer[] => [...(kind === 'new' ? [] : ['Yes' as const]), 'No', at % 2 === 0 ? 'Close' : 'Escape'];
const DRAWER_NAME: Readonly<Record<Kind, string>> = { edit: EDITED, copy: 'Lemon Static (Copy)', new: ADDED };

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const tab = (page: Page, name: string) => page.getByRole('group', { name: 'Feature' }).getByRole('button', { name });
const side = (page: Page, name: string) => page.getByRole('group', { name: 'Version' }).getByRole('button', { name });
const dialog = (page: Page, name: string) => page.getByRole('dialog', { name, exact: true });
const isPressed = (page: Page, name: string) => expect(side(page, name)).toHaveAttribute('aria-pressed', 'true');

async function open(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto(DEMO);
  await expect(page.locator('astro-island:not([ssr])')).toBeAttached();
  return errors;
}

async function loseSomething(page: Page, where: Tab, kind: Kind, cover: Cover) {
  if (where !== 'Export') await tab(page, where).click();
  await side(page, 'What shipped').click();
  if (where === 'Export') {
    await dialog(page, 'Generate Catalog Export').getByRole('button', { name: 'Cancel' }).click();
    await button(page, 'Lemon Static').click();
  } else {
    await dialog(page, 'Catalog History Log').getByRole('button', { name: 'Close' }).last().click();
  }
  const drawer = dialog(page, 'Lemon Static');
  if (kind === 'edit') await drawer.getByLabel('Product Name').fill(EDITED);
  if (kind === 'copy') await drawer.getByRole('button', { name: 'Copy Product' }).click();
  if (kind === 'new') {
    await drawer.getByRole('button', { name: 'Close', exact: true }).click();
    await button(page, 'Add Product').click();
    await dialog(page, 'Add Product').getByLabel('Product Name').fill(ADDED);
  }
  await expect(dialog(page, DRAWER_NAME[kind])).toBeVisible();

  if (cover === 'the log') {
    await dialog(page, EDITED).getByRole('button', { name: 'View History Log' }).click();
    await expect(dialog(page, 'Catalog History Log')).toBeVisible();
  }
  if (cover === 'the export') {
    await button(page, 'Export Catalog').focus();
    await page.keyboard.press('Enter');
    await expect(dialog(page, 'Generate Catalog Export')).toBeVisible();
  }
}

async function everythingWorks(page: Page, where: Tab, kind: Kind, cover: Cover, answer: Answer) {
  await isPressed(page, 'First version');
  await expect(side(page, 'First version')).toBeFocused();
  await expect(tab(page, where)).toHaveAttribute('aria-pressed', 'true');
  const staysOpen = (where === 'Export' && cover === 'the export') || (where === 'History log' && cover === 'the log');
  if (staysOpen) await expect(dialog(page, where === 'Export' ? 'Generate Catalog Export' : 'Catalog History Log')).toBeVisible();
  else await expect(page.getByRole('dialog')).toHaveCount(0);

  const hero = answer === 'Yes' && kind === 'edit' ? EDITED : 'Lemon Static';
  for (const [name, title] of [['Product drawer', hero], ['Export', 'Generate Catalog Export'], ['History log', 'Catalog History Log']] as const) {
    await tab(page, name).click();
    await expect(tab(page, name)).toHaveAttribute('aria-pressed', 'true');
    await expect(dialog(page, title)).toBeVisible();
  }

  const log = dialog(page, 'Catalog History Log');
  await log.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('checkbox', { name: `Select ${hero}`, exact: true }).uncheck();
  await page.getByRole('checkbox', { name: 'Select Harbor Fog', exact: true }).check();
  await button(page, 'View History Log').click();
  await expect(log).toContainText('Brand was set to Tidewhistle');
  await expect(log).not.toContainText('Dez Halloway');
  await expect(log).not.toContainText(EDITED);

  await side(page, 'What shipped').click();
  await isPressed(page, 'What shipped');
  await expect(dialog(page, 'UNSAVED CHANGES')).toHaveCount(0);
  await expect(dialog(page, 'Harbor Fog')).toBeAttached();
  await expect(dialog(page, 'Catalog History Log')).toContainText('Brand was set to Tidewhistle');
  await dialog(page, 'Catalog History Log').getByRole('button', { name: 'Close' }).last().click();
  await dialog(page, 'Harbor Fog').getByRole('button', { name: 'Close', exact: true }).click();
  const saved = answer === 'Yes' ? DRAWER_NAME[kind] : undefined;
  if (saved) await expect(button(page, saved)).toBeVisible();
  for (const name of Object.values(DRAWER_NAME)) if (name !== saved) await expect(button(page, name)).toHaveCount(0);
}

async function nothingMoved(page: Page, kind: Kind) {
  await isPressed(page, 'What shipped');
  await expect(side(page, 'First version')).toBeFocused();
  await expect(dialog(page, DRAWER_NAME[kind]).getByLabel('Product Name')).toHaveValue(DRAWER_NAME[kind]);
  await side(page, 'First version').click();
  await expect(dialog(page, 'UNSAVED CHANGES')).toBeFocused();
  await isPressed(page, 'What shipped');
}

test.describe.configure({ mode: 'parallel' });

for (const where of TABS) {
  for (const [at, [kind, cover]] of CASES.entries()) {
    test(`${where}: the switch to the first version asks about ${kind === 'edit' ? 'an edit' : `a ${kind} product`} under ${cover}`, async ({ page }, { project }) => {
      test.skip(cover === 'the export' && project.name === 'phone', 'the drawer fills a phone, and the list behind it is out of use');
      test.setTimeout(90_000);
      for (const answer of answersFor(kind, at + TABS.indexOf(where))) {
        const errors = await open(page);
        await loseSomething(page, where, kind, cover);
        await side(page, 'First version').click();

        const question = dialog(page, 'UNSAVED CHANGES');
        await expect(question, answer).toBeFocused();
        await isPressed(page, 'What shipped');
        const yes = question.getByRole('button', { name: 'Yes', exact: true });
        if (kind === 'new') await expect(yes).toBeDisabled();

        if (answer === 'Escape') await page.keyboard.press('Escape');
        else if (answer === 'Close') await question.getByRole('button', { name: 'Close' }).click();
        else if (answer === 'No') await question.getByRole('button', { name: 'No', exact: true }).click();
        else await yes.click();
        await expect(question).toHaveCount(0);

        if (answer === 'Yes' || answer === 'No') await everythingWorks(page, where, kind, cover, answer);
        else await nothingMoved(page, kind);
        expect(errors, answer).toEqual([]);
      }
    });
  }
}

test('a question from a tab comes in front of an open export too', async ({ page }, { project }) => {
  test.skip(project.name === 'phone', 'the drawer fills a phone, and the list behind it is out of use');
  await open(page);
  await tab(page, 'Product drawer').click();
  await side(page, 'What shipped').click();
  await dialog(page, 'Lemon Static').getByLabel('Product Name').fill(EDITED);
  await button(page, 'Export Catalog').focus();
  await page.keyboard.press('Enter');
  await tab(page, 'History log').click();
  const question = dialog(page, 'UNSAVED CHANGES');
  await expect(question).toBeFocused();
  await question.getByRole('button', { name: 'No', exact: true }).click();
  await expect(tab(page, 'History log')).toHaveAttribute('aria-pressed', 'true');
  await expect(dialog(page, 'Catalog History Log')).toContainText('Dez Halloway');
});

test('a blank form closes without a question, and the first log opens the checked product', async ({ page }) => {
  const errors = await open(page);
  await tab(page, 'History log').click();
  await side(page, 'What shipped').click();
  await dialog(page, 'Catalog History Log').getByRole('button', { name: 'Close' }).last().click();
  await dialog(page, 'Lemon Static').getByRole('button', { name: 'Close', exact: true }).click();
  await button(page, 'Add Product').click();
  await expect(dialog(page, 'Add Product')).toBeVisible();

  await side(page, 'First version').click();
  await isPressed(page, 'First version');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('checkbox', { name: 'Select Lemon Static', exact: true }).uncheck();
  await page.getByRole('checkbox', { name: 'Select Harbor Fog', exact: true }).check();
  await button(page, 'View History Log').click();
  await expect(dialog(page, 'Catalog History Log')).toContainText('Brand was set to Tidewhistle');
  await tab(page, 'Export').click();
  await expect(dialog(page, 'Generate Catalog Export')).toBeVisible();
  expect(errors).toEqual([]);
});
