import { expect, test, type Page } from '@playwright/test';
import { R, TABLE, plannedAngle, bestPocket, rack } from '../../src/components/about/billiards/physics';
import { RACKS } from '../../src/components/about/billiards/racks';
import { CHAPTERS, idOf, placesOf } from '../../src/components/about/map/places';

const MIN_TAP_PX = 44;
const RAIL = 44;
const PULL_55 = 22 + 0.55 * (300 - 22);

async function open(page: Page, id: string) {
  await page.goto('/about/');
  await page.locator(`#${id}`).evaluate((part) => scrollTo({ top: part.getBoundingClientRect().top + scrollY, behavior: 'instant' }));
  await expect(page.locator(`#${id} [data-ready]`)).toHaveCount(1);
}

test.describe('climbing', () => {
  test('the button climbs one hold at a time, to the top and back down', async ({ page }) => {
    await open(page, 'climbing');
    const button = page.locator('[data-climb]');
    const current = page.locator('#climbing [data-step][data-current]');
    await expect(current).toContainText('Tap the big green hold');
    await button.click();
    await expect(current).toContainText('When I started');
    await expect(current).toContainText('August 2021, when I moved back to Portland.');
    for (const title of ['Why I like it', 'Where I got stuck', 'Where I am now']) {
      await button.click();
      await expect(current).toContainText(title);
    }
    await expect(button).toHaveText('Climb down and start again');
    await button.click();
    await expect(current).toContainText('Tap the big green hold');
  });

  test('tapping a higher hold climbs through the ones below it', async ({ page }) => {
    await open(page, 'climbing');
    await page.locator('[data-hold="1"] .hit').click({ force: true });
    await expect(page.locator('#climbing [data-step][data-current]')).toContainText('Why I like it');
  });
});

async function tablePoint(page: Page, x: number, y: number) {
  const box = (await page.locator('canvas.table').boundingBox())!;
  const isTall = box.height > box.width;
  const scale = isTall ? box.width / (TABLE.height + 2 * RAIL) : box.width / (TABLE.width + 2 * RAIL);
  return isTall
    ? { x: box.x + (RAIL + TABLE.height - y) * scale, y: box.y + (RAIL + x) * scale }
    : { x: box.x + (RAIL + x) * scale, y: box.y + (RAIL + y) * scale };
}

async function pullPoint(page: Page, angle: number) {
  const { white } = RACKS[0]!;
  const back = R + PULL_55;
  return tablePoint(page, white.x - Math.cos(angle) * back, white.y - Math.sin(angle) * back);
}

test('the next hold pulses only a few times, once the wall is in view, and then keeps a still mark', async ({ page }) => {
  await open(page, 'climbing');
  const next = page.locator('.hold[data-next] .body');
  await page.locator('[data-wall]').scrollIntoViewIfNeeded();
  const total = () => next.evaluate((body) => body.getAnimations().map((each) => Number(each.effect!.getComputedTiming().endTime)));
  await expect.poll(async () => (await total()).length).toBe(1);
  expect((await total())[0]).toBeLessThanOrEqual(5000);
  await expect.poll(async () => (await total()).length, { timeout: 8_000 }).toBe(0);
  expect(await next.evaluate((body) => getComputedStyle(body).strokeWidth)).toBe('3px');
});

