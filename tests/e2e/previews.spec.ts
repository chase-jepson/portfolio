import { expect, test, type Locator, type Page } from '@playwright/test';
import { measurePage, measureScene } from '../../scripts/check-budgets.mjs';
import { PREVIEWS, previewPath } from '../../src/components/previews/registry';
import { POINTS } from '../../src/demos/catalog-rollout/data';
import { FORECAST_LOOK } from '../../src/demos/go-live-forecast/look';
import { rankSentence } from '../../src/demos/landrace/report/lib/derive';

const HOME_LIMIT_BYTES = 50 * 1024;
const SCENE_LIMIT_BYTES = 30 * 1024;
const WIDTHS = [278, 318, 326, 350, 388, 430, 470, 508, 640, 728, 819];
const BOX_WIDTHS: Record<number, number> = { 390: 348, 1024: 452, 1440: 502 };
const AA_CONTRAST = 4.5;
const MIN_CHECK_GAP_PX = 6;
const MIN_RANK_GAP_PX = 8;
const RANKS = [rankSentence(10, 11, true), rankSentence(10, 11, false)];
const FROG = /\/corc-frog\.[^/]+\.webp$/;

const SCENES: { slug: keyof typeof PREVIEWS; shows: string[]; over: string[] }[] = [
  { slug: 'catalog-rollout', shows: ['.end', '.start', '.line', '.mine'], over: ['.run'] },
  { slug: 'prompt-to-product', shows: ['.switch', '.shipped .title', '.shipped .head'], over: [] },
  { slug: 'go-live-forecast', shows: ['.end', '.dot', '.goal', '.over', '.up'], over: ['.before'] },
  { slug: 'recommendation-prototype', shows: ['.shopper', '.says', '.rule', '.count .on', '.on .name', '.on .price'], over: ['.cards.off'] },
  { slug: 'landrace-ops', shows: ['.score', '.delta', '.rank', '.mark.best', '.dimension'], over: ['.scan'] },
  { slug: 'use-ai', shows: ['.chip', '.new', '.bar.session', '.bar.weekly', '.spark', '.alert'], over: ['.old'] },
  { slug: 'chido-guey', shows: ['.word', '.answer', '.answer svg', '.bubble', '.mascot'], over: [] },
  {
    slug: 'corc',
    shows: ['.claude .chip', '.mark', '.rotate', '.value', '.rotated', '.new', '.frog'],
    over: ['.ask', '.handing', '.handoff', '.old'],
  },
  { slug: 'help-inside-the-app', shows: ['.add', '.made', '.made .name', '.third', '.cursor svg'], over: ['.window', '.first', '.second'] },
  { slug: 'sales-demo', shows: ['.store', '.where', '.tax .now', '.reels', '.foot'], over: ['.tax .was', '.same'] },
  { slug: 'weedy', shows: ['.case b', '.steps.now', '.box', '.value', '.tab', '.count'], over: ['.panel', '.steps.was'] },
  { slug: 'customer-health-score', shows: ['.same', '.why', '.head i', '.label', '.name', '.falling .now'], over: ['.was'] },
  {
    slug: 'winston-reports',
    shows: ['.tag', '.cut', '.deal', '.choice', '.verdict .everyday', '.under', '.ends span'],
    over: ['.full', '.verdict .regular', '.over'],
  },
  { slug: 'winston-adoption', shows: ['.popup', '.title', '.topics li', '.main', '.hand svg', '.two', '.some'], over: ['.one', '.none'] },
  { slug: 'catalog-health-score', shows: ['.picture', '.worth', '.ring', '.score', '.points', '.part'], over: ['.ask'] },
  { slug: 'brand-cleanup', shows: ['.art svg', '.name', '.facts', '.verified', '.about', '.gone s'], over: ['.list'] },
  { slug: 'bulk-price-update', shows: ['.undo', '.done', '.kept', '.price'], over: ['.file', '.edit', '.import', '.press'] },
  { slug: 'launch-automation', shows: ['.fixed', '.chip .now', '.added', '.bar'], over: ['.sent', '.unknown', '.chip .was', '.packet'] },
  { slug: 'migration-timeline', shows: ['.panel', '.right', '.trail'], over: ['.near', '.wrong'] },
  { slug: 'distributor-migration', shows: ['.stop', '.name', '.count', '.pill', '.squares', '.key'], over: ['.split', '.plans', '.file'] },
  { slug: 'migration-rules', shows: ['.chip.place', '.unless', '.name', '.moved .to', '.jar .from', '.tag'], over: ['.jar .to', '.oops'] },
];

