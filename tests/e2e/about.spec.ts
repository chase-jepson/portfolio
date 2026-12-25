import { expect, test, type Page } from '@playwright/test';
import { CARDS } from '../../src/components/about/cards';
import { HOURS, clockLabel } from '../../src/components/about/day';
import { CHAPTERS, placesOf } from '../../src/components/about/map/places';
import { career, period } from '../../src/data/career';
import { WORK } from './helpers/pages';
import { delayScripts, layoutShift } from './layout-shift';
import { scrollThrough, textContrastProblems } from './helpers/about-page';

const BUILD_QUOTE =
  'When the outcome needs to be reliable and repeatable, I use logic, math and code to verify it.';
const APPROVED_CARDS = [
  ['Every team handles onboarding differently. What should we automate first?', 'Standardize → Optimize → Automate'],
  ['A store manager has one question. The dashboard has twelve charts.', 'Simplicity is the ultimate sophistication'],
  ['The feature works end to end and passed every test. Do we delay launch for another round of polish?', 'Don’t let perfection get in the way of progress'],
  ['You wrote the rollout plan. Who’s going to run all those migrations?', 'Sometimes there’s wood to chop and water to carry'],
];

const WIDTHS = [320, 360, 390, 430, 768, 960, 1024, 1440];
const TALL = 6000;

test.beforeEach(async ({ page }) => {
  await page.goto('/about/');
});

test('the first screen names the career, and the link goes there', async ({ page }) => {
  const toCareer = page.getByRole('link', { name: 'See my career' });
  await expect(toCareer).toBeInViewport();
  await expect(page.getByRole('navigation', { name: 'The day' }).getByRole('link', { name: /Career/ })).toBeInViewport();
  await toCareer.click();
  await expect(page.getByRole('heading', { level: 2, name: 'Stockroom to AI' })).toBeInViewport();
  expect(page.url()).toMatch(/#career$/);
});

test('old links to /about/#career still land on the career, clear of the bar of hours', async ({ page }) => {
  await page.goto('/about/#career');
  const heading = page.getByRole('heading', { level: 2, name: 'Stockroom to AI' });
  await expect(heading).toBeInViewport();
  const nav = (await page.getByRole('navigation', { name: 'The day' }).boundingBox())!;
  const top = (await page.locator('#career').boundingBox())!.y;
  if (nav.width > 300) expect(top).toBeGreaterThanOrEqual(nav.y + nav.height - 1);
});

test('each day link has the visible time and label as its accessible name', async ({ page }) => {
  const nav = page.getByRole('navigation', { name: 'The day' });
  const { width, height } = page.viewportSize()!;
  const wide = width >= 960 && height >= 620;
  for (const { id, hour, label, short } of HOURS) {
    const link = nav.locator(`a[href="#${id}"]`);
    const visibleLabel = wide ? label : short;
    await expect(link).toContainText(visibleLabel, { useInnerText: true });
    await expect.soft(link).toHaveAccessibleName(`${clockLabel(hour)} ${visibleLabel}`);
  }
});

test('the menu marks the hour of the part in the middle of the screen, and takes its light', async ({ page }) => {
  const nav = page.getByRole('navigation', { name: 'The day' });
  for (const { id, light } of HOURS) {
    await page.locator(`#${id}`).evaluate((part) => scrollTo(0, part.getBoundingClientRect().top + scrollY + 40));
    await expect(nav.locator('[aria-current="true"]')).toHaveAttribute('href', `#${id}`);
    await expect(nav).toHaveClass(new RegExp(`\\blight-${light}\\b`));
  }
});

test('every text on the page passes AA at every scroll position, header and footer included', async ({ page }) => {
  test.setTimeout(90_000);
  const problems: string[] = [];
  await scrollThrough(page, async (y) => {
    for (const problem of await textContrastProblems(page)) problems.push(`at ${y}px: ${problem}`);
  });
  expect(problems).toEqual([]);
});

test('the contrast check finds text that fails, text in a band of sky, and colors that fade', async ({ page }) => {
  await page.locator('#ideas p').first().evaluate((p) => {
    p.style.color = '#c9c0b0';
  });
  await page.locator('.band-18-20').evaluate((band) => band.append(Object.assign(document.createElement('span'), { textContent: 'in the sky' })));
  await page.locator('#career .eyebrow').evaluate((label) => {
    label.style.transition = 'color 1s';
  });
  await page.locator('#ideas p').first().scrollIntoViewIfNeeded();
  const found = await textContrastProblems(page);
  expect(found.some((line) => line.includes('What would you do'))).toBe(true);
  await page.locator('.band-18-20').scrollIntoViewIfNeeded();
  expect((await textContrastProblems(page)).some((line) => line.includes('in the sky'))).toBe(true);
  await page.locator('#career .eyebrow').scrollIntoViewIfNeeded();
  expect((await textContrastProblems(page)).some((line) => line.includes('fade'))).toBe(true);
});

test('no width scrolls sideways, with every part loaded', async ({ page }) => {
  await scrollThrough(page);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), `${width}px`).toBeLessThanOrEqual(width);
  }
});

