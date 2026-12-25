import { expect, test, type Page } from '@playwright/test';
import { hasPreview } from '../../src/components/previews/registry';
import { SHOW_CONSULTING } from '../../src/data/consulting-switch';
import { WORK } from './helpers/pages';
import { delayScripts, layoutShift } from './layout-shift';

const SCENE = /^\/demos\/previews\/([\w-]+)\/$/;
const WORK_SCENES = WORK.filter(({ slug }) => hasPreview(slug)).map(({ slug }) => slug);

function recordScenes(page: Page): string[] {
  const slugs: string[] = [];
  page.on('request', (request) => {
    const slug = SCENE.exec(new URL(request.url()).pathname)?.[1];
    if (slug) slugs.push(slug);
  });
  return slugs;
}

const box = (page: Page, slug: string) => page.locator(`.scene-box[data-scene="${slug}"]`);

const stateOf = (page: Page, slug: string) =>
  box(page, slug).evaluate((element) => {
    const frame = element.querySelector('iframe');
    const scene = element.querySelector(':scope > .scene') ?? frame?.contentDocument?.querySelector('.scene');
    if (!scene || (frame && !element.classList.contains('shown'))) return 'poster';
    return scene.classList.contains('still') ? 'still' : 'playing';
  });
const expectState = (page: Page, slug: string, state: string) =>
  expect.poll(() => stateOf(page, slug), { message: slug }).toBe(state);

const scrollTo = (page: Page, slug: string) =>
  box(page, slug).evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }));

async function pickCard(page: Page, slug: string) {
  await scrollTo(page, slug);
  if (!test.info().project.use.isMobile) await page.locator('.card').filter({ has: box(page, slug) }).hover();
}

test.describe('on Home', () => {
  test('only the first scene ships with the page, and another one loads when a visitor picks its row', async ({ page }) => {
    const asked = recordScenes(page);
    await page.goto('/', { waitUntil: 'load' });
    await expectState(page, 'catalog-rollout', 'playing');
    await page.waitForTimeout(1000);
    expect(asked).toEqual([]);
    await page.locator('.row').nth(1).focus();
    await expectState(page, 'winston-reports', 'playing');
    expect(asked).toEqual(['winston-reports']);
  });

  test('one scene plays at a time', async ({ page }) => {
    await page.goto('/');
    for (const [index, slug] of ['catalog-rollout', 'winston-reports', 'corc'].entries()) {
      await page.locator('.row').nth(index).focus();
      await expectState(page, slug, 'playing');
      const playing = await page.locator('.scene-box').evaluateAll(
        (boxes) =>
          boxes.filter((one) => {
            const scene = one.querySelector('.scene') ?? one.querySelector('iframe')?.contentDocument?.querySelector('.scene');
            return scene && !scene.classList.contains('still');
          }).length,
      );
      expect(playing, slug).toBe(1);
    }
  });

  test('a row that comes back plays its scene from the beginning, and loads it once', async ({ page }) => {
    const asked = recordScenes(page);
    await page.goto('/');
    const row = page.locator('.row');
    await row.nth(4).focus();
    await expectState(page, 'go-live-forecast', 'playing');
    await page.waitForTimeout(1500);
    await row.nth(5).focus();
    await expectState(page, 'go-live-forecast', 'still');
    await row.nth(4).focus();
    await expectState(page, 'go-live-forecast', 'playing');
    const time = await box(page, 'go-live-forecast').evaluate((element) =>
      Math.max(...element.querySelector('iframe')!.contentDocument!.getAnimations().map(({ currentTime }) => Number(currentTime))),
    );
    expect(time).toBeLessThan(1400);
    expect(asked.filter((slug) => slug === 'go-live-forecast')).toHaveLength(1);
  });

  test('Pause stops the scene, and Play starts it again', async ({ page }) => {
    await page.goto('/');
    await expectState(page, 'catalog-rollout', 'playing');
    const button = page.getByRole('button', { name: 'Pause previews' });
    await button.focus();
    await page.keyboard.press('Enter');
    await expectState(page, 'catalog-rollout', 'still');
    await page.locator('.row').nth(1).focus();
    await expectState(page, 'winston-reports', 'still');
    await page.getByRole('button', { name: 'Play previews' }).click();
    await expectState(page, 'winston-reports', 'playing');
    await expect(page.locator('.row.on')).toHaveAttribute('data-index', '1');
  });

  for (const [name, answer] of [
    ['an error page', { status: 500, contentType: 'text/html', body: '<h1>Oops</h1>' }],
    ['no connection', null],
  ] as const) {
    test(`a scene that fails with ${name} leaves its poster, and the row still works`, async ({ page }) => {
      await page.route('**/demos/previews/**', (route) => (answer ? route.fulfill(answer) : route.abort()));
      await page.goto('/');
      await page.locator('.row').nth(1).focus();
      await expect(page.locator('.specimen-label')).toHaveText('Open Winston reports →');
      await expect(box(page, 'winston-reports').locator('iframe')).toHaveCount(0);
      await expect(box(page, 'winston-reports').locator('.poster-title')).toHaveText('Winston reports');
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL('/work/winston-reports/');
    });
  }

  test('a scene that failed once is asked for again', async ({ page }) => {
    let isDown = true;
    await page.route('**/demos/previews/**', (route) => (isDown ? route.abort() : route.continue()));
    await page.goto('/');
    await page.locator('.row').nth(4).focus();
    await expect(box(page, 'go-live-forecast').locator('iframe')).toHaveCount(0);
    isDown = false;
    await page.locator('.row').nth(5).focus();
    await page.locator('.row').nth(4).focus();
    await expectState(page, 'go-live-forecast', 'playing');
  });
});