const scene = (page: Page) => page.locator('.scene');

async function show(page: Page, slug: string) {
  const { width } = page.viewportSize()!;
  await page.setViewportSize({ width: BOX_WIDTHS[width] ?? width, height: 216 });
  await page.goto(previewPath(slug));
  await expect(scene(page)).toBeVisible();
  await page.evaluate(async () => {
    await Promise.all([...document.fonts].map((font) => font.load()));
    document.body.style.display = 'none';
    document.body.getBoundingClientRect();
    document.body.style.display = '';
  });
}

const play = (page: Page) => scene(page).evaluate((element) => element.classList.remove('still'));

const textClip = (element: Locator) =>
  element.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const { left, top, right, height } = range.getBoundingClientRect();
    const end = Math.min(right, el.getBoundingClientRect().right);
    return { x: left, y: top, width: end - left, height };
  });

async function linesBehindFrog(page: Page) {
  const covered: string[] = [];
  await scene(page).scrollIntoViewIfNeeded();
  for (const line of await scene(page).locator('.new p').all()) {
    const clip = await textClip(line);
    const shown = await page.screenshot({ clip });
    const hideFrog = await page.addStyleTag({ content: '.frog { visibility: hidden }' });
    if (!shown.equals(await page.screenshot({ clip }))) covered.push((await line.textContent())!);
    await hideFrog.evaluate((style) => style.parentNode!.removeChild(style));
  }
  return covered;
}

const roomForRanks = (page: Page) =>
  scene(page)
    .locator('.score-row')
    .evaluate((row, sentences) => {
      const parts = [...row.children].filter((part) => part.getClientRects().length > 0);
      const rank = parts.pop()!;
      const now = rank.textContent;
      const room = sentences.map((sentence) => {
        rank.textContent = sentence;
        const { left, right } = rank.getBoundingClientRect();
        const overflow = right - row.getBoundingClientRect().right;
        return overflow > 0.5 ? -overflow : left - parts.at(-1)!.getBoundingClientRect().right;
      });
      rank.textContent = now;
      return room;
    }, RANKS);

const gapBeforeCheck = (page: Page) =>
  scene(page)
    .locator('.answer')
    .evaluate((el) => {
      const [words, check] = [...el.children].map((child) => child.getBoundingClientRect());
      return check!.left - words!.right;
    });

