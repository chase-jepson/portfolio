import { expect, test, type Locator, type Page } from '@playwright/test';
import { site } from '../../src/data/site';
import { finalText } from '../../src/lib/highlight';
import { openLabel } from '../../src/lib/home-data';
import { factOf } from '../../src/lib/home-facts';
import { PROJECTS as PERSONAL, WORK } from './helpers/pages';
import { delayScripts, layoutShift } from './layout-shift';

const PROJECTS = [...WORK, ...PERSONAL]
  .filter(({ data }) => data.homeOrder)
  .toSorted((a, b) => a.data.homeOrder! - b.data.homeOrder!)
  .map(({ slug, data }) => {
    const highlights = data.highlights.map((highlight) => ({ text: finalText(highlight), label: highlight.label }));
    return { slug, label: openLabel(data.title), name: data.title, highlights, first: highlights[0]!.text };
  });
const ONE_ROUND = [...PROJECTS.keys()].slice(1).concat(0);
const LONG_READ_MS = 60_000;
const PASSING_MS = 100;
const RESTED_MS = 200;
const MAX_TABS = 30;
const WIDTHS = [320, 360, 390, 430, 768, 960, 1024, 1440];
const FULL_PAGE_HEIGHT = 2600;

const row = (page: Page, index: number) => page.locator('.row').nth(index);
const preview = (page: Page) => page.locator('.specimen').getByRole('link');
const highlightValues = (page: Page) => page.locator('.highlight dd:first-of-type');

async function expectActive(page: Page, index: number) {
  await expect(page.locator('.row.on')).toHaveAttribute('data-index', String(index));
  await expect(preview(page)).toHaveAccessibleName(PROJECTS[index].label);
  await expect(preview(page)).toHaveAttribute('href', `/work/${PROJECTS[index].slug}/`);
  const shown = page.locator('[data-preview]').evaluateAll((all) =>
    all.flatMap((one, i) => (getComputedStyle(one).visibility === 'visible' ? [i] : [])),
  );
  expect(await shown).toEqual([index]);
  await expect(highlightValues(page).first()).toHaveText(PROJECTS[index].first);
}

test('opens with who I am and the seven projects, in order', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Chase Jepson');
  await expect(page.locator('h1 + .tenure')).toHaveText('Product Manager at Treez since 2025, at Treez since 2021.');
  await expect(page.locator('.tenure + .role')).toHaveText('Product manager building cannabis retail software and AI tools.');
  await expect(page.locator('.role + .headline')).toHaveText('I take products from idea to everyday use.');
  await expect(page.locator('.lede')).toHaveText([...site.intro]);
  await expect(page.locator('.row')).toHaveCount(PROJECTS.length);
  for (const [index, { slug }] of PROJECTS.entries()) {
    await expect(row(page, index)).toHaveAttribute('href', `/work/${slug}/`);
    await expect(row(page, index)).toHaveAttribute('data-index', String(index));
  }
  await expect(page.locator('.lede').first()).toHaveText(
    'I talk to the people doing the work, decide what to build, design it, build it and lead the rollout.',
  );
});

test('each row says what the project is, whose it is and where it stands, without a number', async ({ page }) => {
  await page.goto('/');
  await expect(row(page, 0)).toHaveAccessibleName('Catalog rollout Treez Implementation · 13% → 90% of active stores');
  await expect(row(page, 1)).toHaveAccessibleName('Winston reports Treez Retail reports · one from my prototype to production');
  await expect(row(page, 2)).toHaveAccessibleName('Corc the Cyborg Personal Mac app for AI agents · I use it In progress');
  await expect(page.locator('.fact')).toHaveText(PROJECTS.map(({ slug }) => factOf(slug)));
  await expect(page.locator('.highlights-label')).toHaveText('Catalog rollout');
  expect(await page.locator('main').textContent()).not.toMatch(/\b0[1-7]\b/);
});

for (const [name, size] of [['a large phone', { width: 390, height: 844 }], ['a small phone', { width: 375, height: 667 }]] as const) {
  test(`the first screen of ${name} has the name, the headline, and the whole preview`, async ({ page }) => {
    test.skip(test.info().project.name !== 'phone', 'sets its own size');
    await page.setViewportSize(size);
    await page.goto('/');
    for (const part of ['h1', '.tenure', '.role', '.headline', '.specimen']) {
      await expect(page.locator(part), part).toBeInViewport({ ratio: 1 });
    }
    const tops = await page.locator('h1, .tenure, .role, .headline, .specimen, .lede').evaluateAll((all) => all.map((one) => one.getBoundingClientRect().top));
    expect(tops).toEqual(tops.toSorted((a, b) => a - b));
  });
}

test('the opening paragraphs have 60 words at most', () => {
  expect(site.intro.join(' ').split(/\s+/).length).toBeLessThanOrEqual(60);
});

