import { expect, test, type Locator, type Page } from '@playwright/test';
import { courses } from '../../src/demos/landrace/academy/content';
import { STEPS, STEP_LABELS } from '../../src/demos/landrace/academy/route';
import {
  ANALYTICS, COMPLIANCE, DEMO, FRAMES, MORE_FRAMES, NOTE, RETAIL, back, card, expectSound, expectView, failOnProblems, next,
  openDemo, openLesson, panel, start, stepRow, steps, stretchSteps,
} from './landrace-academy-tools';
import { box, expectFastOn4G, h1, only } from './landrace-tools';
import { delayScripts, layoutShift } from './layout-shift';

failOnProblems();

const scrolls = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollHeight - document.documentElement.clientHeight);

test('the home view shows three courses with their lessons and hours, at every size', async ({ page }) => {
  only('laptop');
  for (const [width, height] of [...FRAMES, ...MORE_FRAMES]) {
    const size = `${width}x${height}`;
    await openDemo(page, [width, height]);
    await expectSound(page, `home, ${size}`);
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(courses.map(({ title }) => title));
    await expect.soft(page.getByText('Training for cannabis dispensary teams'), `what this is, ${size}`).toBeInViewport({ ratio: 1 });
    const cards = page.getByRole('main').getByRole('listitem');
    for (const [index, { sentence, lessonCount, hours, lesson }] of courses.entries()) {
      const seen = (await cards.nth(index).innerText()).replace(/\s+/g, ' ');
      for (const text of [sentence, `${lessonCount} lessons`, `${hours} hours`]) expect.soft(seen, size).toContain(text);
      expect.soft(seen.includes(`Open lesson: ${lesson.title}`), `names its lesson, ${size}`).toBe(width >= 640);
    }
    if (width >= 942 && height >= 614) expect.soft(await scrolls(page), `no scrolling, ${size}`).toBe(0);
    await expect.soft(card(page, ANALYTICS), `first course, ${size}`).toBeInViewport({ ratio: 1 });
  }
});

test('a course opens by click and by Enter, with the focus on its title', async ({ page }) => {
  only('laptop');
  for (const size of FRAMES) {
    await openDemo(page, size);
    await card(page, RETAIL).click();
    await expectView(page, RETAIL.title);
    await back(page).click();
    await card(page, COMPLIANCE).focus();
    await page.keyboard.press('Enter');
    await expectView(page, COMPLIANCE.title);
  }
});

test('a click anywhere on a card opens its course', async ({ page }) => {
  only('laptop');
  await openDemo(page);
  const { left, top, width, height } = await box(page.getByText(RETAIL.sentence));
  await page.mouse.click(left + width / 2, top + height / 2);
  await expectView(page, RETAIL.title);
});

test('the course view has the size of the course, its outcomes, and a syllabus with one open lesson', async ({ page }) => {
  only('laptop');
  for (const [width, height] of [...FRAMES, ...MORE_FRAMES]) {
    await openDemo(page, [width, height]);
    for (const course of courses) {
      const size = `${course.id}, ${width}x${height}`;
      await card(page, course).click();
      await expect(h1(page)).toHaveText(course.title);
      await expectSound(page, size);
      await expect(page.getByTestId('course-size')).toHaveText(
        new RegExp(`${course.lessonCount} lessons\\W+${course.hours} hours\\W+${course.chapters.length} chapters`),
      );
      await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Outcomes you can defend.', 'The full syllabus.']);
      await expect(page.getByRole('heading', { level: 3 })).toHaveText(course.chapters.map(({ title }) => title));
      for (const outcome of course.outcomes) await expect(page.getByText(outcome)).toBeVisible();
      await expect(start(page)).toHaveCount(1);
      await expect(page.getByText(course.lesson.title)).toBeVisible();
      await expect(page.getByText('In Landrace Ops', { exact: true })).toHaveCount(course.chapters.length - 1);
      await expect(page.getByText(/section quiz/i)).toHaveCount(0);
      await expect.soft(page.getByRole('button', { name: 'Begin course' }), `Begin course, ${size}`).toBeInViewport({ ratio: 1 });
      await back(page).click();
    }
  }
});

test('Begin course and Start lesson both open the lesson at its video', async ({ page }) => {
  only('laptop');
  await openDemo(page);
  for (const name of ['Begin course', 'Start lesson']) {
    await card(page, ANALYTICS).click();
    await page.getByRole('button', { name }).click();
    await expectView(page, ANALYTICS.lesson.title);
    await expect(steps(page).first()).toHaveAttribute('aria-current', 'step');
    await back(page).press('Enter');
    await back(page).press('Enter');
  }
});