async function cardContrast(page: Page) {
  const TEXTS = '.window :is(.provider, .header i, .header b, .chip, .name, .tokens, .percent, .resets)';
  const shoot = async (content: string) => {
    const style = await page.addStyleTag({ content });
    const picture = (await scene(page).screenshot()).toString('base64');
    await style.evaluate((el) => el.parentNode!.removeChild(el));
    return picture;
  };
  const pictures = [
    await shoot(`${TEXTS} { background: currentColor !important }`),
    await shoot('.use-ai *, .use-ai ::before { color: transparent !important }'),
  ];
  return scene(page).evaluate(
    async (root, { sources, selector }) => {
      const origin = root.getBoundingClientRect();
      const [ink, paper] = await Promise.all(
        sources.map(async (source) => {
          const image = new Image();
          image.src = `data:image/png;base64,${source}`;
          await image.decode();
          const context = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
          context.drawImage(image, 0, 0);
          return context.getImageData(0, 0, image.width, image.height);
        }),
      );
      const luminance = ({ data, width }: ImageData, x: number, y: number) => {
        const start = (y * width + x) * 4;
        const [r, g, b] = [...data.subarray(start, start + 3)].map((value) => {
          const c = value / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
      };
      const alert = root.querySelector('.alert')!.getBoundingClientRect();
      const isUnderAlert = (x: number, y: number) =>
        x >= alert.left - 1 && x <= alert.right + 1 && y >= alert.top - 1 && y <= alert.bottom + 1;

      return [...root.querySelectorAll(selector)].map((element) => {
        const words = document.createRange();
        words.selectNodeContents(element);
        const { left, top, right, bottom } = (words.toString() ? words : element).getBoundingClientRect();
        let lowest = Infinity;
        for (let y = Math.ceil(top) + 1; y < bottom - 2; y++) {
          for (let x = Math.ceil(left) + 1; x < right - 2; x++) {
            if (isUnderAlert(x, y)) continue;
            const at = [Math.round(x - origin.left), Math.round(y - origin.top)] as const;
            const [dark, light] = [luminance(ink!, ...at), luminance(paper!, ...at)].sort((a, b) => a - b);
            lowest = Math.min(lowest, (light! + 0.05) / (dark! + 0.05));
          }
        }
        return { text: `${element.className} ${element.textContent}`.trim(), lowest };
      });
    },
    { sources: pictures, selector: TEXTS },
  );
}

const clearDifferences = (page: Page, pictures: Buffer[]) =>
  page.evaluate(
    async (sources) => {
      const CLEAR = 32;
      const [a, b] = await Promise.all(
        sources.map(async (source) => {
          const image = new Image();
          image.src = `data:image/png;base64,${source}`;
          await image.decode();
          const context = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
          context.drawImage(image, 0, 0);
          return context.getImageData(0, 0, image.width, image.height).data;
        }),
      );
      return a!.reduce((count, value, i) => count + Number(Math.abs(value - b![i]!) > CLEAR), 0);
    },
    pictures.map((picture) => picture.toString('base64')),
  );

const lookOf = (page: Page) =>
  scene(page).evaluate((root) => {
    const PROPERTIES = [
      'opacity', 'visibility', 'transform', 'clip-path', 'color', 'background-color', 'border-top-color',
      '--rollout-share', '--rollout-x', '--forecast-count', '--landrace-score', '--landrace-menu', '--landrace-read', '--use-ai-percent', '--corc-percent',
      '--health-score', '--brand-sum',
    ];
    const IDENTITY = 'matrix(1, 0, 0, 1, 0, 0)';
    const isSeen = (element: Element) =>
      element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    return [...root.querySelectorAll('*')].filter(isSeen).flatMap((element) =>
      [undefined, '::before', '::after'].map((pseudo) => {
        const style = getComputedStyle(element, pseudo);
        const values = PROPERTIES.map((name) => style.getPropertyValue(name).replace(IDENTITY, 'none').replace(/\d+\.\d+/g, (value) => Number(value).toFixed(2)));
        return `${element.className}${pseudo ?? ''}: ${values.join(' | ')}`;
      }),
    );
  });

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  for (const { slug, shows, over } of SCENES) {
    test(`${slug} rests on its finished frame`, async ({ page }) => {
      await show(page, slug);
      const moving = await scene(page).evaluate((el) => el.getAnimations({ subtree: true }).length);
      expect(moving).toBe(0);
      for (const part of shows) {
        await expect(scene(page).locator(`${part}:visible`).first(), part).toHaveCSS('opacity', '1');
      }
      for (const part of over) {
        const isOver = await scene(page)
          .locator(part)
          .evaluate((el) => getComputedStyle(el).opacity === '0' || getComputedStyle(el).visibility === 'hidden');
        expect(isOver, part).toBe(true);
      }
    });
  }

  for (const { slug, shows } of SCENES) {
    test(`${slug} fills the box, edge to edge, at every width`, async ({ page }) => {
      test.skip(test.info().project.name !== 'desktop', 'sets its own widths');
      await show(page, slug);
      await page.waitForLoadState('networkidle');
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 216 });
        const { box, art, outside, spill } = await scene(page).evaluate((el, parts) => {
          const rect = (target: Element) => {
            const { left, top, width: w, height } = target.getBoundingClientRect();
            return { left, top, width: w, height };
          };
          const { left, top, right, bottom } = el.getBoundingClientRect();
          const visible = parts.flatMap((part) =>
            [...el.querySelectorAll(part)].filter((found) => found.getClientRects().length > 0),
          );
          return {
            box: rect(el),
            art: rect(el.firstElementChild!),
            outside: visible
              .filter((found) => {
                const r = found.getBoundingClientRect();
                return r.left < left || r.top < top || r.right > right || r.bottom > bottom;
              })
              .map((found) => found.className),
            spill: document.documentElement.scrollWidth,
          };
        }, shows);
        const at = `${slug} at ${width}px`;
        expect.soft(box, at).toEqual({ left: 0, top: 0, width, height: 216 });
        expect.soft(art, at).toEqual(box);
        expect.soft(outside, at).toEqual([]);
        expect.soft(spill, at).toBeLessThanOrEqual(width);
        if (slug === 'landrace-ops') {
          expect.soft(Math.min(...(await roomForRanks(page))), at).toBeGreaterThanOrEqual(MIN_RANK_GAP_PX);
        }
        if (slug === 'chido-guey') expect.soft(await gapBeforeCheck(page), at).toBeGreaterThanOrEqual(MIN_CHECK_GAP_PX);
        if (slug === 'corc') expect.soft(await linesBehindFrog(page), at).toEqual([]);
      }
    });
  }

  test('every text on the Use AI card is readable under the alert’s shadow', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'sets its own widths');
    await show(page, 'use-ai');
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 216 });
      const texts = await cardContrast(page);
      expect(texts.length).toBeGreaterThan(0);
      for (const { text, lowest } of texts) {
        expect.soft(lowest, `${text} at ${width}px`).toBeGreaterThanOrEqual(AA_CONTRAST);
      }
    }
  });
});