test.describe('billiards', () => {
  const table = rack(RACKS[0]!.white, RACKS[0]!.red);
  const planned = plannedAngle(table, bestPocket(table));
  const say = (page: Page) => page.locator('[data-shot]');

  test('a shot pulled back along the planned line goes in', async ({ page }) => {
    await open(page, 'billiards');
    await expect(say(page)).toHaveText('Your shot.');
    const ball = await tablePoint(page, RACKS[0]!.white.x, RACKS[0]!.white.y);
    const release = await pullPoint(page, planned);
    await page.mouse.move(ball.x, ball.y);
    await page.mouse.down();
    await page.mouse.move(release.x, release.y, { steps: 8 });
    await page.mouse.up();
    await expect(say(page)).toHaveText(/^Clean, on the first try/, { timeout: 15_000 });
    await expect(page.getByRole('button', { name: 'Next shot' })).toBeVisible();
  });

  test('a shot a few degrees off misses, and the table says so', async ({ page }) => {
    await open(page, 'billiards');
    const ball = await tablePoint(page, RACKS[0]!.white.x, RACKS[0]!.white.y);
    const release = await pullPoint(page, planned + (5 * Math.PI) / 180);
    await page.mouse.move(ball.x, ball.y);
    await page.mouse.down();
    await page.mouse.move(release.x, release.y, { steps: 8 });
    await page.mouse.up();
    await expect(say(page)).toHaveText(/Go again|forgives|Scratch|Classic/, { timeout: 15_000 });
    await expect(say(page)).not.toHaveText(/^Clean/);
  });

  test('letting go on the ball cancels the shot', async ({ page }) => {
    await open(page, 'billiards');
    const ball = await tablePoint(page, RACKS[0]!.white.x, RACKS[0]!.white.y);
    await page.mouse.move(ball.x, ball.y);
    await page.mouse.down();
    await page.mouse.move(ball.x + 3, ball.y + 2, { steps: 3 });
    await page.mouse.up();
    await page.waitForTimeout(400);
    await expect(say(page)).toHaveText('Your shot.');
  });

  test('keys aim and shoot, and the slider says where the red ball would go', async ({ page }) => {
    await open(page, 'billiards');
    const canvas = page.getByRole('slider', { name: 'Aim the white ball' });
    await canvas.focus();
    await page.keyboard.press('ArrowRight');
    await expect(canvas).toHaveAttribute('aria-valuetext', /^Aim \d+ degrees, power 55%\. The /);
    await page.keyboard.press('ArrowUp');
    await expect(canvas).toHaveAttribute('aria-valuetext', /power 60%/);
    await page.keyboard.press('Enter');
    await expect(say(page)).not.toHaveText('Your shot.', { timeout: 15_000 });
    await expect(say(page)).not.toHaveText('Rolling…', { timeout: 15_000 });
  });

  test('the slider never says more degrees than its maximum', async ({ page }) => {
    await open(page, 'billiards');
    const canvas = page.getByRole('slider', { name: 'Aim the white ball' });
    await canvas.focus();
    const most = Number(await canvas.getAttribute('aria-valuemax'));
    for (let i = 0; i < 26; i++) {
      await page.keyboard.press('ArrowRight');
      expect(Number(await canvas.getAttribute('aria-valuenow'))).toBeLessThanOrEqual(most);
    }
    await expect(canvas).toHaveAttribute('aria-valuenow', '0');
    await expect(canvas).toHaveAttribute('aria-valuetext', /^Aim 0 degrees/);
  });

  test('after two misses, "show me" plays the shot that goes in', async ({ page }) => {
    await open(page, 'billiards');
    const canvas = page.getByRole('slider', { name: 'Aim the white ball' });
    for (let miss = 0; miss < 2; miss++) {
      await canvas.focus();
      for (let i = 0; i < 100; i++) await page.keyboard.press('ArrowLeft');
      for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await expect(say(page)).not.toHaveText(/Rolling|Your shot/, { timeout: 15_000 });
    }
    await page.getByRole('button', { name: 'Show me the shot' }).focus();
    await page.keyboard.press('Enter');
    await expect(canvas).toBeFocused();
    await expect(say(page)).toHaveText(/That’s the line/, { timeout: 15_000 });
    await page.getByRole('button', { name: 'Next shot' }).focus();
    await page.keyboard.press('Enter');
    await expect(canvas).toBeFocused();
  });

  test('a reset during "show me" leaves the table waiting for the visitor', async ({ page }) => {
    await open(page, 'billiards');
    const canvas = page.getByRole('slider', { name: 'Aim the white ball' });
    for (let miss = 0; miss < 2; miss++) {
      await canvas.focus();
      for (let i = 0; i < 100; i++) await page.keyboard.press('ArrowLeft');
      for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await expect(say(page)).not.toHaveText(/Rolling|Your shot/, { timeout: 15_000 });
    }
    await page.locator('#billiards').evaluate((part) => {
      part.querySelector<HTMLElement>('[data-show]')!.click();
      part.querySelector<HTMLElement>('[data-again]')!.click();
    });
    await page.waitForTimeout(1200);
    await expect(say(page)).toHaveText('Your shot.');
  });

  test('on a touch screen, the ring around the white ball aims without moving the page', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'touch');
    await open(page, 'billiards');
    await page.waitForTimeout(500);
    const ball = await tablePoint(page, RACKS[0]!.white.x, RACKS[0]!.white.y);
    const release = await pullPoint(page, planned);
    const before = await page.evaluate(() => scrollY);
    const touch = await page.context().newCDPSession(page);
    const at = (x: number, y: number) => [{ x, y, id: 1 }];
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(ball.x, ball.y) });
    for (let i = 1; i <= 8; i++) {
      const t = i / 8;
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(ball.x + (release.x - ball.x) * t, ball.y + (release.y - ball.y) * t) });
    }
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(say(page)).toHaveText(/^Clean/, { timeout: 15_000 });
    expect(await page.evaluate(() => scrollY)).toBe(before);
  });

  test('on a touch screen, the cloth scrolls with the page and only the ring around the white ball aims', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'touch');
    await open(page, 'billiards');
    expect(await page.locator('canvas.table').evaluate((canvas) => getComputedStyle(canvas).touchAction)).toBe('pan-y');
    const ring = page.locator('[data-grab]');
    await expect(ring).toBeVisible();
    expect(await ring.evaluate((element) => getComputedStyle(element).touchAction)).toBe('none');
    const ball = await tablePoint(page, RACKS[0]!.white.x, RACKS[0]!.white.y);
    const box = (await ring.boundingBox())!;
    expect(Math.abs(box.x + box.width / 2 - ball.x)).toBeLessThan(2);
    expect(Math.abs(box.y + box.height / 2 - ball.y)).toBeLessThan(2);
    expect(box.width).toBeGreaterThanOrEqual(MIN_TAP_PX);
  });
});