test('a lesson has four steps, none of them locked, and marks the open one', async ({ page }) => {
  only('laptop');
  const labels = STEPS.map((step) => STEP_LABELS[step]);
  for (const [width, height] of [...FRAMES, ...MORE_FRAMES]) {
    const size = `${width}x${height}`;
    await openDemo(page, [width, height]);
    await openLesson(page);
    await expect(steps(page)).toHaveCount(STEPS.length);
    for (const index of [3, 2, 1, 0]) {
      const step = steps(page).nth(index);
      await expect(step).toBeEnabled();
      await expect(step).toHaveAccessibleName(labels[index]!);
      await step.click();
      await expect(step).toBeFocused();
      expect(await steps(page).evaluateAll((els) => els.map((el) => el.getAttribute('aria-current')))).toEqual(
        STEPS.map((_, i) => (i === index ? 'step' : null)),
      );
      for (const [i, label] of labels.entries()) await expect(panel(page, label)).toHaveCount(i === index ? 1 : 0);
      await expectSound(page, `${labels[index]}, ${size}`);
      for (const tab of await steps(page).all()) await expect.soft(tab, `step row, ${size}`).toBeInViewport({ ratio: 1 });
    }
  }
});

test('Next leads from step to step, and the focus goes to the step that opens', async ({ page }) => {
  only('laptop');
  await openDemo(page);
  await openLesson(page);
  for (const label of ['Key takeaways', 'Workbook', 'Quiz']) {
    await expect(next(page)).toHaveText(`Next: ${label}`);
    await next(page).press('Enter');
    await expect(panel(page, label)).toBeFocused();
    await expect(panel(page, label)).toHaveCSS('outline-style', 'solid');
    await expect(panel(page, label)).toHaveCSS('outline-width', '2px');
  }
});

test('a double click never goes further than one click', async ({ page }) => {
  only('laptop');
  test.setTimeout(60_000);
  for (const size of [...FRAMES, ...MORE_FRAMES, [898, 614]] as const) {
    const label = size.join('x');
    await openDemo(page, size);
    await openLesson(page);
    await stretchSteps(page);
    for (const [index, step] of STEPS.slice(0, 3).entries()) {
      await steps(page).nth(index).click();
      const { width, height } = await box(next(page));
      await next(page).dblclick({ position: { x: width - 24, y: height / 2 } });
      await expect.soft(steps(page).nth(index + 1), `after ${step}, ${label}`).toHaveAttribute('aria-current', 'step');
    }
    await steps(page).first().click();
    await back(page).dblclick();
    await expect.soft(h1(page), `Back, ${label}`).toHaveText(ANALYTICS.title);
  }
});

test('a double tap never goes further than one tap', async ({ page }) => {
  only('phone');
  for (const size of [[278, 480], [348, 675], [388, 675]] as const) {
    const label = size.join('x');
    await openDemo(page, size);
    await card(page, ANALYTICS).click();
    const spot = await box(page.getByRole('button', { name: 'Begin course' }));
    await back(page).press('Enter');
    const doubleTap = async (x: number, y: number) => {
      await page.touchscreen.tap(x, y);
      await page.touchscreen.tap(x, y);
    };
    await doubleTap(spot.left + spot.width / 2, spot.top + spot.height / 2);
    await expect.soft(h1(page), `a card, ${label}`).toHaveText(ANALYTICS.title);

    await start(page).press('Enter');
    await stretchSteps(page);
    for (const [index, step] of STEPS.slice(0, 3).entries()) {
      await steps(page).nth(index).click();
      const button = await box(next(page));
      await doubleTap(button.right - 24, button.top + button.height / 2);
      await expect.soft(steps(page).nth(index + 1), `after ${step}, ${label}`).toHaveAttribute('aria-current', 'step');
    }
  }
});

test('a held Enter key goes one step only', async ({ page }) => {
  only('laptop');
  for (const size of FRAMES) {
    await openDemo(page, size);
    await openLesson(page);
    for (const [index, step] of STEPS.slice(0, 3).entries()) {
      await steps(page).nth(index).click();
      await next(page).focus();
      for (let repeat = 0; repeat < 8; repeat += 1) await page.keyboard.down('Enter');
      await page.keyboard.up('Enter');
      await expect.soft(steps(page).nth(index + 1), `after ${step}, ${size.join('x')}`).toHaveAttribute('aria-current', 'step');
    }
  }
});

test('Back goes up one level, and its label says where', async ({ page }) => {
  only('laptop');
  await openDemo(page);
  await expect(back(page)).toHaveCount(0);
  await openLesson(page);
  await steps(page).nth(2).click();
  await expect(back(page)).toHaveAccessibleName(ANALYTICS.title);
  await back(page).click();
  await expectView(page, ANALYTICS.title);
  await expect(back(page)).toHaveAccessibleName('Operations Academy');
  await back(page).press('Enter');
  await expect(card(page, ANALYTICS)).toBeVisible();
  await expect(h1(page)).toBeFocused();
});

test('the history never grows while a visitor moves around', async ({ page }) => {
  only('laptop');
  await openDemo(page);
  const length = () => page.evaluate(() => history.length);
  const before = await length();
  await openLesson(page);
  for (const index of [3, 2, 1, 0]) await steps(page).nth(index).click();
  await next(page).click();
  await back(page).press('Enter');
  await back(page).press('Enter');
  await openLesson(page, COMPLIANCE);
  expect(await length()).toBe(before);
  expect(new URL(page.url()).pathname + new URL(page.url()).search + new URL(page.url()).hash).toBe(DEMO);
});