for (const { slug } of SCENES) {
  test(`${slug} plays once, is over in time, and ends on the frame that reduced motion shows`, async ({ page }) => {
    await show(page, slug);
    await play(page);
    const loops = await scene(page).evaluate((el) =>
      el.getAnimations({ subtree: true }).map((animation) => {
        const { iterations, endTime } = animation.effect!.getComputedTiming();
        animation.pause();
        animation.currentTime = Number(endTime) - 1;
        return iterations;
      }),
    );
    expect(loops.length).toBeGreaterThan(0);
    expect(new Set(loops)).toEqual(new Set([1]));
    const last = await lookOf(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(last).toEqual(await lookOf(page));
  });
}

for (const { slug } of SCENES) {
  test(`${slug} looks finished whenever it stops: before it plays, when it's paused, and once it's over`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await show(page, slug);
    const finished = await lookOf(page);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    expect(await lookOf(page), 'still').toEqual(finished);
    await play(page);
    await scene(page).evaluate((root) => root.getAnimations({ subtree: true }).forEach((animation) => animation.finish()));
    expect(await lookOf(page), 'over').toEqual(finished);
  });
}

for (const { slug } of SCENES) {
  test(`${slug} is as sharp at rest in the middle of its animation as it is without one`, async ({ page }) => {
    const REST_MS = 4300;
    const SAME_TO_THE_EYE = 40;
    await show(page, slug);
    await page.waitForLoadState('networkidle');
    const difference = async () => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const still = await scene(page).screenshot();
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await play(page);
      await scene(page).evaluate((root, time) => {
        for (const animation of root.getAnimations({ subtree: true })) animation.currentTime = time;
      }, REST_MS);
      return clearDifferences(page, [still, await scene(page).screenshot()]);
    };
    await expect.poll(difference).toBeLessThanOrEqual(SAME_TO_THE_EYE);
  });
}

