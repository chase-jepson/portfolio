import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { openMenu, TOUR_STEPS } from './helpers/help-demo';
import { importantsThatBeatAStrongerPageRule, lookSource, lookValuesThatWin, resetsOutsideTheLayer, stylesThatMoveWhenTheLookComesLast } from './helpers/look-layers';

const LOOKS = [
  {
    name: 'kit',
    dir: 'src/demos/kit/css',
    prefix: 'k',
    marker: '--k-green:',
    demos: [
      'brand-cleanup', 'bulk-price-update', 'catalog-health-score', 'distributor-migration', 'help-inside-the-app', 'kit', 'migration-rules',
      'prompt-to-product', 'recommendation-prototype', 'winston-adoption',
    ],
  },
  { name: 'salesforce', dir: 'src/demos/salesforce', prefix: 'sf', marker: '--sf-box-line:', demos: ['launch-automation', 'weedy'] },
] as const;
const SENTINELS = ['7.5px', 'rgb(1, 2, 3)', '123', 'list-item', 'flow-root', 'dotted', 'nowrap', 'italic'];
const MIN_CHECKED = 40;
const SMALL_PHONE_FRAME = { width: 278, height: 480 };

for (const look of LOOKS) {
  for (const demo of look.demos) {
    test.describe(`${look.name}: ${demo}`, () => {
      const trial = { source: lookSource(look.dir), prefix: look.prefix, sentinels: SENTINELS };

      test.beforeEach(async ({ page }) => {
        await page.goto(`/demos/${demo}/`);
      });

      test('a page rule before every file of the look still beats it', async ({ page }) => {
        const { checked, lookWins } = await page.evaluate(lookValuesThatWin, trial);
        expect(checked).toBeGreaterThanOrEqual(MIN_CHECKED);
        expect(lookWins, `values of the look that beat an earlier page rule, of ${checked}`).toEqual([]);
      });

      test("a page rule in the look's reset sublayer loses to the look, even after every file of it", async ({ page }) => {
        const { checked, testWins } = await page.evaluate(lookValuesThatWin, { ...trial, layer: `${look.name}.reset`, isLast: true });
        expect(checked).toBeGreaterThanOrEqual(MIN_CHECKED);
        expect(testWins, `reset values that beat the look, of ${checked}`).toEqual([]);
      });

      test("the page keeps its element resets in the look's reset sublayer", async ({ page }) => {
        expect(await page.evaluate(resetsOutsideTheLayer)).toEqual([]);
      });

      test("a stronger page rule with !important beats the look's !important", async ({ page }) => {
        const { checked, lookWins } = await page.evaluate(importantsThatBeatAStrongerPageRule, trial);
        expect(checked).toBeGreaterThan(0);
        expect(lookWins).toEqual([]);
      });

      test('nothing on the first screen changes when the look loads again last', async ({ page }) => {
        expect(await page.evaluate(stylesThatMoveWhenTheLookComesLast, trial.source)).toEqual([]);
      });
    });
  }

  test(`the list names every demo that loads the ${look.name} look`, () => {
    const css = (html: string) => [...html.matchAll(/href="(\/_astro\/[^"]+\.css)"/g)].map(([, href]) => readFileSync(join('dist', href!), 'utf8'));
    const loadsLook = (demo: string) => {
      const html = readFileSync(join('dist/demos', demo, 'index.html'), 'utf8');
      return [html, ...css(html)].some((text) => text.includes(look.marker));
    };
    const pages = readdirSync('dist/demos', { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('/index.html') && !file.startsWith('previews/'));
    const demos = pages.map((file) => file.slice(0, -'/index.html'.length));
    expect(demos.filter(loadsLook).toSorted()).toEqual(look.demos);
  });
}

test('help-inside-the-app: the menu and the tour keep their places when the kit loads last', async ({ page }) => {
  await openMenu(page);
  for (const { does } of TOUR_STEPS.slice(0, 2)) await does(page);
  await expect(page.locator('.hd-tip')).toBeVisible();
  expect(await page.evaluate(stylesThatMoveWhenTheLookComesLast, lookSource('src/demos/kit/css'))).toEqual([]);
});

test('weedy in a 278 px frame: the sheet, the facts, and the boxes keep their phone sizes when Salesforce loads last', async ({ page }) => {
  await page.setViewportSize(SMALL_PHONE_FRAME);
  await page.goto('/demos/weedy/');
  await expect(page.getByRole('dialog', { name: 'Weedy' })).toBeVisible();
  expect(await page.evaluate(stylesThatMoveWhenTheLookComesLast, lookSource('src/demos/salesforce'))).toEqual([]);
});

test('weedy: a box that the script focuses after a key press shows the page focus ring, not the look\'s none', async ({ page }) => {
  await page.goto('/demos/weedy/');
  await expect(page.getByRole('dialog', { name: 'Weedy' })).toBeVisible();
  await page.keyboard.press('Shift');
  const rings = await page.locator('.sf-panel__body, .sf-table').evaluateAll((boxes) => boxes.filter((box) => box.checkVisibility()).map((box) => {
    (box as HTMLElement).focus({ preventScroll: true });
    return `${box.className}: ${getComputedStyle(box).outlineStyle}`;
  }));
  expect(rings.length).toBeGreaterThan(0);
  expect(rings.filter((ring) => !ring.endsWith('solid'))).toEqual([]);
});

test('weedy: the 278 px sheet keeps its phone layout when the Salesforce stylesheet loads last', async ({ page }) => {
  test.skip(test.info().project.name !== 'phone', 'phones only');
  await page.setViewportSize(SMALL_PHONE_FRAME);
  await page.goto('/demos/weedy/');
  await expect(page.locator('#weedy')).toHaveAttribute('data-ready', '');
  await page.addStyleTag({ path: 'src/demos/salesforce/salesforce.css' });
  const layout = await page.evaluate(() => {
    const field = (id: string) => {
      const { height, fontSize } = getComputedStyle(document.getElementById(id)!);
      return { height, fontSize };
    };
    return {
      sheet: document.getElementById('weedy-panel')!.getBoundingClientRect().width,
      columns: getComputedStyle(document.querySelector('.sf-facts')!).gridTemplateColumns.split(' ').length,
      job: field('w-home-option'),
      search: field('w-home-case'),
    };
  });
  const box = { height: '44px', fontSize: '16px' };
  expect(layout).toEqual({ sheet: SMALL_PHONE_FRAME.width, columns: 2, job: box, search: box });
});