test('a step keeps its state while a visitor opens other steps and other courses', async ({ page }) => {
  only('laptop');
  await openDemo(page);
  const answer = () => panel(page, 'Workbook').getByRole('textbox');
  const leave = async () => {
    await back(page).press('Enter');
    await back(page).press('Enter');
  };
  await openLesson(page);
  await steps(page).nth(2).click();
  await answer().fill('Dana checks on Monday');
  for (const index of [0, 1, 3, 2]) await steps(page).nth(index).click();
  await expect(answer()).toHaveValue('Dana checks on Monday');
  await leave();

  await openLesson(page, RETAIL);
  await steps(page).nth(2).click();
  await expect(answer()).toHaveValue('');
  await answer().fill('Move it to the front');
  await leave();

  await openLesson(page);
  await steps(page).nth(2).click();
  await expect(answer()).toHaveValue('Dana checks on Monday');
});

test('the step row stays in view while a step scrolls, and a new step opens at its own top', async ({ page }) => {
  only('laptop');
  for (const size of [[278, 480], [348, 675], [1038, 480]] as const) {
    const label = size.join('x');
    await openDemo(page, size);
    await openLesson(page);
    await stretchSteps(page);
    await steps(page).nth(1).click();
    expect.soft(await page.evaluate(() => scrollY), `a click on a step does not move the page, ${label}`).toBe(0);
    const goOn = [() => steps(page).nth(3).click(), () => steps(page).nth(1).click(), () => next(page).click()];
    for (const [index, go] of goOn.entries()) {
      await page.evaluate(() => window.scrollTo(0, 800));
      await expect.soft(steps(page).nth(1), label).toBeInViewport({ ratio: 1 });
      await go();
      const row = await box(stepRow(page));
      const { top } = await box(panel(page, ['Quiz', 'Key takeaways', 'Workbook'][index]!));
      expect.soft(row.top, `the row is at the top, ${label}`).toBe(0);
      expect.soft(Math.abs(top - row.bottom), `the new step starts right under the row, ${label}`).toBeLessThanOrEqual(1);
    }
  }
});

test('a control that gets the focus is never behind the step row or the button row', async ({ page }) => {
  only('laptop');
  await openDemo(page, [278, 480]);
  await openLesson(page);
  await steps(page).nth(2).click();
  await stretchSteps(page);
  await panel(page, 'Workbook').evaluate((section) => {
    const control = Object.assign(document.createElement('button'), { textContent: 'Planted' });
    control.style.cssText = 'display: block; height: 44px; margin-bottom: 600px';
    section.prepend(control);
  });
  const control = page.getByRole('button', { name: 'Planted' });
  for (const edge of ['top', 'bottom'] as const) {
    await control.evaluate((el, side) => {
      const { top, bottom } = el.getBoundingClientRect();
      window.scrollBy(0, side === 'top' ? top : bottom - window.innerHeight);
      (document.activeElement as HTMLElement).blur();
      el.focus();
    }, edge);
    const { top, bottom } = await box(control);
    const row = await box(stepRow(page));
    expect.soft(top, `from the ${edge}`).toBeGreaterThanOrEqual(row.bottom);
    expect.soft(bottom, `from the ${edge}`).toBeLessThanOrEqual((await box(next(page))).top);
  }
});

test('nothing shifts while the page loads or a view opens', async ({ page }) => {
  only('laptop');
  await delayScripts(page);
  for (const size of FRAMES) {
    await openDemo(page, size);
    expect.soft(await layoutShift(page), `load at ${size.join('x')}`).toBe(0);
    await openLesson(page);
    await steps(page).nth(1).click();
    expect.soft(await layoutShift(page), `lesson at ${size.join('x')}`).toBe(0);
  }
});

test('with text at 200%, nothing scrolls sideways and the step row keeps its words', async ({ page }) => {
  only('phone');
  const cut = (locator: Locator) => locator.evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent));
  for (const css of ['html { -webkit-text-size-adjust: 200%; text-size-adjust: 200%; }', 'html { font-size: 32px; }']) {
    await openDemo(page, [390, 675]);
    await page.addStyleTag({ content: css });
    const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect.soft(await sideways(), `home, ${css}`).toBeLessThanOrEqual(0);
    await card(page, ANALYTICS).click();
    expect.soft(await sideways(), `course, ${css}`).toBeLessThanOrEqual(0);
    await start(page).click();
    expect.soft(await sideways(), `lesson, ${css}`).toBeLessThanOrEqual(0);
    expect.soft(await cut(steps(page)), css).toEqual([]);
  }
});

test('without JavaScript the page says what the demo does, and shows the courses', async ({ browser, baseURL }) => {
  only('laptop');
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto(DEMO);
  await expect(page.locator('.no-script')).toContainText('This demo needs JavaScript.');
  await expect(page.getByText(NOTE)).toBeVisible();
  for (const { title, sentence } of courses) {
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await expect(page.getByText(sentence)).toBeVisible();
  }
  await context.close();
});

test('fast 4G: the academy is ready in under 1 s and at most 120 000 compressed bytes', async ({ page }) => {
  only('desktop');
  await expectFastOn4G(page, DEMO);
});