test('on a phone the preview scrolls away with the page, so the whole screen is for the list', async ({ page }) => {
  test.skip(test.info().project.name !== 'phone', 'sets its own sizes');
  for (const size of [{ width: 320, height: 700 }, { width: 390, height: 844 }, { width: 768, height: 1024 }]) {
    await page.setViewportSize(size);
    await page.goto('/');
    await row(page, 0).evaluate((one) => scrollTo({ top: one.getBoundingClientRect().top + scrollY, behavior: 'instant' }));
    await expect(page.locator('.specimen'), `${size.width}px`).not.toBeInViewport();
  }
});

test('in a row, no two words touch and nothing leaves it, at any width', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'sets its own widths');
  await page.goto('/');
  for (const width of [...WIDTHS, 375, 899, 900]) {
    await page.setViewportSize({ width, height: 900 });
    const wrong = await page.locator('.row').evaluateAll((rows, screen) =>
      rows.flatMap((one) => {
        const edge = Math.min(one.getBoundingClientRect().right, screen);
        return [...one.querySelectorAll('.line')].filter((line) => {
          const [left, right] = [...line.children].map((part) => part.getBoundingClientRect());
          return left!.right > edge + 0.5 || (right && (right.left - left!.right < 8 || right.right > edge));
        }).map((line) => line.textContent);
      }), width);
    expect.soft(wrong, `${width}px`).toEqual([]);
  }
});

test('leads on to all the work and all the personal projects', async ({ page }) => {
  await page.goto('/');
  const more = page.locator('.more a');
  await expect(more).toHaveText(['All my work at Treez →', 'All personal apps →']);
  expect(await more.evaluateAll((links) => links.map((link) => link.getAttribute('href')))).toEqual(['/work/', '/projects/']);
});

test('no horizontal overflow', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.row')).toHaveCount(PROJECTS.length);
  const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(contentWidth).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test.describe('with a mouse', () => {
  test.skip(({ isMobile }) => isMobile, 'phones have no hover');

  test('hover swaps specimen and highlights', async ({ page }) => {
    await page.goto('/');
    await row(page, 1).hover();
    await expectActive(page, 1);
    await expect(page.locator('.specimen-label')).toHaveText('Open Winston reports →');
    await expect(page.locator('.highlights-label')).toHaveText(PROJECTS[1]!.name);
    await expect(highlightValues(page)).toHaveText(PROJECTS[1]!.highlights.map(({ text }) => text));
    await expect(page.locator('.highlight dt:first-of-type')).toHaveText(PROJECTS[1]!.highlights.map(({ label }) => label));
  });

  test('the numbers are final at once: none counts up', async ({ page }) => {
    await page.goto('/');
    const seen = await recordHighlights(page);
    for (const index of [6, 4]) {
      await row(page, index).hover();
      await expectActive(page, index);
    }
    await page.waitForTimeout(1000);
    const final = [6, 4].flatMap((index) => PROJECTS[index]!.highlights.map(({ text }) => text));
    expect(await seen()).toEqual(final);
  });

  test('a pointer that only passes over a row picks nothing, and one that rests does', async ({ page }) => {
    await page.clock.install();
    await page.goto('/');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500));
    for (const index of [1, 2, 3]) {
      await row(page, index).hover();
      await page.clock.runFor(PASSING_MS);
    }
    await page.mouse.move(1, 1);
    await page.clock.runFor(LONG_READ_MS);
    await expectActive(page, 0);
    await row(page, 3).hover();
    await page.clock.runFor(RESTED_MS);
    await expectActive(page, 3);
    await page.mouse.move(1, 1);
    await page.clock.runFor(LONG_READ_MS);
    await expectActive(page, 3);
  });

  test('one click opens the project page', async ({ page }) => {
    await page.goto('/');
    await row(page, 1).click();
    await expect(page).toHaveURL('/work/winston-reports/');
  });
});

test.describe('with touch', () => {
  test.skip(({ isMobile }) => !isMobile, 'phone only');

  for (const index of [0, 2, 5]) {
    test(`one tap on row ${index + 1} opens its project`, async ({ page }) => {
      await page.goto('/');
      await expect(page.getByText(/tap to preview/i)).toHaveCount(0);
      await row(page, index).tap();
      await expect(page).toHaveURL(`/work/${PROJECTS[index]!.slug}/`);
    });
  }
});

test('Home holds still: the first project, its link and its numbers stay', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  const seen = await recordHighlights(page);
  await page.clock.runFor(LONG_READ_MS);
  await expectActive(page, 0);
  expect(await seen()).toEqual([]);
  await page.locator('.pause').click();
  await page.locator('.pause').click();
  await page.clock.runFor(LONG_READ_MS);
  await expectActive(page, 0);
});

