import { expect, test, type FrameLocator, type Locator, type Page } from '@playwright/test';
import { isPrivateDataMissing, privateRules } from '../unit/helpers/private-data';
import { DATA_READY, firstLoad, watchReady } from './helpers/demo-weight';
import { AFTER_DOUBLE_PRESS_MS, DOUBLE_PRESSES, doublePress, skipWithoutTouch } from './helpers/double-press';
import { delayScripts, layoutShift } from './layout-shift';

const DEMO = '/demos/migration-timeline/';
const PROJECT = '/work/migration-timeline/';
const MAX_BYTES = 90 * 1024;
const LAPTOP_FRAME = { width: 942, height: 614 };
const PHONE_FRAME = { width: 348, height: 675 };
const SMALL_PHONE_FRAME = { width: 278, height: 480 };
const STEPS = 185;
const CARDS = 25;

type Scope = Page | FrameLocator;
const ready = (scope: Scope) => scope.locator('main[data-ready="true"]').waitFor();
const button = (scope: Scope, name: string | RegExp) => scope.getByRole('button', { name, exact: typeof name === 'string' });
const heading = (scope: Scope, name: string) => scope.getByRole('heading', { name, exact: true });
const part = (page: Page) => page.locator('.part:not([hidden])');
const lead = (page: Page) => part(page).locator('.coach-lead');
const level = (page: Page) => page.locator('.map-world').getAttribute('data-level');
const desktopOnly = () => test.skip(test.info().project.name !== 'desktop', 'does not depend on the device');

let problems: string[];
test.beforeEach(({ page }) => {
  problems = [];
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  page.on('pageerror', (error) => problems.push(String(error)));
});
test.afterEach(() => expect(problems).toEqual([]));

async function open(page: Page, id?: string) {
  await page.goto(id ? `${DEMO}?open=${id}` : DEMO);
  await ready(page);
}

const settled = (page: Page) =>
  expect.poll(() => page.locator('.map-world').evaluate((world) => world.getAnimations({ subtree: true }).length)).toBe(0);

const isInside = (inner: Locator, outer: Locator) =>
  expect.poll(async () => {
    const [a, b] = [(await inner.boundingBox())!, (await outer.boundingBox())!];
    return Math.round(Math.max(b.x - a.x, b.y - a.y, a.x + a.width - b.x - b.width, a.y + a.height - b.y - b.height));
  }).toBeLessThanOrEqual(1);

async function toReview(page: Page) {
  await button(page, 'Follow one drink').click();
  for (let stop = 0; stop < 4; stop++) await button(page, 'Next').click();
}