test('no frame is wider than the phone, not even while a toy starts', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'only a phone makes the page wider to fit what sticks out');
  await page.evaluate(() => {
    const seen = Object.assign(window, { widest: 0 });
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      seen.widest = Math.max(seen.widest, innerWidth);
      channel.port2.postMessage(0);
    };
    channel.port2.postMessage(0);
  });
  await scrollThrough(page);
  expect(await page.evaluate(() => (window as unknown as { widest: number }).widest)).toBe(page.viewportSize()!.width);
});

test('nothing moves while the page loads, even with late scripts', async ({ page }) => {
  await delayScripts(page);
  await page.setViewportSize({ width: page.viewportSize()!.width, height: TALL });
  await page.goto('/about/');
  await page.waitForLoadState('networkidle');
  expect(await layoutShift(page)).toBe(0);
});

test('nothing moves as each part loads on the way down', async ({ page }) => {
  await scrollThrough(page);
  expect(await layoutShift(page)).toBe(0);
});

test('the first load stays small, and the toys load only when they come near', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'counts bytes with Chromium');
  const names: string[] = [];
  page.on('request', (request) => names.push(new URL(request.url()).pathname));
  await page.goto('/about/');
  await page.waitForLoadState('networkidle');
  const toys = ['/climb.', '/table.', '/timelapse.', '/map.'];
  expect(names.filter((name) => toys.some((toy) => name.includes(toy)))).toEqual([]);
  await scrollThrough(page);
  for (const toy of toys) expect(names.some((name) => name.includes(toy)), toy).toBe(true);
});

test('another word goes through the slang, and the clock guess jumps to a part', async ({ page }) => {
  const word = page.locator('[data-word]');
  const first = await word.textContent();
  await page.getByRole('button', { name: 'Another word' }).click();
  await expect(word).not.toHaveText(first!);
  const now = page.locator('[data-now]');
  await expect(now).toHaveText(/^It’s \d{1,2}:\d{2} (AM|PM)/);
  expect(HOURS.map(({ id }) => `#${id}`)).toContain(await now.getAttribute('href'));
});

test('the two Mexico City clocks change together, and so does the guess', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-23T23:59:50Z') });
  await page.goto('/about/');
  const now = page.locator('[data-now]');
  await expect(now).toHaveText(/^It’s 5:59 PM here\. Probably working/);
  await page.clock.runFor(30_000);
  await expect(page.locator('[data-time]').first()).toHaveText(' · 6:00 PM');
  await expect(now).toHaveText(/^It’s 6:00 PM here\. Maybe on a wall/);
  await expect(now).toHaveAttribute('href', '#climbing');
  await expect(now).toHaveAccessibleName('It’s 6:00 PM here. Maybe on a wall');
});

test('How I build: the quote as Chase approved it, one pull quote under the cards', async ({ page }) => {
  const quote = page.locator('#ideas .build-quote');
  await expect(quote).toHaveCount(1);
  await expect(quote.locator('blockquote')).toHaveText(BUILD_QUOTE);
  await expect(quote).toContainText('How I build');
  const cards = (await page.locator('[data-cards]').boundingBox())!;
  expect((await quote.boundingBox())!.y).toBeGreaterThan(cards.y + cards.height);
});

