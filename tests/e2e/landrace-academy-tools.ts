import { expect, test, type Page } from '@playwright/test';
import { courses } from '../../src/demos/landrace/academy/content';
import type { Course } from '../../src/demos/landrace/academy/types';
import { h1, waitReady, type Scope } from './landrace-tools';

export const DEMO = '/demos/landrace/academy/';
export const NOTE = 'Abridged version. Landrace Ops has the full lesson.';
export const FRAMES = [[1038, 760], [1038, 720], [942, 614], [686, 760], [348, 675], [278, 480]] as const;
export const MORE_FRAMES = [[1038, 480], [880, 614], [768, 600], [640, 480], [560, 480], [388, 675], [320, 480]] as const;
export const [ANALYTICS, RETAIL, COMPLIANCE] = courses as readonly [Course, Course, Course];

export const card = (scope: Scope, course: Course) => scope.getByRole('button', { name: course.title, exact: true });
export const start = (scope: Scope) => scope.getByRole('button', { name: 'Start lesson' });
export const back = (scope: Scope) => scope.getByTestId('back').filter({ visible: true });
export const next = (scope: Scope) => scope.getByTestId('next').filter({ visible: true });
export const stepRow = (scope: Scope) => scope.getByRole('navigation', { name: 'Lesson steps' });
export const steps = (scope: Scope) => stepRow(scope).getByRole('button');
export const panel = (scope: Scope, label: string) => scope.getByRole('region', { name: label, exact: true });

export function failOnProblems(): void {
  let problems: string[] = [];
  test.beforeEach(({ page }) => {
    problems = [];
    page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
    page.on('pageerror', (error) => problems.push(String(error)));
  });
  test.afterEach(() => expect(problems).toEqual([]));
}

export async function openDemo(page: Page, [width, height]: readonly [number, number] = FRAMES[0]): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.goto(DEMO);
  await waitReady(page);
}

export async function openLesson(page: Page, course: Course = ANALYTICS): Promise<void> {
  await card(page, course).press('Enter');
  await start(page).press('Enter');
  await expect(h1(page)).toHaveText(course.lesson.title);
}

export const stretchSteps = (page: Page) =>
  page.addStyleTag({ content: 'section::before { content: ""; display: block; height: 1500px; }' });

export async function expectView(page: Page, title: string): Promise<void> {
  await expect(h1(page)).toHaveCount(1);
  await expect(h1(page)).toHaveText(title);
  await expect(h1(page)).toBeFocused();
}

export async function expectSound(page: Page, label: string): Promise<void> {
  const found = await page.evaluate(() => {
    const seen = [...document.querySelectorAll<HTMLElement>('body *')].filter((el) => el.checkVisibility() && !el.closest('.sr-only'));
    const texts = seen.filter((el) => [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()));
    const words = (els: HTMLElement[]) => els.map((el) => el.textContent?.trim());
    const { scrollWidth, clientWidth } = document.documentElement;
    const targetOf = (el: HTMLElement) => el.closest<HTMLElement>('[data-card]') ?? el;
    return {
      sideways: scrollWidth - clientWidth,
      smallText: words(texts.filter((el) => parseFloat(getComputedStyle(el).fontSize) < 12)),
      clipped: words(texts.filter((el) => getComputedStyle(el).display !== 'inline' && el.scrollWidth > el.clientWidth + 1)),
      smallTargets: words(seen.filter((el) => el.matches('a, button') && (targetOf(el).offsetHeight < 44 || targetOf(el).offsetWidth < 44))),
    };
  });
  expect.soft(found, label).toEqual({ sideways: 0, smallText: [], clipped: [], smallTargets: [] });
  await expect.soft(page.getByText(NOTE), `the note, ${label}`).toBeInViewport({ ratio: 1 });
  await expect.soft(h1(page), `one title, ${label}`).toHaveCount(1);
}