test('the opening scene never shows a number beside the date of another one, and ends on its result', async ({ page }) => {
  await page.goto('/');
  const wrong = await page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const seen: string[] = [];
        const end = document.querySelector('.stage .end')!;
        const step = () => {
          const share = getComputedStyle(end).getPropertyValue('--rollout-share');
          const isDated = [...end.querySelectorAll('span')].some((date) => date.checkVisibility({ opacityProperty: true }));
          if (isDated && share !== '90') seen.push(share);
          if (isDated && share === '90' && getComputedStyle(document.querySelector('.stage .run')!).opacity === '0') return resolve(seen);
          requestAnimationFrame(step);
        };
        step();
      }),
  );
  expect(wrong).toEqual([]);
});

test('a scene that has to stop while it is still loading stays still', async ({ page }) => {
  await page.route('**/demos/previews/go-live-forecast/', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 800));
    await route.continue();
  });
  await page.goto('/');
  await page.locator('.row').nth(4).focus();
  await page.locator('.row').nth(0).focus();
  await expect(box(page, 'go-live-forecast').locator('iframe')).toHaveCount(1);
  await page.waitForTimeout(1500);
  const isStill = await box(page, 'go-live-forecast').evaluate((element) =>
    element.querySelector('iframe')!.contentDocument!.querySelector('.scene')!.classList.contains('still'),
  );
  expect(isStill).toBe(true);
});

for (const path of ['/work/', '/projects/']) {
  test(`Pause on ${path} stops the scenes that already play, and Play starts them again`, async ({ page }) => {
    await page.goto(path);
    const slug = (await page.locator('.scene-box[data-scene]').first().getAttribute('data-scene'))!;
    await scrollTo(page, slug);
    await expectState(page, slug, 'playing');
    await page.getByRole('button', { name: 'Pause previews' }).evaluate((button: HTMLElement) => button.click());
    await expectState(page, slug, 'still');
    await page.getByRole('button', { name: 'Play previews' }).evaluate((button: HTMLElement) => button.click());
    await expectState(page, slug, 'playing');
  });
}