test('a good day: my favorite kind of day, and each hour in its real rhythm', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('A good day in Mexico City');
  await expect(page.locator('.page-intro')).toContainText('This is my favorite kind of day.');
  for (const [id, line] of [
    ['climbing', '18:00 · Twice a week, the climbing gym'],
    ['billiards', '20:00 · About once a week, billiards'],
    ['mycology', '22:00 · Every other month, a new grow'],
  ]) {
    await expect(page.locator(`#${id} .eyebrow`).first()).toHaveText(line!);
  }
  await expect(page.getByText(/sample hours/i)).toHaveCount(0);
  await expect(page.locator('#say-hi p').first()).toHaveText('Thanks for spending the day with me.');
});

test('a tap on the cup pours another word, and the window moves only until it settles', async ({ page }) => {
  const word = page.locator('[data-word]');
  const first = await word.textContent();
  await expect(page.locator('[data-window]')).toBeInViewport();
  const front = (await page.locator('[data-window] .front').boundingBox())!;
  await page.mouse.click(front.x + front.width * 0.82, front.y + front.height * 0.78);
  await expect(word).not.toHaveText(first!);
  const endless = () => page.evaluate(() => document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime === Infinity).length);
  expect(await endless()).toBe(0);
  await expect.poll(() => page.locator('#hello').evaluate((part) => part.getAnimations({ subtree: true }).length), { timeout: 10_000 }).toBe(0);
});

const wordsOf = (page: Page, id: string) =>
  page.locator(`#${id}`).evaluate((part) => {
    const texts: string[] = [];
    const walker = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement!;
      if (parent.closest('[data-cards], blockquote, .tab, .moment, .say-hi, [aria-hidden="true"], svg, .visually-hidden, .chapter-title, script, style')) continue;
      if (parent.checkVisibility({ visibilityProperty: true })) texts.push(node.textContent!);
    }
    return texts.join(' ').split(/\s+/).filter((word) => /\p{L}/u.test(word)).length;
  });

test('every hour of the day has at most 45 words, in each travel tab too', async ({ page }) => {
  const MAX_WORDS = 45;
  for (const { id } of HOURS) {
    await page.locator(`#${id}`).scrollIntoViewIfNeeded();
    expect.soft(await wordsOf(page, id), id).toBeLessThanOrEqual(MAX_WORDS);
    expect(await wordsOf(page, id), `${id} was counted`).toBeGreaterThan(5);
  }
  await expect(page.locator('#map [data-ready]')).toHaveCount(1);
  for (const { title } of CHAPTERS) {
    await page.getByRole('tab', { name: title }).click();
    for (const item of await page.locator('[role="tabpanel"][data-open] [data-place]').all()) {
      await item.click();
      expect.soft(await wordsOf(page, 'map'), `${title}: ${await item.textContent()}`).toBeLessThanOrEqual(MAX_WORDS);
    }
  }
});

test('no part shows an empty frame for a photo that is not there', async ({ page }) => {
  await scrollThrough(page);
  await expect(page.getByText(/to come/i)).toHaveCount(0);
  await expect(page.locator('.photo:not(:has(img))')).toHaveCount(0);
});