const painted = (page: Page) =>
  page.locator('[data-timelapse]').evaluate((canvas: HTMLCanvasElement) => {
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, Math.round(canvas.height * 0.39));
    let count = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i]! > 0) count++;
    return count / (data.length / 4);
  });

test.describe('mycology', () => {
  test('the time-lapse waits until it is in view, plays once, and rests on its last frame', async ({ page }) => {
    await page.goto('/about/');
    const canvas = page.locator('[data-timelapse]');
    await canvas.evaluate((element) => scrollTo({ top: element.getBoundingClientRect().top + scrollY - innerHeight - 100, behavior: 'instant' }));
    await expect(canvas).toHaveAttribute('data-ready', '');
    const picture = () => canvas.evaluate((element: HTMLCanvasElement) => element.toDataURL());
    const bare = await picture();
    await page.waitForTimeout(600);
    expect((await picture()) === bare, 'still bare before it is in view').toBe(true);
    await canvas.scrollIntoViewIfNeeded();
    await expect(canvas).toHaveAttribute('data-over', '', { timeout: 20_000 });
    const last = await picture();
    expect(await painted(page)).toBeGreaterThan(0.05);
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await canvas.scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    expect((await picture()) === last, 'rests on its last frame').toBe(true);
  });

  test('nothing to press, count, or read in a table', async ({ page }) => {
    await open(page, 'mycology');
    await expect(page.locator('#mycology').locator('button, table, [aria-live]')).toHaveCount(0);
    await expect(page.locator('#mycology')).toContainText('I like mycology because it grows fast, and you can see results quickly.');
  });

  test('with less motion, the last frame is there at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, 'mycology');
    await expect(page.locator('[data-timelapse]')).toHaveAttribute('data-over', '');
    expect(await painted(page)).toBeGreaterThan(0.05);
  });
});