test('the Use AI card shows a token count only beside the percent it belongs to', async ({ page }) => {
  await show(page, 'use-ai');
  await play(page);
  const { wrong, seen } = await scene(page).evaluate((root) => {
    const LOOP_MS = 8000;
    const STEP_MS = 20;
    const numberOf = (selector: string, property: string) =>
      Number(getComputedStyle(root.querySelector(selector)!).getPropertyValue(property));
    const filled = (selector: string) => {
      const bar = root.querySelector(selector)!;
      const { right } = bar.querySelector('i')!.getBoundingClientRect();
      const { left, width } = bar.getBoundingClientRect();
      return ((right - left) / width) * 100;
    };
    const COUNTS = [
      { count: '.old', row: 'session', percent: numberOf('.card', '--from') },
      { count: '.new', row: 'session', percent: numberOf('.card', '--to') },
      { count: '.week', row: 'weekly', percent: numberOf('.card', '--week') },
    ];
    const animations = root.getAnimations({ subtree: true });
    const seenCounts = new Set<string>();
    const contradictions: string[] = [];
    for (let time = 0; time < LOOP_MS; time += STEP_MS) {
      for (const animation of animations) {
        animation.pause();
        animation.currentTime = time;
      }
      for (const { count, row, percent } of COUNTS) {
        if (numberOf(count, 'opacity') === 0) continue;
        seenCounts.add(count);
        const shown = numberOf(`.percent.${row}`, '--use-ai-percent');
        const bar = filled(`.bar.${row}`);
        if (shown !== percent || Math.abs(bar - percent) > 1) {
          contradictions.push(`${time} ms: ${count} beside ${shown}%, bar at ${bar.toFixed(1)}%`);
        }
      }
    }
    return { wrong: contradictions, seen: [...seenCounts] };
  });
  expect(wrong).toEqual([]);
  expect(seen.toSorted()).toEqual(['.new', '.old', '.week']);
});

test('a preview with invented results says so, and the one with real figures does not', async ({ page }) => {
  for (const slug of ['landrace-ops', 'go-live-forecast', 'use-ai'] as const) {
    await show(page, slug);
    await expect(scene(page).getByText('Invented data', { exact: true }), slug).toBeVisible();
  }
  await show(page, 'catalog-rollout');
  await expect(scene(page)).not.toContainText(/invented/i);
});

test('the rollout scene draws the points that nobody measured as open dots, like the demo', async ({ page }) => {
  await show(page, 'catalog-rollout');
  const open = await page.locator('.spot').evaluateAll((spots) =>
    spots.flatMap((spot, i) => (getComputedStyle(spot).backgroundColor === 'rgb(248, 244, 236)' ? [i] : [])));
  expect(open).toEqual(POINTS.flatMap(({ basis }, i) => (basis === 'measured' ? [] : [i])));
});

test('the forecast scene gives each line the dashes it has in the demo', async ({ page }) => {
  await show(page, 'go-live-forecast');
  const dashes = await page.locator('.card:first-child path[stroke]').evaluateAll((lines) =>
    lines.map((line) => [line.getAttribute('stroke'), line.getAttribute('stroke-dasharray') ?? '']));
  const inDemo = (['goal', 'forecast', 'actual'] as const).map((key) => FORECAST_LOOK.lines.find((line) => line.key === key)!);
  expect(dashes).toEqual(inDemo.map(({ color, dash }) => [color, dash]));
});