test('the picture opens the project that shows, and Pause beside it opens nothing', async ({ page, isMobile }) => {
  const press = (target: Locator) => (isMobile ? target.tap() : target.click());
  await page.goto('/');
  await press(page.getByRole('button', { name: 'Pause previews' }));
  await expect(page.getByRole('button', { name: 'Play previews' })).toBeVisible();
  await expect(page).toHaveURL('/');
  await row(page, 4).focus();
  await expectActive(page, 4);
  await page.locator('.specimen').scrollIntoViewIfNeeded();
  const picture = (await page.locator('.specimen .stage').boundingBox())!;
  const [x, y] = [picture.x + picture.width / 2, picture.y + picture.height / 2];
  await (isMobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
  await expect(page).toHaveURL(`/work/${PROJECTS[4]!.slug}/`);
});

test('keyboard: Enter on the preview opens the project that shows', async ({ page }) => {
  await page.goto('/');
  await row(page, 1).focus();
  await preview(page).focus();
  await expectActive(page, 1);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(`/work/${PROJECTS[1]!.slug}/`);
});

test('Pause settles highlights that are still fading in', async ({ page }) => {
  await page.goto('/');
  const fading = () => page.locator('.highlight').evaluateAll((all) => all.flatMap((one) => one.getAnimations()).length);
  const [before, after] = await page.evaluate(() => {
    const count = () => [...document.querySelectorAll('.highlight')].flatMap((one) => one.getAnimations()).length;
    document.querySelectorAll<HTMLElement>('.row')[4]!.focus();
    const moving = count();
    document.querySelector<HTMLElement>('.pause')!.click();
    return [moving, count()];
  });
  expect([before, after]).toEqual([4, 0]);
  await row(page, 5).focus();
  expect(await fading()).toBe(0);
});

test('keyboard: Tab previews, Enter opens', async ({ page }) => {
  await page.goto('/');
  const focusedIndex = () =>
    page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.index);
  for (let i = 0; i < MAX_TABS && (await focusedIndex()) === undefined; i += 1) {
    await page.keyboard.press('Tab');
  }
  expect(await focusedIndex()).toBe('0');
  await page.keyboard.press('Tab');
  expect(await focusedIndex()).toBe('1');
  await expect(row(page, 1)).not.toHaveCSS('outline-style', 'none');
  await expectActive(page, 1);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/work/winston-reports/');
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('rows, specimen, and highlights all show', async ({ page }) => {
    await page.goto('/');
    for (const [index, { slug }] of PROJECTS.entries()) {
      await expect(row(page, index)).toBeVisible();
      await expect(row(page, index)).toHaveAttribute('href', `/work/${slug}/`);
    }
    await expectActive(page, 0);
    await expect(highlightValues(page)).toHaveText(PROJECTS[0]!.highlights.map(({ text }) => text));
    for (const value of await highlightValues(page).all()) await expect(value).toBeVisible();
    await row(page, 2).click();
    await expect(page).toHaveURL('/work/corc/');
  });
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('shows everything immediately, and a new row without a fade', async ({ page }) => {
    await page.goto('/');
    const opacities = await page
      .locator('.row, .row :is(.title, .fact, .org, .status), [data-preview="0"]')
      .evaluateAll((elements) => elements.map((element) => getComputedStyle(element).opacity));
    expect(opacities.length).toBeGreaterThan(PROJECTS.length);
    expect(new Set(opacities)).toEqual(new Set(['1']));

    await row(page, 6).focus();
    await expectActive(page, 6);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  });
});

test('nothing shifts during load, or when a visitor goes through every row', async ({ page }) => {
  await page.setViewportSize({ width: page.viewportSize()!.width, height: FULL_PAGE_HEIGHT });
  await delayScripts(page);
  await page.goto('/');
  const strip = page.locator('.strip');
  const before = await strip.boundingBox();
  for (const index of ONE_ROUND) {
    await row(page, index).focus();
    await expect(page.locator('.row.on')).toHaveAttribute('data-index', String(index));
    expect(await strip.boundingBox(), `strip with row ${index} active`).toEqual(before);
  }
  expect(await layoutShift(page)).toBe(0);
});

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test.describe(`at every width, motion: ${reducedMotion}`, () => {
    test.use({ contextOptions: { reducedMotion } });

    test('swapping projects moves nothing', async ({ page }) => {
      test.skip(test.info().project.name !== 'desktop', 'sets its own widths');
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: FULL_PAGE_HEIGHT });
        await page.goto('/');
        const before = await positions(page);
        for (const index of ONE_ROUND) {
          await row(page, index).focus();
          await expectActive(page, index);
          expect.soft(await positions(page), `${width}px, row ${index}`).toEqual(before);
        }
      }
    });
  });
}

function positions(page: Page) {
  return page.evaluate(() => {
    document.getAnimations().forEach((animation) => animation.finish());
    const place = (selector: string) =>
      [...document.querySelectorAll(selector)].map((element) => {
        const { left, top } = element.getBoundingClientRect();
        return `${left.toFixed(1)},${top.toFixed(1)}`;
      });
    return {
      strip: place('.strip'),
      labels: place('.highlight dt:first-of-type'),
      specimen: place('.specimen'),
      specimenHeight: document.querySelector('.specimen')!.getBoundingClientRect().height,
    };
  });
}

async function recordHighlights(page: Page): Promise<() => Promise<string[]>> {
  const seen = await page.locator('.highlights dl').evaluateHandle((list) => {
    const texts: string[] = [];
    new MutationObserver((changes) =>
      changes.forEach(({ target }) => {
        if (target.nodeName === 'DD') texts.push(target.textContent!);
      }),
    ).observe(list, { childList: true, subtree: true });
    return texts;
  });
  return () => seen.jsonValue();
}