test('the four approved cards, word for word, two by two, and all the same size', async ({ page }) => {
  expect(CARDS.map(({ moment, motto }) => [moment, motto])).toEqual(APPROVED_CARDS);
  const cards = page.locator('[data-cards] .card');
  await expect(cards).toHaveCount(4);
  await expect(page.locator('#ideas .head p')).toHaveText('What would you do? Flip a card for my take.');
  for (const width of [320, 360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const boxes = await cards.evaluateAll((all) => all.map((card) => card.getBoundingClientRect().toJSON() as DOMRect));
    expect(new Set(boxes.map(({ height }) => Math.round(height))).size, `${width}px`).toBe(1);
    if (width >= 390) expect([boxes[0]!.y === boxes[1]!.y, boxes[2]!.y === boxes[3]!.y, boxes[0]!.x === boxes[2]!.x]).toEqual([true, true, true]);
    const spills = await page.locator('[data-cards] .face').evaluateAll((faces) => faces.filter((face) => face.scrollHeight > face.clientHeight + 1 || face.scrollWidth > face.clientWidth + 1).length);
    expect(spills, `${width}px`).toBe(0);
  }
});

test('a card flips to its motto, and flip all turns into flip back', async ({ page }) => {
  const cards = page.locator('[data-cards] .card');
  await cards.first().click();
  await expect(cards.first()).toHaveAttribute('aria-pressed', 'true');
  await expect(cards.first()).toHaveAccessibleName(`My take: ${CARDS[0]!.motto}`);
  const all = page.getByRole('button', { name: 'Flip all' });
  await all.click();
  await expect(page.getByRole('button', { name: 'Flip back' })).toBeVisible();
  for (const card of await cards.all()) await expect(card).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Flip back' }).click();
  for (const card of await cards.all()) await expect(card).toHaveAttribute('aria-pressed', 'false');
  await cards.nth(2).focus();
  await page.keyboard.press('Enter');
  await expect(cards.nth(2)).toHaveAttribute('aria-pressed', 'true');
});

test('the career: one sentence per stop, the working title, and demo links only to pages that exist', async ({ page, request }) => {
  const isWide = page.viewportSize()!.width >= 900;
  const newest = career.at(-1)!;
  const body = page.locator(`#stop-${newest.id}`);
  await expect(body).toBeVisible();
  await expect(body).toContainText(newest.line);
  if (isWide) {
    const first = page.getByRole('button', { name: career[0]!.title });
    await first.click();
    await expect(page.locator(`#stop-${career[0]!.id}`)).toContainText(career[0]!.line);
    await expect(body).toBeHidden();
    await first.press('ArrowRight');
    await expect(page.locator(`#stop-${career[1]!.id}`)).toBeVisible();
    await expect(page.getByRole('button', { name: career[1]!.title })).toBeFocused();
  } else {
    for (const stop of career) await expect(page.locator(`#stop-${stop.id}`)).toContainText(stop.line);
  }
  const pages = new Set(WORK.map(({ slug }) => slug));
  const expected = career.filter(({ demo }) => demo && pages.has(demo.slug)).map(({ demo }) => `/work/${demo!.slug}/`);
  const links = await page.locator('#career .demo').evaluateAll((all) => all.map((a) => a.getAttribute('href')));
  expect(links).toEqual(expected);
  for (const link of links) expect((await request.get(link!)).status()).toBe(200);
});

test('every job title, company and period of the career is readable at once, without a click', async ({ page }) => {
  for (const width of [320, 390, 900, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const stops = page.locator('#career .stop');
    await expect(stops).toHaveCount(career.length);
    for (const [i, stop] of career.entries()) {
      const tab = stops.nth(i).getByRole('button');
      await expect(tab.locator('.title')).toHaveText(stop.title);
      await expect(tab.locator('.period')).toHaveText(period(stop));
      await expect(tab.locator('.period')).toBeVisible();
      if (stop.company !== 'Treez') await expect(tab).toContainText(stop.company);
    }
    await expect(page.locator('#career .company')).toBeVisible();
    const cut = await page.locator('#career .tab').evaluateAll((all) => all.filter((tab) => tab.scrollWidth > tab.clientWidth).length);
    expect(cut, `${width}px`).toBe(0);
  }
});

test('on wide screens the open job stays beside the list while it scrolls', async ({ page }) => {
  test.skip(page.viewportSize()!.width < 900, 'on phones a job opens in the list');
  await page.setViewportSize({ width: 1024, height: 600 });
  await page.locator('#career .tab').last().evaluate((tab) => scrollTo({ top: tab.getBoundingClientRect().top + scrollY - 420, behavior: 'instant' }));
  const line = page.locator('#career .stop[data-open] .line');
  await expect(line).toBeInViewport({ ratio: 1 });
  const bar = (await page.getByRole('navigation', { name: 'The day' }).boundingBox())!;
  expect((await line.boundingBox())!.y).toBeGreaterThan(bar.y + bar.height);
});

test('the career names Treez once, above five jobs, and shows the work beside a role', async ({ page }) => {
  await expect(page.locator('#career .company')).toHaveText([/^Treez/]);
  await expect(page.locator('#career .group .tab .title')).toHaveText(career.filter(({ company }) => company === 'Treez').map(({ title }) => title));
  expect(await page.locator('#career .demo').evaluateAll((all) => all.filter((a) => !a.querySelector('.scene')).length)).toBe(0);
  await page.getByRole('button', { name: 'Senior Business Operations Analyst' }).click();
  await expect(page.getByRole('link', { name: 'Meet Weedy' })).toBeVisible();
  await expect(page.locator('#career .leaf')).toBeVisible();
});

test('the page keeps its height from one career stop to the next', async ({ page }) => {
  for (const width of [900, 960, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const heights = [];
    for (const tab of await page.locator('#career .tab').all()) {
      await tab.click();
      heights.push(await page.locator('#career').evaluate((part) => Math.round(part.getBoundingClientRect().height)));
      const spill = await page.locator('#career [data-open] .stop-body').evaluate((body) => body.scrollHeight - body.clientHeight);
      expect(spill).toBeLessThanOrEqual(0);
    }
    expect(new Set(heights).size, `${width}px: ${heights}`).toBe(1);
  }
});

test('the career line works with keys alone', async ({ page }) => {
  test.skip(page.viewportSize()!.width < 900, 'the line of stops is for wide screens');
  await page.getByRole('button', { name: career.at(-1)!.title }).focus();
  await page.keyboard.press('Home');
  await expect(page.getByRole('button', { name: career[0]!.title })).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('End');
  await expect(page.getByRole('button', { name: career.at(-1)!.title })).toHaveAttribute('aria-expanded', 'true');
});

test('on phones, one stop is open, and opening another moves nothing above it', async ({ page }) => {
  test.skip(page.viewportSize()!.width >= 900, 'phones');
  const open = page.locator('#career .stop[data-open]');
  await expect(open).toHaveCount(1);
  const tab = page.getByRole('button', { name: 'Senior Business Operations Analyst' });
  const top = () => tab.evaluate((button) => Math.round(button.getBoundingClientRect().top + scrollY));
  const before = await top();
  await tab.click();
  await expect(page.locator('#stop-treez-senior-business-operations-analyst')).toBeVisible();
  await expect(open).toHaveCount(2);
  expect(await top()).toBe(before);
  await tab.click();
  await expect(open).toHaveCount(1);
});

test('without JavaScript, every part says what it holds', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto('/about/');
  for (const { motto } of CARDS) await expect(page.getByText(motto)).toBeVisible();
  for (const stop of career) await expect(page.locator(`#stop-${stop.id}`)).toContainText(stop.line);
  await page.setViewportSize({ width: 390, height: 844 });
  const marks = await page.locator('#career .tab').evaluateAll((all) => all.flatMap((tab) => ['::before', '::after'].map((mark) => getComputedStyle(tab, mark).content)));
  expect(new Set(marks)).toEqual(new Set(['none']));
  for (const text of [
    'August 2021, when I moved back to Portland.',
    'It mixes puzzle solving with physical activity.',
    'Trial and error: finding the style I was good at, building that skill, and getting stronger.',
    'V4, and counting.',
  ]) {
    await expect(page.getByText(text)).toBeVisible();
  }
  await expect(page.getByText('A pool table, with a white ball')).toBeVisible();
  await expect(page.getByText('I play with friends at a local pool hall.')).toBeVisible();
  await expect(page.getByText(/still to write|My own line about billiards/)).toHaveCount(0);
  for (const chapter of CHAPTERS) {
    const panel = page.locator(`#chapter-${chapter.id}`);
    await expect(panel.getByRole('heading', { level: 3, name: chapter.title })).toBeVisible();
    for (const { name, years, memories } of placesOf(chapter)) {
      const slide = panel.locator('[data-slide]').filter({ has: page.getByRole('heading', { level: 4, name, exact: true }) });
      await expect(slide.first()).toBeVisible();
      if (years) await expect(slide.first()).toContainText(years);
      for (const { line } of memories) if (line) await expect(slide.first().getByText(line)).toBeVisible();
    }
  }
  await expect(page.locator('.build-quote')).toContainText(BUILD_QUOTE);
  for (const name of ['Another word', 'Flip all', 'Climb to the first hold', 'Set it up again', 'Next place']) {
    await expect(page.getByRole('button', { name })).toHaveCount(0);
  }
  await context.close();
});

test('failed map and climb downloads fall back independently', async ({ page }) => {
  await page.route(/\/(map|climb)\.[\w-]+\.js$/, (route) => route.abort());
  await page.goto('/about/');
  for (const part of ['climbing', 'map']) {
    await page.locator('#' + part).scrollIntoViewIfNeeded();
    await expect(page.locator('#' + part)).toHaveAttribute('data-plain', '');
    await expect(page.locator('#' + part + ' .needs-js').first()).toBeHidden();
  }
  await expect(page.locator('#chapter-italy h4').last()).toBeVisible();
  await expect(page.locator('.route li').last()).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-js', '');
});

test('toys that missed their download offline come back with the connection', async ({ page, context }) => {
  await page.goto('/about/');
  await page.waitForLoadState('networkidle');
  await context.setOffline(true);
  const parts = ['climbing', 'billiards', 'mycology', 'map'];
  for (const part of parts) {
    await page.locator('#' + part).scrollIntoViewIfNeeded();
    await expect(page.locator('#' + part), part).toHaveAttribute('data-plain', '');
  }
  await context.setOffline(false);
  for (const part of parts) {
    await page.locator('#' + part).scrollIntoViewIfNeeded();
    await expect(page.locator(`#${part} [data-ready]`), part).toHaveCount(1);
    await expect(page.locator('#' + part), part).not.toHaveAttribute('data-plain');
  }
});

test('if the page code never runs, the plain versions come back', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();
  await page.route('**/_astro/*.js', (route) => route.abort());
  await page.goto('/about/');
  await page.waitForLoadState('load');
  await expect(page.locator('html')).not.toHaveAttribute('data-js');
  await expect(page.locator('#chapter-italy h4').last()).toBeVisible();
  await expect(page.getByText(CARDS[0]!.motto)).toBeVisible();
  await context.close();
});

test('with less motion, nothing animates and nothing is lost, in the cards and in every toy', async ({ page }) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    const ask = window.requestAnimationFrame.bind(window);
    Object.assign(window, { frames: 0 });
    window.requestAnimationFrame = (callback) => {
      Object.assign(window, { frames: (window as unknown as { frames: number }).frames + 1 });
      return ask(callback);
    };
  });
  await page.goto('/about/');
  await page.getByRole('button', { name: 'Flip all' }).click();
  for (const card of await page.locator('[data-cards] .card').all()) await expect(card).toHaveAttribute('aria-pressed', 'true');

  const frames = () => page.evaluate(() => (window as unknown as { frames: number }).frames);
  const press = (selector: string) => page.locator(selector).evaluate((button: HTMLElement) => button.click());
  const TOYS: [string, () => Promise<void>, () => Promise<void>][] = [
    ['climbing', () => press('[data-climb]'), () => expect(page.locator('#climbing [data-step][data-current]')).toContainText('When I started')],
    ['billiards', async () => { await page.locator('canvas.table').focus(); await page.keyboard.press('Enter'); }, () => expect(page.locator('[data-shot]')).not.toHaveText(/Your shot|Rolling/)],
    ['mycology', async () => {}, () => expect(page.locator('[data-timelapse][data-over]')).toHaveCount(1)],
    ['map', () => press('#chapter-lived [data-place="1"]'), () => expect(page.locator('#chapter-lived [data-current] h4')).toHaveText('Corvallis')],
  ];
  for (const [id, act, done] of TOYS) {
    await page.locator(`#${id}`).evaluate((part) => scrollTo({ top: part.getBoundingClientRect().top + scrollY, behavior: 'instant' }));
    await expect(page.locator(`#${id} [data-ready]`)).toHaveCount(1);
    await page.evaluate(() => Object.assign(window, { frames: 0 }));
    await act();
    await done();
    await page.waitForTimeout(400);
    expect(await frames(), id).toBe(0);
  }
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe('auto');
});

test('the page holds each career heading once, and each one is a button', async ({ request, page }) => {
  const html = await (await request.get('/about/')).text();
  const headings = [...html.matchAll(/<h3 class="stop-head"[^>]*>(.*?)<\/h3>/gs)].map(([, inner]) => inner!);
  expect(headings).toHaveLength(career.length);
  for (const inner of headings) expect(inner.match(/class="title"/g)).toHaveLength(1);
  await page.goto('/about/');
  await expect(page.locator('#career .stop-head > button[aria-controls]')).toHaveCount(career.length);
});