test('the rollout scene dates both figures at every width, and the dates touch nothing', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'sets its own widths');
  await show(page, 'catalog-rollout');
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 216 });
    const { dates, gap } = await scene(page).evaluate((root) => {
      const box = (selector: string) => root.querySelector(selector)!.getBoundingClientRect();
      return {
        dates: [...root.querySelectorAll<HTMLElement>('.share')].map((share) => share.innerText.replace(/\d+%/, '').trim()),
        gap: box('.end').left - box('.what').right,
      };
    });
    expect.soft(dates, `${width}px`).toEqual(width < 360 ? ['Apr ’25', 'Mar ’26'] : ['April 2025', 'March 2026']);
    expect.soft(gap, `${width}px`).toBeGreaterThanOrEqual(4);
  }
});

test('no dot of the rollout line touches the first share at any width', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'sets its own widths');
  await show(page, 'catalog-rollout');
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 216 });
    const gap = await scene(page).evaluate((root) => {
      const start = root.querySelector('.start')!;
      const { fontSize, fontFamily } = getComputedStyle(start);
      const share = document.createElement('b');
      const baseline = document.createElement('u');
      share.style.fontWeight = '400';
      baseline.style.display = 'inline-block';
      share.append(start.lastChild!, baseline);
      start.append(share);
      const { left, right } = share.getBoundingClientRect();
      const bottom = baseline.getBoundingClientRect().bottom;
      const ctx = document.createElement('canvas').getContext('2d')!;
      ctx.font = `${fontSize} ${fontFamily}`;
      const top = bottom - ctx.measureText(share.textContent!).actualBoundingBoxAscent;
      const gaps = [...root.querySelectorAll('.spot')].map((spot) => {
        const box = spot.getBoundingClientRect();
        const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
        return Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom)) - box.width / 2;
      });
      share.replaceWith(share.firstChild!);
      return Math.min(...gaps);
    });
    expect.soft(gap, `${width}px`).toBeGreaterThanOrEqual(4);
  }
});

test('the rollout scene shows no date of a phase or of the outage', async ({ page }) => {
  await show(page, 'catalog-rollout');
  const words = await scene(page).evaluate((element) =>
    [...element.querySelectorAll('p, span')].flatMap(({ childNodes }) => [...childNodes].map((node) => node.nodeValue ?? '')).join(' '),
  );
  expect(words.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\w*( \d+)?/g)).toEqual(['April 2025', 'Apr', 'March 2026', 'Mar']);
});

for (const { slug } of SCENES) {
  test(`${slug} is decoration: no script, nothing to focus, and out of search`, async ({ page }) => {
    await show(page, slug);
    await expect(page.locator('script, a, button, input, [tabindex], [contenteditable]')).toHaveCount(0);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
  });
}

test('every scene in the registry is tested here', () => {
  expect(SCENES.map(({ slug }) => slug).toSorted()).toEqual(Object.keys(PREVIEWS).toSorted());
});

test.describe('the weight', () => {
  test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'reads the build, so once is enough'));

  test('the home page stays within its limit, and only its first scene ships with it', async () => {
    const { bytes, files } = await measurePage('dist', 'index.html');
    test.info().annotations.push({ type: 'weight', description: `${bytes} bytes` });
    expect(bytes).toBeLessThanOrEqual(HOME_LIMIT_BYTES);
    expect(files.filter((file) => FROG.test(file))).toEqual([]);
    expect(files.filter((file) => file.endsWith('.woff2'))).toHaveLength(2);
  });

  for (const { slug } of SCENES) {
    test(`${slug} stays within the limit for a scene, and brings no other scene's styles`, async () => {
      const bytes = await measureScene('dist', `demos/previews/${slug}/index.html`);
      test.info().annotations.push({ type: 'weight', description: `${bytes} bytes` });
      expect(bytes).toBeLessThanOrEqual(SCENE_LIMIT_BYTES);
      const { files } = await measurePage('dist', `demos/previews/${slug}/index.html`);
      expect(files.filter((file) => file.endsWith('.css')).length).toBeLessThanOrEqual(1);
    });
  }
});
