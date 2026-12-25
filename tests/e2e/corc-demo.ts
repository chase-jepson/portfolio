import { expect, type Frame, type Page } from '@playwright/test';

export const DEMO = '/demos/corc/';
export const PHONE_DEMO = '/demos/corc/phone/';
export const RUN_MS = 45_000;
export const FRAME_HEIGHT = 600;
export const READY_MS = 50;

export type Scope = Page | Frame;

export const pane = (scope: Scope, id: string) => scope.getByTestId(`corc-pane-${id}`);
export const banner = (scope: Scope, id: string) => scope.getByTestId(`corc-banner-${id}`);
export const handoff = (scope: Scope, id: string) => scope.getByTestId(`corc-handoff-${id}`);
export const mark = (scope: Scope, id: string) => pane(scope, id).getByText(/^↻ \d+$/);
export const button = (scope: Scope, name: string) => scope.getByTestId(`corc-btn-${name}`);
export const messageRow = (scope: Scope, body: string) =>
  scope.getByTestId('corc-messages').getByRole('listitem').filter({ hasText: body });
export const position = async (scope: Scope) =>
  Number(await scope.locator('[data-position-ms]').getAttribute('data-position-ms'));

export async function freezeClock(page: Page) {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
}

export async function openDemo(page: Page, path = DEMO) {
  await freezeClock(page);
  await page.goto(path);
  await page.clock.runFor(READY_MS);
  await expect(page.locator('[data-ready="true"]')).toBeVisible();
}

export async function runTo(page: Page, ms: number, scope: Scope = page) {
  const gap = ms - (await position(scope));
  if (gap > 0) await page.clock.runFor(gap);
  await expect.poll(() => position(scope)).toBeGreaterThan(ms - 200);
}

export function fitProblems(scope: Scope): Promise<string[]> {
  return scope.evaluate(() => {
    const doc = document.documentElement;
    const problems: string[] = [];
    if (doc.scrollHeight > doc.clientHeight) problems.push(`page height ${doc.scrollHeight}`);
    if (doc.scrollWidth > doc.clientWidth) problems.push(`page width ${doc.scrollWidth}`);
    const isShown = (el: Element) => el.getClientRects().length > 0;
    const name = (el: Element) => el.getAttribute('data-testid') ?? el.className;
    const inside = (inner: Element, outer: Element) => {
      const a = inner.getBoundingClientRect();
      const b = outer.getBoundingClientRect();
      return a.top >= b.top - 1 && a.bottom <= b.bottom + 1 && a.left >= b.left - 1 && a.right <= b.right + 1;
    };
    for (const pane of document.querySelectorAll('[data-testid^="corc-pane-"]')) {
      const parts = [...pane.querySelectorAll('[data-testid], .line, button')].filter(isShown);
      for (const part of parts) {
        if (!inside(part, pane)) problems.push(`${name(part)} leaves ${name(pane)}`);
      }
      const banner = pane.querySelector('[data-testid^="corc-banner-"]');
      if (banner && isShown(banner)) {
        const bottom = banner.getBoundingClientRect().bottom;
        for (const part of parts.filter((el) => el.matches('.line, [data-testid^="corc-handoff-"]'))) {
          if (part.getBoundingClientRect().top < bottom - 1) problems.push(`banner covers ${name(part)}`);
        }
      }
    }
    const cut = '[data-testid^="corc-banner-"], [data-testid^="corc-handoff-"], [data-testid="corc-messages"], .toolbar, .footnote, .meter, .banner, .route, .body, .state';
    for (const el of [...document.querySelectorAll(cut)].filter(isShown)) {
      if (el.scrollHeight > el.clientHeight + 1) problems.push(`${name(el)} is cut at the bottom`);
      if (el.scrollWidth > el.clientWidth + 1) problems.push(`${name(el)} is cut at the side`);
    }
    return problems;
  });
}

export async function recordShifts(page: Page) {
  await page.addInitScript(() => {
    const shifts: string[] = [];
    Object.assign(window, { shifts });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const { value, sources } = entry as PerformanceEntry & {
          value: number;
          sources: { node?: Node }[];
        };
        const names = sources.map(({ node }) => (node as Element)?.className ?? node?.nodeName);
        shifts.push(`${value.toFixed(5)}: ${names.join(', ')}`);
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
}

export async function shiftsSoFar(page: Page): Promise<string[]> {
  await page.waitForTimeout(200);
  return page.evaluate(() => (window as unknown as { shifts: string[] }).shifts);
}

export async function paintSteps(page: Page, ms: number) {
  for (let done = 0; done < ms; done += 500) {
    await page.clock.runFor(500);
    await page.waitForTimeout(34);
  }
}

export async function openPanel(
  page: Page,
  path: string,
): Promise<{ frame: Frame; requests: string[] }> {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(new URL(request.url()).pathname));
  await freezeClock(page);
  await page.goto('/work/corc/');
  const shown = page.locator('.demo-panel iframe:visible');
  await shown.scrollIntoViewIfNeeded();
  await expect(shown).toHaveCount(1);
  await expect.poll(() => requests).toContain(path);
  const frame = (await (await shown.elementHandle())!.contentFrame())!;
  await expect(frame.locator('[data-position-ms]')).toBeVisible();
  await page.clock.runFor(READY_MS);
  await expect(frame.locator('[data-ready="true"]')).toBeVisible();
  return { frame, requests };
}

export const part = (page: Page, name: string) => page.getByTestId(`corc-${name}`);
export const frog = (page: Page) => part(page, 'frog');
export const box = async (page: Page, name: string) => (await part(page, name).boundingBox())!;

export const settle = (page: Page) =>
  page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
        .map((animation) => animation.finished),
    ),
  );

export async function openAt(page: Page, width: number, height = FRAME_HEIGHT) {
  await page.setViewportSize({ width, height });
  await openDemo(page);
}

export async function minimize(page: Page) {
  await part(page, 'minimize').click();
  await settle(page);
  await expect(part(page, 'window')).toBeHidden();
}