test.describe('on Work', () => {
  test('a scene loads near the screen, plays in view, and stops when it leaves', async ({ page }) => {
    const asked = recordScenes(page);
    await page.goto('/work/');
    await page.waitForTimeout(800);
    expect(asked).not.toContain('recommendation-prototype');
    await pickCard(page, 'recommendation-prototype');
    await expectState(page, 'recommendation-prototype', 'playing');
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expectState(page, 'recommendation-prototype', 'still');
    await pickCard(page, 'recommendation-prototype');
    await expectState(page, 'recommendation-prototype', 'playing');
    expect(asked.filter((slug) => slug === 'recommendation-prototype')).toHaveLength(1);
  });

  test('a fast scroll to the end loads nothing on the way, and moves nothing', async ({ page }) => {
    const asked = recordScenes(page);
    await page.setViewportSize({ width: page.viewportSize()!.width, height: 500 });
    await delayScripts(page);
    await page.goto('/work/');
    await page.waitForTimeout(600);
    const early = [...asked];
    await page.evaluate(async () => {
      const end = document.documentElement.scrollHeight;
      for (let top = 0; top < end; top += 700) {
        window.scrollTo({ top, behavior: 'instant' });
        await new Promise(requestAnimationFrame);
      }
      window.scrollTo({ top: end, behavior: 'instant' });
    });
    await expect.poll(() => stateOf(page, 'recommendation-prototype')).not.toBe('poster');
    expect(asked.slice(early.length)).not.toContain('go-live-forecast');
    expect(await layoutShift(page)).toBe(0);
  });

  test('every scene shows, and none moves the page', async ({ page }) => {
    await page.goto('/work/');
    const height = () => page.evaluate(() => document.documentElement.scrollHeight);
    const before = await height();
    for (const slug of WORK_SCENES) {
      await pickCard(page, slug);
      await expectState(page, slug, 'playing');
    }
    expect(await height()).toBe(before);
    expect(await layoutShift(page)).toBe(0);
  });

  test('Pause stops every scene, also the ones that come later', async ({ page }) => {
    await page.goto('/work/');
    await page.getByRole('button', { name: 'Pause previews' }).click();
    await scrollTo(page, 'go-live-forecast');
    await expectState(page, 'go-live-forecast', 'still');
  });

  test('a failed scene leaves the poster on its card', async ({ page }) => {
    await page.route('**/demos/previews/**', (route) => route.abort());
    await page.goto('/work/');
    await scrollTo(page, 'catalog-rollout');
    await page.waitForTimeout(600);
    expect(await stateOf(page, 'catalog-rollout')).toBe('poster');
    await expect(box(page, 'catalog-rollout').locator('.poster')).toBeVisible();
  });
});

const listStates = (page: Page) =>
  page.locator('.scene-box.shown').evaluateAll((boxes) => {
    const isStill = (one: Element) => one.querySelector('iframe')!.contentDocument!.querySelector('.scene')!.classList.contains('still');
    const names = (some: Element[]) => some.map((one) => (one as HTMLElement).dataset.scene!);
    return { playing: names(boxes.filter((one) => !isStill(one))), still: names(boxes.filter(isStill)) };
  });
const playing = async (page: Page) => (await listStates(page)).playing;

for (const path of ['/projects/', '/work/', '/search/', ...(SHOW_CONSULTING ? ['/consulting/'] : [])]) {
  test(`on ${path} one preview plays at a time, and the others near it show their finished picture`, async ({ page }) => {
    await page.goto(path);
    await scrollTo(page, (await page.locator('.scene-box').nth(1).getAttribute('data-scene'))!);
    await expect.poll(async () => (await playing(page)).length).toBe(1);
    await expect.poll(async () => (await listStates(page)).still.length).toBeGreaterThan(0);
    const most = await page.evaluate(async () => {
      let max = 0;
      for (const end = performance.now() + 6000; performance.now() < end; await new Promise(requestAnimationFrame)) {
        const moving = [...document.querySelectorAll('.scene-box.shown iframe')].filter(
          (frame) => !(frame as HTMLIFrameElement).contentDocument!.querySelector('.scene')!.classList.contains('still'));
        max = Math.max(max, moving.length);
      }
      return max;
    });
    expect(most).toBe(1);
  });
}

test('with a mouse, the cards on the screen take one turn each, and the card under the pointer goes first', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a phone has no pointer');
  await page.goto('/projects/');
  await expect.poll(() => playing(page)).toEqual(['landrace-ops']);
  await page.locator('.card').nth(1).hover();
  await expect.poll(() => playing(page)).toEqual(['use-ai']);
  await page.locator('.card').nth(0).getByRole('link').focus();
  await expect.poll(() => playing(page)).toEqual(['landrace-ops']);
  await page.locator('.card').nth(0).getByRole('link').blur();
  await page.mouse.move(0, 0);
  await expect.poll(() => playing(page), { timeout: 15_000 }).toEqual([]);
});