test.describe('the map', () => {
  test('draws every card and every step that the page counts', async ({ page }) => {
    await open(page);
    await expect(heading(page, `${STEPS} steps in ${CARDS} cards`)).toBeVisible();
    const drawn = await page.locator('.map-frame').evaluate((frame) => {
      const boxes = (selector: string) => [...frame.querySelectorAll(selector)].filter((element) => element.checkVisibility())
        .map((element) => element.getBoundingClientRect()).filter(({ width, height }) => width > 1 && height > 1)
        .map(({ x, y }) => `${x.toFixed(2)},${y.toFixed(2)}`);
      return { cards: new Set(boxes('.map-card')).size, steps: new Set(boxes('.map-step')).size };
    });
    expect(drawn).toEqual({ cards: CARDS, steps: STEPS });
  });

  test('zooms by meaning: card names from afar, then icons, then the name of each step', async ({ page }) => {
    await open(page);
    const [card, label] = [page.locator('.map-card').nth(7), page.locator('[data-step="68"] .map-label')];
    expect(await level(page)).toBe('far');
    await expect(card.locator('.map-short')).toBeVisible();
    await expect(label).toBeHidden();
    await page.getByLabel('Go to a card').selectOption({ label: '8. Product Types' });
    await settled(page);
    expect(await level(page)).toBe('near');
    await expect(label).toHaveText('Product Type');
    await expect(card.locator('.map-title')).toBeVisible();
    await expect(card.locator('.map-short')).toBeHidden();
    const size = await label.evaluate((element) => parseFloat(getComputedStyle(element).fontSize) * (element.getBoundingClientRect().width / (element as HTMLElement).offsetWidth));
    expect(size).toBeGreaterThanOrEqual(10.5);
    await button(page, 'Show the whole template').click();
    expect(await level(page)).toBe(page.viewportSize()!.width < 760 ? 'tiny' : 'far');
  });

  test('moves by dragging, and a drag opens nothing', async ({ page }) => {
    await open(page);
    const [card, world] = [(await page.locator('.map-card').nth(9).boundingBox())!, page.locator('.map-world')];
    const before = await world.evaluate((element) => element.style.transform);
    await page.mouse.move(card.x + 12, card.y + 12);
    await page.mouse.down();
    await page.mouse.move(card.x + 52, card.y + 32, { steps: 5 });
    await page.mouse.up();
    expect(await world.evaluate((element) => element.style.transform)).not.toBe(before);
    await expect(heading(page, `${STEPS} steps in ${CARDS} cards`)).toBeVisible();
  });

  test('a button released outside the frame ends the drag', async ({ page }) => {
    desktopOnly();
    await open(page);
    const world = page.locator('.map-world');
    const frame = (await page.locator('.map-frame').boundingBox())!;
    await page.mouse.move(700, frame.y + 3);
    await page.mouse.down();
    await page.mouse.move(700, frame.y - 30);
    await page.mouse.up();
    const before = await world.evaluate((element) => element.style.transform);
    await page.mouse.move(650, frame.y + 200, { steps: 4 });
    await page.mouse.move(400, frame.y + 300, { steps: 4 });
    expect(await world.evaluate((element) => element.style.transform)).toBe(before);
  });

  test('every step has a name at every zoom', async ({ page }) => {
    desktopOnly();
    await open(page);
    const tree = await page.locator('.map-world').ariaSnapshot();
    expect(tree.match(/- '?button "[^"]+"/g)).toHaveLength(STEPS + CARDS);
    expect(tree.match(/- button$/gm)).toBeNull();
  });

  test('the button shows the whole template, on a phone too', async ({ page }) => {
    for (const frame of [page.viewportSize()!, PHONE_FRAME, SMALL_PHONE_FRAME]) {
      await page.setViewportSize(frame);
      await open(page);
      await button(page, 'Show the whole template').click();
      await settled(page);
      const outside = await page.locator('.map-frame').evaluate((element) => {
        const box = element.getBoundingClientRect();
        return [...element.querySelectorAll('.map-card, .map-step')].map((each) => each.getBoundingClientRect())
          .filter(({ left, right, top, bottom }) => left < box.left || right > box.right || top < box.top || bottom > box.bottom).length;
      });
      expect(outside, `${frame.width}`).toBe(0);
    }
  });

  test('the arrow keys never lose the focus outside a small frame', async ({ page }) => {
    desktopOnly();
    await page.setViewportSize(PHONE_FRAME);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    await button(page, 'Launch night').focus();
    await page.keyboard.press('Tab');
    for (let card = 1; card <= CARDS; card++) {
      const focused = page.locator('.map-hit:focus');
      await expect(focused).toHaveAttribute('data-go-card', String(card - 1));
      await isInside(focused, page.locator('.map-frame'));
      await page.keyboard.press('ArrowRight');
    }
  });

  test('a plain wheel leaves the map alone, and a pinch zooms it', async ({ page }) => {
    desktopOnly();
    await open(page);
    const zoom = () => page.locator('.map-world').evaluate((element) => new DOMMatrix(element.style.transform).a);
    const before = await zoom();
    await page.mouse.move(300, 300);
    await page.mouse.wheel(0, 200);
    expect(await zoom()).toBe(before);
    await page.locator('.map-frame').dispatchEvent('wheel', { deltaY: -60, ctrlKey: true, clientX: 300, clientY: 300 });
    expect(await zoom()).toBeGreaterThan(before);
  });

  test('works with the keyboard alone: cards, steps, and back', async ({ page }) => {
    desktopOnly();
    await open(page);
    const first = button(page, /^Card 1 of 25/);
    await first.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(button(page, /^Card 4 of 25: Clean Data/)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(heading(page, 'Clean Data (DO NOT EDIT)')).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(page.locator('[data-step="47"]')).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(heading(page, 'Filter rows')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(button(page, /^Card 4 of 25/)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(heading(page, `${STEPS} steps in ${CARDS} cards`)).toBeVisible();
    expect(await page.locator('.map-frame [tabindex="0"]').count()).toBeLessThanOrEqual(2);
  });

  test('every card opens on its steps, on the smallest phone too', async ({ page }) => {
    desktopOnly();
    await page.setViewportSize(SMALL_PHONE_FRAME);
    await open(page);
    for (const card of ['9', '22']) {
      await page.getByLabel('Go to a card').selectOption(card);
      await settled(page);
      const step = page.locator('.map-step').nth(card === '9' ? 75 : 130);
      await step.click();
      await expect(heading(page, (await step.locator('.map-label').textContent())!)).toBeVisible();
    }
  });

  test('the legend lights one kind of card', async ({ page }) => {
    await open(page);
    await button(page, /^Do not edit/).click();
    await expect(page.locator('.map-card[data-mark="edit"]').first()).toHaveCSS('opacity', '0.25');
    await expect(page.locator('.map-card[data-mark="locked"]').first()).toHaveCSS('opacity', '1');
    await button(page, /^Do not edit/).click();
    await expect(page.locator('.map-card[data-mark="edit"]').first()).toHaveCSS('opacity', '1');
  });
});

test.describe('the drink', () => {
  test('crosses the template, and the visitor is the second person', async ({ page }) => {
    await open(page);
    await toReview(page);
    await expect(heading(page, 'You’re the second person')).toBeVisible();
    await expect(part(page)).toContainText('the error log will accept that');

    await button(page, 'In the shared rule').click();
    await expect(page.locator('.map-result')).toContainText('no longer match the others');
    await button(page, 'In the finished file').click();
    await expect(page.locator('.map-result')).toContainText('export again and lose it');
    await button(page, 'In the store’s own card').click();
    await expect(heading(page, 'The store gets its own rule')).toBeVisible();
    await expect(page.locator('.map-row [data-changed]')).toHaveText(/^TypeBEVERAGE/);

    await button(page, 'Next').click();
    await expect(page.locator('.map-row [data-changed]')).toHaveText([/^UnitMILLIGRAMS/, /^Amount8/]);
    await button(page, 'Next').click();
    await expect(part(page)).toContainText('For this drink: nothing.');
    await button(page, 'Next').click();
    await expect(page.locator('.map-row caption')).toHaveText(['Product file', 'Inventory file']);
    await button(page, 'Next: a discount').click();
    await expect(heading(page, 'Can this discount move?')).toBeVisible();
  });

  test('stays in view beside the panel at every stop, with its trail behind it', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const frame of [page.viewportSize()!, LAPTOP_FRAME, PHONE_FRAME, SMALL_PHONE_FRAME]) {
      await page.setViewportSize(frame);
      await open(page);
      await button(page, 'Follow one drink').click();
      let connectors = -1;
      for (let stop = 1; stop <= 9; stop++) {
        await settled(page);
        const can = page.locator('.map-drink svg');
        await isInside(can, page.locator('.map-frame'));
        const isCovered = await can.evaluate((element) => {
          const { left, right, top, bottom } = element.getBoundingClientRect();
          const panel = document.querySelector('.map-panel')!.getBoundingClientRect();
          return left < panel.right && right > panel.left && top < panel.bottom && bottom > panel.top;
        });
        expect(isCovered, `stop ${stop} at ${frame.width}`).toBe(false);
        const trail = await page.locator('.map-trail path').count();
        if (stop === 6) expect(trail).toBe(connectors);
        else expect(trail).toBeGreaterThan(connectors);
        connectors = trail;
        if (stop < 9) await button(page, stop === 5 ? 'Show the answer' : 'Next').click();
      }
    }
  });

  test('a look around doesn’t lose its place', async ({ page }) => {
    await open(page);
    await button(page, 'Follow one drink').click();
    await button(page, 'Next').click();
    await page.getByLabel('Go to a card').selectOption({ label: '20. Lab Results' });
    await button(page, 'Back to the drink').click();
    await expect(heading(page, 'Joined on one ID')).toBeVisible();
  });
});

test.describe('the exercises', () => {
  test('clearance: one tag, three cheap packages, and the call to leave it behind', async ({ page }) => {
    await open(page, 'clearance');
    await button(page, 'Move the discount').click();
    await expect(lead(page)).toHaveText('2 fresh packages are $5 too.');
    await expect(page.locator('.shelf [data-wrong]')).toHaveCount(2);
    await button(page, 'Pick fewer products').click();
    await expect(part(page)).toContainText('where a collection can’t see it');
    await button(page, 'Leave it behind').click();
    await expect(part(page)).toContainText('My rule was never wider');
    await button(page, 'Next: launch night').click();
    await expect(heading(page, 'Migration checklist')).toBeVisible();
  });

  test('launch night: ticking on trust brings a bad morning, and the handoff shows who took over', async ({ page }) => {
    await open(page, 'launch-night');
    for (const answer of ['Tick it. I can see it.', 'Assume it ran', 'Green means go', 'Tick it. It’s only 24.', 'The barcode is probably fine']) await button(page, answer).click();
    await expect(page.locator('.problems li')).toHaveCount(4);
    await expect(page.locator('.shares li')).toHaveCount(4);
    await expect(part(page)).toContainText('Opened isn’t always completed, and our board still gave me 48% of new migrations');
    await button(page, 'Next: two lost products').click();
    await expect(page.getByTestId('outcome')).toHaveText('Query succeeded · 6 rows');
  });

  test('lost products: the query says it worked, the visitor finds what it dropped and fixes the join', async ({ page }) => {
    await open(page, 'lost-products');
    await expect(page.getByTestId('outcome')).toHaveText('Query succeeded · 6 rows');
    await expect(lead(page)).toHaveText('It succeeded. Two products are gone.');
    await button(page, 'Plum Gummies').click();
    await expect(page.locator('.hunt-said')).toHaveText('Plum Gummies is in the results.');
    await button(page, 'House Lighter').click();
    await button(page, 'Canvas Tote').click();
    await expect(part(page)).toContainText('A plain join drops any row with no match.');
    await button(page, 'left join').click();
    await button(page, 'Run').click();
    await expect(page.getByTestId('outcome')).toHaveText('Query succeeded · 8 rows');
    await expect(page.locator('.names')).toContainText('House Lighter');
    await expect(part(page)).toContainText('A colleague wrote the first version.');
    await expect(part(page)).toContainText('Stores from other systems still used Parabola.');
    await button(page, /^More from the course/).click();
    await expect(heading(page, '5. Stack two lists')).toBeVisible();
  });

  test('teach a rule, keyboard: a pressed button that goes away leaves the focus on the note, one Tab from the next button', async ({ page }) => {
    await open(page, 'teach-a-rule');
    await button(page, 'Write the rule').press('Enter');
    await expect(page.locator('.teach-note')).toBeFocused();
    await button(page, 'Twiggy Lane 3.5g Jar').press('Enter');
    await expect(page.locator('.teach-note')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(button(page, 'Create the rule')).toBeFocused();
  });

  test('teach a rule: catch the jar, save, and the next file arrives sorted', async ({ page }) => {
    await open(page, 'teach-a-rule');
    await button(page, 'Write the rule').click();
    await expect(page.getByTestId('matches')).toHaveText('5 rows match · 5 rows change');
    await button(page, 'Velvet Canoe Twig 1g').click();
    await expect(part(page)).toContainText('Look for the name that isn’t.');
    await button(page, 'Twiggy Lane 3.5g Jar').click();
    await expect(page.getByTestId('matches')).toHaveText('4 rows match · 4 rows change');
    await button(page, 'Create the rule').click();
    await expect(page.locator('[data-ruled]')).toHaveCount(4);
    await button(page, 'Load the next file').click();
    await expect(page.locator('[data-ruled]')).toHaveCount(2);
    await expect(part(page)).toContainText('no customer has migrated through it yet');
    const link = page.getByRole('link', { name: 'Open the full demo' });
    await expect(link).toHaveAttribute('href', '/work/migration-rules/');
    await expect(link).toHaveAttribute('target', '_top');
  });
});

test.describe('on the project page', () => {
  const inside = async (page: Page, address: string) => {
    await page.goto(address);
    await page.locator('.demo-panel').scrollIntoViewIfNeeded();
    const demo = page.frameLocator('.demo-panel iframe');
    await ready(demo);
    return demo;
  };

  test('each exercise has a link that opens the demo on it', async ({ page }) => {
    await page.goto(PROJECT);
    const links = await page.locator('.columns a[href*="?open="]').evaluateAll((all) => all.map((link) => link.getAttribute('href')!));
    const opens: Record<string, string> = {
      'second-review': 'You’re the second person', clearance: 'Can this discount move?',
      'launch-night': 'Migration checklist', 'lost-products': 'One query for stores already on Treez', 'teach-a-rule': 'Teach it once, and later files follow',
    };
    expect(links.map((href) => new URL(href, 'http://site').searchParams.get('open'))).toEqual(Object.keys(opens));
    for (const href of links) {
      await page.goto(href);
      await expect(page.locator('.demo-panel iframe').first()).toBeInViewport({ ratio: 0.8 });
      const demo = page.frameLocator('.demo-panel iframe');
      await ready(demo);
      await expect(heading(demo, opens[/open=([\w-]+)/.exec(href)![1]!]!)).toBeVisible();
    }
  });

  for (const kind of DOUBLE_PRESSES) {
    const toSavedRule = async (page: Page) => {
      const demo = await inside(page, `${PROJECT}?open=teach-a-rule`);
      await button(demo, 'Write the rule').click();
      await button(demo, 'Twiggy Lane 3.5g Jar').click();
      return { demo, line: demo.locator('.part:not([hidden]) .coach-lead') };
    };

    test(`teach a rule: a double press on “Create the rule” loads no file (${kind})`, async ({ page }) => {
      skipWithoutTouch(kind);
      const { demo, line } = await toSavedRule(page);
      await doublePress(button(demo, 'Create the rule'), kind);
      await expect(line).toHaveText('Four products fixed with one rule.');
      await page.waitForTimeout(AFTER_DOUBLE_PRESS_MS);
      await button(demo, 'Load the next file').click();
      await expect(line).toHaveText('2 new pre-rolls arrived sorted.');
    });

    test(`teach a rule: a double press on “Load the next file” shows the ending and stays on the page (${kind})`, async ({ page }) => {
      skipWithoutTouch(kind);
      const { demo, line } = await toSavedRule(page);
      await button(demo, 'Create the rule').click();
      await expect(line).toHaveText('Four products fixed with one rule.');
      await page.waitForTimeout(AFTER_DOUBLE_PRESS_MS);
      await doublePress(button(demo, 'Load the next file'), kind);
      await expect(line).toHaveText('2 new pre-rolls arrived sorted.');
      await page.waitForTimeout(AFTER_DOUBLE_PRESS_MS);
      await expect(page).toHaveURL(/\/work\/migration-timeline\//);
      await expect(line).toHaveText('2 new pre-rolls arrived sorted.');
      await demo.getByRole('link', { name: 'Open the full demo' }).click();
      await expect(page).toHaveURL(/\/work\/migration-rules\/$/);
    });
  }

  test('the address follows the visitor, and the page around the demo never moves', async ({ page }) => {
    const demo = await inside(page, PROJECT);
    const press = (name: string | RegExp) => button(demo, name).evaluate((element) => (element as HTMLElement).click());
    const y = await page.evaluate(() => scrollY);
    await press('Follow one drink');
    for (let stop = 0; stop < 4; stop++) await press('Next');
    await press('In the finished file');
    await press('Clearance');
    await press('Move the discount');
    await expect(page).toHaveURL(/\/work\/migration-timeline\/\?open=clearance$/);
    await press('Launch night');
    await press('Tick it. I can see it.');
    await press('Assume it ran');
    await press(/Snowflake/);
    await press('left join');
    await press('Run');
    await expect(demo.getByTestId('outcome')).toHaveText('Query succeeded · 8 rows');
    await expect(page).toHaveURL(/open=lost-products$/);
    expect(await page.evaluate(() => scrollY)).toBe(y);
  });

  test('the old addresses are gone, and nothing on the site links to them', async ({ page, request }) => {
    desktopOnly();
    test.skip(isPrivateDataMissing, 'the list of old pages is private');
    const slugs = privateRules('retired-pages')[0]!.catches;
    for (const slug of slugs) expect((await request.get(`/work/${slug}/`)).status()).toBe(404);
    for (const path of ['/work/', '/about/', '/consulting/data-migration/', '/consulting/customer-implementation/']) {
      await page.goto(path);
      await expect(page.locator(slugs.map((slug) => `a[href*="${slug}"]`).join())).toHaveCount(0);
    }
  });
});

test.describe('fit', () => {
  const WIDTHS = [278, 320, 348, 390, 686, 759, 760, 860, 942, 1024, 1440];
  const PARTS = [undefined, 'second-review', 'clearance', 'launch-night', 'lost-products', 'teach-a-rule'];

  test('no part scrolls sideways at any width, and touch targets are big enough', async ({ page }) => {
    desktopOnly();
    test.slow();
    for (const id of PARTS) {
      await open(page, id);
      if (id && id !== 'second-review') await part(page).locator('h1').first().waitFor();
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 675 });
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(wide, `${id ?? 'map'} at ${width}`).toBeLessThanOrEqual(0);
        if (width >= 600) continue;
        const small = await page.locator('main button:visible:not(.map-hit, .map-step), main a:visible').evaluateAll((all) =>
          all.filter((element) => element.getBoundingClientRect().height < 43.5).map((element) => element.textContent || element.getAttribute('aria-label')));
        expect(small, `${id ?? 'map'} at ${width}`).toEqual([]);
      }
    }
  });

  test('the first screen shows the map and what to do', async ({ page }) => {
    for (const frame of [page.viewportSize()!, LAPTOP_FRAME, PHONE_FRAME, SMALL_PHONE_FRAME]) {
      await page.setViewportSize(frame);
      await open(page);
      const box = (await button(page, 'Follow one drink').boundingBox())!;
      expect(box.y + box.height, `${frame.width} by ${frame.height}`).toBeLessThanOrEqual(frame.height);
    }
  });

  test('the clearance shelf fits a phone, with its button in the first screen', async ({ page }) => {
    desktopOnly();
    await page.setViewportSize(PHONE_FRAME);
    await open(page, 'clearance');
    const box = (await button(page, 'Move the discount').boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(PHONE_FRAME.height);
    await page.setViewportSize(SMALL_PHONE_FRAME);
    const gaps = await page.locator('.pouch-facts').evaluateAll((all) => all.map((facts) => {
      const text = document.createRange();
      text.selectNodeContents([...facts.querySelector('p')!.childNodes].find((node) => node.nodeType === Node.TEXT_NODE)!);
      return facts.querySelector('dl')!.getBoundingClientRect().left - text.getBoundingClientRect().right;
    }));
    for (const gap of gaps) expect(gap).toBeGreaterThanOrEqual(0);
  });

  test('with reduced motion the camera jumps, and every state is there', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    await toReview(page);
    await expect(page.locator('.map-world')).not.toHaveAttribute('data-gliding');
    await expect(heading(page, 'You’re the second person')).toBeVisible();
    await button(page, /Snowflake/).click();
    await button(page, 'left join').click();
    await button(page, 'Run').click();
    await expect(page.getByTestId('outcome')).toHaveText('Query succeeded · 8 rows');
  });
});

test.describe('load', () => {
  test('the first load stays small, and the other parts wait until someone heads for them', async ({ page }) => {
    desktopOnly();
    await watchReady(page, DATA_READY);
    const { bytes, files } = await firstLoad(page, DEMO);
    console.log(`first load: ${bytes} bytes`);
    expect(bytes).toBeLessThanOrEqual(MAX_BYTES);
    expect(files.filter((file) => /(?:Clearance|LaunchNight|Lesson|TeachRule)[^/]*\.js|roboto/.test(file))).toEqual([]);
  });

  test('nothing shifts while it loads', async ({ page }) => {
    await delayScripts(page);
    await page.goto(DEMO);
    await ready(page);
    expect(await layoutShift(page)).toBe(0);
  });

  test('a part that fails to load says so, and loads on the second try', async ({ page }) => {
    desktopOnly();
    await open(page);
    await page.route('**/_astro/Clearance*.js', (route) => route.abort());
    await button(page, 'Clearance').click();
    await expect(part(page)).toContainText('This part didn’t load.');
    problems = [];
    await page.unroute('**/_astro/Clearance*.js');
    await button(page, 'Try again').click();
    await expect(heading(page, 'Can this discount move?')).toBeVisible();
  });
});