test.describe('the map', () => {
  const openPanel = (page: Page) => page.locator('[role="tabpanel"][data-open]');
  const shown = (page: Page) =>
    openPanel(page).evaluate((panel) => ({
      slide: panel.querySelector('.slide[data-current] h4')?.textContent,
      list: [...panel.querySelectorAll('[data-place][aria-current="true"] span:first-child')].map(({ textContent }) => textContent),
      pin: [...panel.querySelectorAll('.pin[data-current] .name')].map(({ textContent }) => textContent),
    }));
  const openAtFirst = async (page: Page, title: string) => {
    await page.getByRole('tab', { name: title }).click();
    await openPanel(page).locator('[data-place]').first().click();
  };
  const pinName = (name: string) => (name === 'Back home' ? 'Tigard' : name);
  const allShow = async (page: Page, name: string) => expect.poll(() => shown(page), { message: name }).toEqual({ slide: name, list: [name], pin: [pinName(name)] });

  test('one press on a tab shows the whole chapter: its words, every place, and a slide', async ({ page }) => {
    await open(page, 'map');
    for (const chapter of CHAPTERS) {
      await page.getByRole('tab', { name: chapter.title }).click();
      const panel = page.getByRole('tabpanel', { name: chapter.title });
      await expect(panel).toBeVisible();
      await expect(openPanel(page)).toHaveCount(1);
      await expect(panel.getByText(chapter.lede)).toBeVisible();
      for (const place of placesOf(chapter)) await expect(panel.locator('[data-place]').filter({ hasText: place.name }).first()).toBeVisible();
      const pins = new Set(placesOf(chapter).map(({ lon, lat }) => `${lon},${lat}`));
      await expect(panel.locator('.pin')).toHaveCount(pins.size);
      await expect(panel.locator('.slide[data-current] h4')).toBeVisible();
      await expect(panel.locator('[data-count]')).toHaveText(/^\d+ \/ \d+$/);
    }
    await expect(page.locator('.next')).toContainText('Where next?');
  });

  test('the list, the slides, and the pins stay together, through every place and around to the start', async ({ page }) => {
    test.setTimeout(60_000);
    await open(page, 'map');
    for (const chapter of CHAPTERS) {
      await openAtFirst(page, chapter.title);
      const names = await openPanel(page).locator('.slide h4').allTextContents();
      expect([...new Set(names)]).toEqual(placesOf(chapter).map(({ name }) => name));
      for (const name of [...names, names[0]!]) {
        await allShow(page, name);
        await openPanel(page).getByRole('button', { name: 'Next place' }).click();
      }
      await openPanel(page).getByRole('button', { name: 'Previous place' }).click();
      await allShow(page, names[0]!);
      await openPanel(page).locator('[data-place]').last().click();
      await allShow(page, names.at(-1)!);
    }
  });

  test('a tap on a pin opens its place, and the pin of two homes takes turns', async ({ page }) => {
    await open(page, 'map');
    for (const chapter of CHAPTERS) {
      await page.getByRole('tab', { name: chapter.title }).click();
      for (const name of placesOf(chapter).map((place) => place.name).filter((n) => n !== 'Back home' && n !== 'Tigard')) {
        const dot = (await openPanel(page).locator('.pin').filter({ has: page.locator('.name', { hasText: new RegExp(`^${name}$`) }) }).locator('.dot').boundingBox())!;
        await page.mouse.click(dot.x + dot.width / 2, dot.y + dot.height / 2);
        await allShow(page, name);
      }
    }
    await openAtFirst(page, 'Where I’ve lived');
    await allShow(page, 'Tigard');
    await openPanel(page).locator('[data-frame]').scrollIntoViewIfNeeded();
    const tigard = (await openPanel(page).locator('.pin[data-current] .dot').boundingBox())!;
    for (const name of ['Back home', 'Tigard']) {
      await page.mouse.click(tigard.x + tigard.width / 2, tigard.y + tigard.height / 2);
      await allShow(page, name);
    }
  });

  test('one Rome pin holds both memories', async ({ page }) => {
    await open(page, 'map');
    await openAtFirst(page, 'Italy');
    await expect(openPanel(page).locator('.pin .name', { hasText: 'Rome' })).toHaveCount(1);
    const slide = openPanel(page).locator('.slide[data-current]');
    await expect(slide).toContainText('With my family.');
    await expect(slide).toContainText('Then a semester abroad.');
  });

  test('keys alone: arrows on the tabs, in the list, and on the slides', async ({ page }) => {
    await open(page, 'map');
    await page.getByRole('tab', { name: 'Where I’ve lived' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'Mexico' })).toBeFocused();
    await expect(page.getByRole('tabpanel', { name: 'Mexico' })).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(openPanel(page).locator('[data-place]').first()).toBeFocused();
    await page.keyboard.press('Enter');
    await allShow(page, 'Mexico City');
    await page.keyboard.press('ArrowLeft');
    await allShow(page, 'Valle de Bravo');
    await expect(openPanel(page).locator('[data-place]').last()).toBeFocused();
    await openPanel(page).getByRole('button', { name: 'Next place' }).focus();
    await page.keyboard.press('ArrowRight');
    await allShow(page, 'Mexico City');
    await expect(openPanel(page).locator('[data-live]')).toHaveText(/^Mexico City, 1 of \d+$/);
  });

  test('a swipe changes the slide, and a scroll does not', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'touch');
    await open(page, 'map');
    const show = openPanel(page).locator('[data-show]');
    await show.scrollIntoViewIfNeeded();
    const box = (await show.boundingBox())!;
    const touch = await page.context().newCDPSession(page);
    const drag = async (dx: number, dy: number) => {
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
      for (let i = 1; i <= 6; i++) await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * i) / 6, y: y + (dy * i) / 6, id: 1 }] });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    const count = openPanel(page).locator('[data-count]');
    const before = (await count.textContent())!;
    await drag(-120, 6);
    await expect(count).not.toHaveText(before);
    await drag(120, 6);
    await expect(count).toHaveText(before);
    await drag(8, -60);
    await expect(count).toHaveText(before);
  });

  const withPhotos = (page: Page) =>
    page.locator('.slide').evaluateAll((slides) => {
      for (const slide of slides) {
        if (slide.querySelector('.slide-photo')) continue;
        const photo = document.createElement('div');
        for (const name of slide.querySelector('.words')!.getAttributeNames()) if (name.startsWith('data-astro-cid')) photo.setAttribute(name, '');
        photo.className = 'slide-photo';
        photo.innerHTML = '<div style="aspect-ratio: 4 / 3; background: teal"></div>';
        slide.prepend(photo);
      }
    });
  const slideOnScreen = (page: Page) =>
    openPanel(page).evaluate((panel) => {
      const rects = [...panel.querySelectorAll('.slide[data-current] :is(h4, p, .slide-photo)')].map((part) => part.getBoundingClientRect());
      const nav = document.querySelector('.day-nav')!.getBoundingClientRect();
      return { top: Math.min(...rects.map(({ top }) => top)), bottom: Math.max(...rects.map(({ bottom }) => bottom)), bar: nav.bottom };
    });

  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    test(`on a phone, a tap in the list brings its slide into view (motion: ${reducedMotion})`, async ({ page, isMobile }) => {
      test.skip(!isMobile, 'on wide screens the slide sits right below the list');
      await page.emulateMedia({ reducedMotion });
      await open(page, 'map');
      await withPhotos(page);
      await page.getByRole('tab', { name: 'Mexico' }).click();
      const item = openPanel(page).locator('[data-place]').filter({ hasText: 'San Miguel de Allende' });
      await openPanel(page).locator('.index').evaluate((list) => scrollTo({ top: list.getBoundingClientRect().top + scrollY - 70, behavior: 'instant' }));
      await page.evaluate(() => {
        const seen = Object.assign(window, { stops: [] as number[] });
        addEventListener('scroll', () => seen.stops.push(scrollY));
      });
      await item.click();
      await allShow(page, 'San Miguel de Allende');
      await expect.poll(async () => { const { top, bar } = await slideOnScreen(page); return top >= bar; }).toBe(true);
      expect((await slideOnScreen(page)).bottom).toBeLessThanOrEqual(page.viewportSize()!.height);
      await expect(item).toBeFocused();
      if (reducedMotion === 'no-preference') return;
      await page.waitForTimeout(400);
      expect((await page.evaluate(() => (window as unknown as { stops: number[] }).stops)).length).toBe(1);
    });
  }

  test('a tap in the list never moves the page while the slide is in view', async ({ page }) => {
    await open(page, 'map');
    await withPhotos(page);
    await page.getByRole('tab', { name: 'Mexico' }).click();
    const item = openPanel(page).locator('[data-place]').nth(2);
    await openPanel(page).locator('[data-show]').evaluate((show) => scrollTo({ top: show.getBoundingClientRect().top + scrollY - 70, behavior: 'instant' }));
    const { top, bar } = await slideOnScreen(page);
    expect(top).toBeGreaterThanOrEqual(bar > 300 ? 0 : bar);
    const before = await page.evaluate(() => scrollY);
    await item.evaluate((button: HTMLButtonElement) => button.click());
    await page.waitForTimeout(700);
    expect(await page.evaluate(() => scrollY)).toBe(before);
  });

  test('on a phone, the name of the place comes before its photo, and its story after', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'on wide screens they sit side by side');
    await open(page, 'map');
    await withPhotos(page);
    await openPanel(page).locator('[data-place]').first().click();
    const [name, photo, story] = await Promise.all(
      ['h4', '.slide-photo', 'p:last-child'].map(async (part) => (await openPanel(page).locator(`.slide[data-current] ${part}`).boundingBox())!),
    );
    expect(name!.y + name!.height).toBeLessThanOrEqual(photo!.y);
    expect(photo!.y + photo!.height).toBeLessThanOrEqual(story!.y);
  });

  test('on phones and tablets, everything to press is at least 44px high', async ({ page }) => {
    await open(page, 'map');
    for (const width of [390, 768, 960]) {
      await page.setViewportSize({ width, height: 1024 });
      const small = await page.locator('#hello, #ideas, #career, #map').locator('.btn, .place, .tab, .arrow, .resume').evaluateAll((all) =>
        all.filter((e) => e.checkVisibility() && e.getBoundingClientRect().height < 43.5).map((e) => `${e.textContent!.trim()}: ${e.getBoundingClientRect().height}`),
      );
      expect.soft(small, `${width}px`).toEqual([]);
    }
  });

  test('the glow of the hour menu ends before the page column', async ({ page }) => {
    test.skip(page.viewportSize()!.width < 960, 'the menu is a bar on phones');
    await open(page, 'map');
    for (const width of [960, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const [edge, column] = await page.evaluate(() => {
        const nav = document.querySelector('.day-nav')!;
        const [blur, spread] = getComputedStyle(nav).boxShadow.match(/[\d.]+px/g)!.slice(2).map(parseFloat);
        return [nav.getBoundingClientRect().right + blur! + spread!, document.querySelector('#career h2')!.getBoundingClientRect().left];
      });
      expect.soft(edge!, `${width}px`).toBeLessThanOrEqual(column! - 8 + 0.5);
    }
  });

  test('without any photo the map is alive: each tab plays once, and ends', async ({ page }) => {
    await open(page, 'map');
    for (const { title } of CHAPTERS) {
      await page.getByRole('tab', { name: title }).click();
      const moving = () => openPanel(page).evaluate((panel) => panel.getAnimations({ subtree: true }).length);
      expect(await moving(), title).toBeGreaterThan(5);
      await expect.poll(moving, { timeout: 10_000 }).toBe(0);
    }
  });

  test('names on the map never cover each other or leave the frame, at any width', async ({ page }) => {
    await open(page, 'map');
    for (const width of [320, 360, 390, 430, 768, 960, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const chapter of CHAPTERS) {
        await page.getByRole('tab', { name: chapter.title }).click();
        await page.waitForTimeout(80);
        const problems = await openPanel(page).evaluate((panel) => {
          const frame = panel.querySelector('[data-frame]')!.getBoundingClientRect();
          const labels = [...panel.querySelectorAll('.pin .name, .view-title, .credit')].map((label) => ({ text: label.textContent, box: label.getBoundingClientRect() }));
          const over = (a: DOMRect, b: DOMRect) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
          return labels.flatMap(({ text, box }, i) => [
            ...(box.left < frame.left || box.right > frame.right || box.top < frame.top || box.bottom > frame.bottom ? [`${text} leaves the frame`] : []),
            ...labels.slice(i + 1).filter((other) => over(box, other.box)).map((other) => `${text} covers ${other.text}`),
          ]);
        });
        expect.soft(problems, `${chapter.title} at ${width}px`).toEqual([]);
      }
    }
  });

  test('nothing moves under the pointer when the place or the chapter changes', async ({ page }) => {
    await open(page, 'map');
    const spot = async () => {
      const [list, arrow, end] = await Promise.all([
        openPanel(page).locator('[data-place]').first().evaluate((e) => e.getBoundingClientRect().top + scrollY),
        openPanel(page).locator('[data-step="1"]').evaluate((e) => e.getBoundingClientRect().top + scrollY),
        page.evaluate(() => document.documentElement.scrollHeight),
      ]);
      return [list, arrow, end].map(Math.round);
    };
    const heights = new Set<number>();
    for (const chapter of CHAPTERS) {
      await page.getByRole('tab', { name: chapter.title }).click();
      const before = await spot();
      heights.add(before[2]!);
      for (const place of placesOf(chapter)) {
        await openPanel(page).locator(`[data-place="${placesOf(chapter).indexOf(place)}"]`).click();
        expect(await spot(), idOf(place)).toEqual(before);
      }
    }
    expect(heights.size).toBe(1);
  });

  test('no note and no empty frame where a photo or a moment is missing', async ({ page }) => {
    await open(page, 'map');
    await expect(page.locator('#map')).not.toContainText(/to come|still to/i);
    await expect(page.locator('#map .photo:not(:has(img))')).toHaveCount(0);
  });
});