test('on a phone the card nearest the middle plays', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'a laptop goes by the pointer');
  await page.goto('/work/');
  for (const slug of ['catalog-health-score', 'brand-cleanup']) {
    await scrollTo(page, slug);
    await expect.poll(() => playing(page)).toEqual([slug]);
  }
});

test('Pause lasts from page to page, and Play too', async ({ page }) => {
  await page.goto('/projects/');
  await page.getByRole('button', { name: 'Pause previews' }).click();
  await page.goto('/work/');
  await expect(page.getByRole('button', { name: 'Play previews' })).toBeVisible();
  await expect.poll(async () => (await listStates(page)).still.length).toBeGreaterThan(0);
  await page.waitForTimeout(500);
  expect(await playing(page)).toEqual([]);
  await page.goto('/');
  await expectState(page, 'catalog-rollout', 'still');
  await page.getByRole('button', { name: 'Play previews' }).click();
  await page.goto('/work/');
  await expect(page.getByRole('button', { name: 'Pause previews' })).toBeVisible();
  await expect.poll(async () => (await playing(page)).length).toBe(1);
});

test('Pause still works in a browser that blocks the storage', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'sessionStorage', { get: () => { throw new DOMException('blocked', 'SecurityError'); } });
  });
  await page.goto('/projects/');
  await expect.poll(async () => (await playing(page)).length).toBe(1);
  await page.getByRole('button', { name: 'Pause previews' }).click();
  await expect.poll(() => playing(page)).toEqual([]);
  await expect(page.getByRole('button', { name: 'Play previews' })).toBeVisible();
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  for (const [path, slug] of [['/work/', 'catalog-rollout'], ['/projects/', 'corc'], ['/', 'catalog-rollout']] as const) {
    test(`${path} shows the finished frame, moves nothing, and needs no pause button`, async ({ page }) => {
      await page.goto(path);
      await scrollTo(page, slug);
      await expect.poll(() => stateOf(page, slug)).not.toBe('poster');
      const moving = await page.evaluate(() =>
        [document, ...[...document.querySelectorAll('iframe')].map((frame) => frame.contentDocument!)]
          .flatMap((one) => one.getAnimations()).length,
      );
      expect(moving).toBe(0);
      await expect(page.locator('.pause')).toBeHidden();
    });
  }
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  for (const [path, count] of [['/work/', WORK.length], ['/projects/', 4]] as const) {
    test(`${path} reads well: each card has its poster, words, and link`, async ({ page }) => {
      await page.goto(path);
      const cards = page.locator('.card');
      await expect(cards).toHaveCount(count);
      for (const card of await cards.all()) {
        await expect(card.locator('.poster-title')).toBeVisible();
        await expect(card.locator('.summary')).toBeVisible();
        await expect(card.getByRole('link')).toHaveAttribute('href', /^\/work\/[\w-]+\/$/);
      }
      await expect(page.locator('.pause')).toBeHidden();
    });
  }

  test('Home rests on the finished frame of its first scene', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.stage .scene')).toBeVisible();
    const name = await page.locator('.stage .run').evaluate((run) => getComputedStyle(run).animationName);
    expect(name).toBe('none');
    await expect(page.locator('.pause')).toBeHidden();
  });
});

test('the previews are hidden from screen readers and take no focus, on every page that shows them', async ({ page }) => {
  for (const path of ['/', '/work/', '/projects/']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    for (const one of await page.locator('.scene-box').all()) {
      expect(await one.evaluate((element) => element.closest('[aria-hidden="true"]') !== null)).toBe(true);
    }
    const reachable = await page.locator('.scene-box :is(a, button, input, [tabindex], iframe)').evaluateAll((all) =>
      all.filter((one) => (one as HTMLElement).tabIndex >= 0).length,
    );
    expect(reachable, path).toBe(0);
  }
});
