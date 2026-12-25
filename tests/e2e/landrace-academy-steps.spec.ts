import { expect, test, type Locator, type Page } from '@playwright/test';
import { courses } from '../../src/demos/landrace/academy/content';
import type { Course } from '../../src/demos/landrace/academy/types';
import {
  ANALYTICS, COMPLIANCE, DEMO, FRAMES, MORE_FRAMES, RETAIL, back, card, expectSound, expectView, failOnProblems, next,
  openDemo, openLesson, panel, start, stepRow, steps,
} from './landrace-academy-tools';
import { box, h1, only, openHost, type Scope } from './landrace-tools';

failOnProblems();

const MINT = 'rgb(77, 255, 187)';
const WRONG = /^(rgba?\(251, 44, 54|color\(srgb 0\.98\d* 0\.17\d* 0\.21\d*|oklab\()/;
const [TAKEAWAYS, WORKBOOK, QUIZ] = [1, 2, 3];
const LETTERS = ['A', 'B', 'C', 'D'];

const quiz = (scope: Scope) => panel(scope, 'Quiz');
const question = (scope: Scope) => quiz(scope).getByRole('heading', { level: 2 });
const options = (scope: Scope) => quiz(scope).getByRole('radio');
const optionCards = (scope: Scope) => quiz(scope).locator('label');
const submit = (scope: Scope) => quiz(scope).getByRole('button', { name: 'Submit answer' });
const goOn = (scope: Scope) => quiz(scope).getByRole('button', { name: /^(Next question|See your score)$/ });
const tryAgain = (scope: Scope) => quiz(scope).getByRole('button', { name: 'Try again' });
const result = (scope: Scope) => quiz(scope).getByRole('status');

const look = (page: Page) => page.waitForTimeout(550);

async function openStep(page: Page, step: number, course: Course = ANALYTICS, size?: readonly [number, number]): Promise<void> {
  await openDemo(page, size);
  await openLesson(page, course);
  await steps(page).nth(step).click();
}

const answersFor = (course: Course, right: readonly boolean[]) =>
  course.lesson.quiz.map(({ correctIndex }, i) => (right[i] ? correctIndex : (correctIndex + 1) % 4));

async function answer(page: Page, option: number): Promise<void> {
  await optionCards(page).nth(option).click();
  await submit(page).click();
  await look(page);
}

async function takeQuiz(page: Page, course: Course, right: readonly boolean[]): Promise<void> {
  for (const option of answersFor(course, right)) {
    await answer(page, option);
    await goOn(page).click();
  }
}

async function freeSpace(page: Page): Promise<{ top: number; bottom: number }> {
  const { bottom: top } = await box(stepRow(page));
  const bottom = await quiz(page).getByRole('button').last().evaluate((el) => el.closest('.sticky')!.getBoundingClientRect().top);
  return { top, bottom };
}

async function expectBetweenRows(page: Page, part: 'top' | 'result', label: string): Promise<void> {
  await expect(async () => {
    const { top, bottom } = await box(quiz(page).locator(`[data-reveal="${part}"]`));
    const free = await freeSpace(page);
    expect(top, `${part} below the step row, ${label}`).toBeGreaterThanOrEqual(free.top - 1);
    expect(bottom, `${part} above the button row, ${label}`).toBeLessThanOrEqual(free.bottom + 1);
  }).toPass({ timeout: 3000 });
}

test('the main button is in view on each of the three steps, at every size', async ({ page }) => {
  only('laptop');
  for (const size of [...FRAMES, ...MORE_FRAMES]) {
    const label = size.join('x');
    await openDemo(page, size);
    await openLesson(page);
    for (const index of [TAKEAWAYS, WORKBOOK]) {
      await steps(page).nth(index).click();
      await expect.soft(next(page), `step ${index + 1}, ${label}`).toBeInViewport({ ratio: 1 });
      await expectSound(page, `step ${index + 1}, ${label}`);
    }
    await steps(page).nth(QUIZ).click();
    await expect.soft(submit(page), `quiz, ${label}`).toBeInViewport({ ratio: 1 });
  }
});

test('the takeaways are a list, each with its first clause in bold', async ({ page }) => {
  only('laptop');
  for (const course of courses) {
    await openStep(page, TAKEAWAYS, course);
    const points = panel(page, 'Key takeaways').getByRole('listitem');
    await expect(points).toHaveText([...course.lesson.takeaways]);
    for (const [index, point] of course.lesson.takeaways.entries()) {
      const lead = points.nth(index).locator('strong');
      await expect(lead).toHaveText(/[.:;?!]$/);
      expect(point.startsWith(await lead.innerText())).toBe(true);
      const [bold, plain] = await lead.evaluate((el) => [el, el.parentElement!].map((part) => Number(getComputedStyle(part).fontWeight)));
      expect(bold).toBeGreaterThan(plain!);
    }
  }
});

test('the workbook has a scale, ticks, and a written answer, each with its question as its name', async ({ page }) => {
  only('laptop');
  for (const course of courses) {
    await openStep(page, WORKBOOK, course);
    const workbook = panel(page, 'Workbook');
    await expect(workbook.getByText('Your answers stay in this page. Nothing is saved or sent.')).toBeVisible();
    await expect(workbook.getByText(/^(saved|saving)/i)).toHaveCount(0);
    for (const prompt of course.lesson.workbook) {
      if (prompt.kind === 'scale') {
        const scale = workbook.getByRole('group', { name: prompt.prompt }).getByRole('radio');
        await expect(scale).toHaveCount(5);
        for (const [index, point] of (await scale.all()).entries()) await expect(point).toHaveAccessibleName(String(index + 1));
        await expect(scale.first()).toHaveAccessibleDescription(prompt.low);
        await expect(scale.last()).toHaveAccessibleDescription(prompt.high);
        await expect(workbook.getByText(prompt.low)).toBeVisible();
        await expect(workbook.getByText(prompt.high)).toBeVisible();
        await workbook.getByText('2', { exact: true }).click();
        await expect(scale.nth(1)).toBeChecked();
        await page.keyboard.press('ArrowRight');
        await expect(scale.nth(2)).toBeChecked();
        await expect(scale.nth(1)).not.toBeChecked();
      } else if (prompt.kind === 'ticks') {
        const ticks = workbook.getByRole('group', { name: prompt.prompt }).getByRole('checkbox');
        await expect(ticks).toHaveCount(prompt.options.length);
        for (const option of prompt.options.slice(0, 2)) await workbook.getByText(option).click();
        await expect(ticks.nth(0)).toBeChecked();
        await expect(ticks.nth(1)).toBeChecked();
        await page.keyboard.press('Space');
        await expect(ticks.nth(1)).not.toBeChecked();
      } else {
        const field = workbook.getByRole('textbox', { name: prompt.prompt });
        await expect(field).toHaveAccessibleDescription(prompt.helper ?? '');
        await expect(field).toHaveCSS('font-size', '16px');
      }
    }
  }
});

test('ticks and ratings are at least 44px high at every size', async ({ page }) => {
  only('laptop');
  for (const size of [...FRAMES, ...MORE_FRAMES]) {
    for (const course of [ANALYTICS, RETAIL]) {
      await openStep(page, WORKBOOK, course, size);
      const heights = await panel(page, 'Workbook').locator('label:has(input)').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
      expect(heights.length).toBeGreaterThanOrEqual(4);
      expect.soft(Math.min(...heights), `${course.id}, ${size.join('x')}`).toBeGreaterThanOrEqual(44);
    }
  }
});

test('a quiz by mouse: each answer shows its word, its color, and the reason', async ({ page }) => {
  only('laptop');
  const right = [true, false, true, true, false];
  await openStep(page, QUIZ);
  for (const [index, { question: text, options: choices, correctIndex, explanation }] of ANALYTICS.lesson.quiz.entries()) {
    const picked = answersFor(ANALYTICS, right)[index]!;
    await expect(question(page)).toHaveText(text);
    await expect(quiz(page).getByText(`Question ${index + 1} of 5`, { exact: true })).toBeVisible();
    await expect(quiz(page).getByRole('radiogroup')).toHaveAccessibleName(text);
    for (const [i, choice] of choices.entries()) {
      await expect(options(page).nth(i)).toHaveAccessibleName(choice);
      await expect(optionCards(page).nth(i)).toContainText(LETTERS[i]!);
    }
    await expect(result(page)).toHaveText('');
    await expect(submit(page)).toBeDisabled();
    await optionCards(page).nth((picked + 2) % 4).click();
    await optionCards(page).nth(picked).click();
    await expect(options(page).nth(picked)).toBeChecked();
    await submit(page).click();

    await expect(result(page)).toContainText(right[index] ? 'Correct' : 'Not quite');
    await expect(result(page)).toContainText(explanation);
    for (const option of await options(page).all()) await expect(option).toBeDisabled();
    await expect(options(page).nth(correctIndex)).toHaveAccessibleName(new RegExp(`Correct answer$`));
    await expect(optionCards(page).nth(correctIndex)).toHaveCSS('border-top-color', MINT);
    if (!right[index]) {
      await expect(options(page).nth(picked)).toHaveAccessibleName(new RegExp(`Your answer$`));
      await expect(optionCards(page).nth(picked)).toHaveCSS('border-top-color', WRONG);
    }
    await expect(goOn(page)).toHaveText(index === 4 ? 'See your score' : 'Next question');
    await look(page);
    await goOn(page).click();
  }
  await expect(question(page).first()).toContainText('3 of 5 correct');
});

test('a quiz by keyboard only: arrows choose, Enter submits, and the focus goes to the next question', async ({ page }) => {
  only('laptop');
  await openDemo(page);
  await openLesson(page, RETAIL);
  await steps(page).nth(QUIZ).press('Enter');
  for (const [index, { question: text, correctIndex }] of RETAIL.lesson.quiz.entries()) {
    if (index > 0) await expect(question(page)).toBeFocused();
    await expect(question(page)).toHaveText(text);
    await page.keyboard.press('Tab');
    await expect(options(page).first()).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(submit(page)).toBeDisabled();
    await page.keyboard.press('Space');
    for (let i = 0; i < correctIndex; i += 1) await page.keyboard.press('ArrowDown');
    await expect(options(page).nth(correctIndex)).toBeChecked();
    await page.keyboard.press('Enter');
    await expect(result(page)).toContainText('Correct');
    await expect(goOn(page)).toBeFocused();
    await look(page);
    await page.keyboard.press('Enter');
  }
  await expect(question(page).first()).toBeFocused();
  await expect(question(page).first()).toHaveText(/Mastered\s*5 of 5 correct/);
  await page.keyboard.press('Tab');
  await expect(tryAgain(page)).toBeFocused();
  await look(page);
  await page.keyboard.press('Enter');
  await expect(question(page)).toBeFocused();
  await expect(question(page)).toHaveText(RETAIL.lesson.quiz[0]!.question);
});

test('each result is announced once, and names the right answer', async ({ page }) => {
  only('laptop');
  await openStep(page, QUIZ);
  const picks = answersFor(ANALYTICS, [true, false, true, true, true]);
  await result(page).evaluate((el) => {
    const said: string[] = [];
    Object.assign(window, { said });
    new MutationObserver(() => el.textContent && said.push(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true });
  });
  for (const [index, option] of picks.entries()) {
    const { explanation, options: choices, correctIndex } = ANALYTICS.lesson.quiz[index]!;
    await expect(submit(page)).toHaveAccessibleDescription('');
    await answer(page, option);
    await expect(goOn(page)).toHaveAccessibleDescription(
      index === 1 ? `Not quite Correct answer: ${choices[correctIndex]} ${explanation}` : `Correct ${explanation}`,
    );
    if (index < 4) await goOn(page).click();
  }
  const said = await page.evaluate(() => (window as unknown as { said: string[] }).said);
  expect(said).toHaveLength(5);
  for (const [index, { explanation, options: choices, correctIndex }] of ANALYTICS.lesson.quiz.entries()) {
    expect(said[index]).toContain(explanation);
    expect(said[index]!.includes(`Correct answer: ${choices[correctIndex]}`)).toBe(index === 1);
  }
  await expect(quiz(page).locator('[aria-live], [role="status"], [role="alert"]')).toHaveCount(1);
});

test('a double press never skips a question or the score', async ({ page }) => {
  only('laptop');
  for (const size of [[1038, 720], [278, 480]] as const) {
    const label = size.join('x');
    await openStep(page, QUIZ, ANALYTICS, size);
    for (const [index, { question: text }] of ANALYTICS.lesson.quiz.entries()) {
      await expect.soft(question(page), label).toHaveText(text);
      await optionCards(page).first().click();
      const { width, height } = await box(submit(page));
      if (index % 2) {
        await submit(page).focus();
        await page.keyboard.press('Enter');
        await page.keyboard.press('Enter');
      } else {
        await submit(page).dblclick({ position: { x: width - 24, y: height / 2 } });
      }
      await expect.soft(goOn(page), `question ${index + 1}, ${label}`).toBeVisible();
      await expect.soft(result(page), `question ${index + 1}, ${label}`).not.toHaveText('');
      await look(page);
      const button = await box(goOn(page));
      await goOn(page).dblclick({ position: { x: button.width - 24, y: button.height / 2 } });
    }
    await expect.soft(question(page).first(), label).toContainText('of 5 correct');
  }
});

test('a double tap never skips the reason for an answer', async ({ page }) => {
  only('phone');
  for (const size of [[278, 480], [348, 675]] as const) {
    await openStep(page, QUIZ, ANALYTICS, size);
    await optionCards(page).first().tap();
    const { right, top, height } = await box(submit(page));
    await page.touchscreen.tap(right - 24, top + height / 2);
    await page.touchscreen.tap(right - 24, top + height / 2);
    await look(page);
    await expect.soft(question(page), size.join('x')).toHaveText(ANALYTICS.lesson.quiz[0]!.question);
    await expect.soft(result(page), size.join('x')).toContainText('Not quite');
  }
});

test('a double tap on "Try again" picks nothing in the new quiz', async ({ page }) => {
  only('phone');
  test.setTimeout(60_000);
  for (const size of [[278, 480], [348, 675], [388, 675]] as const) {
    const label = size.join('x');
    await openStep(page, QUIZ, ANALYTICS, size);
    await takeQuiz(page, ANALYTICS, [true, true, true, true, true]);
    await look(page);
    const { left, top, width, height } = await box(tryAgain(page));
    await page.touchscreen.tap(left + width / 2, top + height / 2);
    await page.touchscreen.tap(left + width / 2, top + height / 2);
    await expect.soft(question(page), label).toHaveText(ANALYTICS.lesson.quiz[0]!.question);
    await look(page);
    for (const option of await options(page).all()) await expect.soft(option, label).not.toBeChecked();
    await expect.soft(submit(page), label).toBeDisabled();
    await optionCards(page).first().tap();
    await expect.soft(options(page).first(), label).toBeChecked();
  }
});

test('a held Enter key goes one step only', async ({ page }) => {
  only('laptop');
  await openStep(page, QUIZ);
  const hold = async () => {
    await page.keyboard.down('Enter');
    await look(page);
    for (let repeat = 0; repeat < 4; repeat += 1) await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
  };
  await options(page).first().focus();
  await page.keyboard.press('Space');
  await hold();
  await expect(goOn(page)).toBeFocused();
  await expect(question(page)).toHaveText(ANALYTICS.lesson.quiz[0]!.question);
  await look(page);
  await hold();
  await expect(question(page)).toHaveText(ANALYTICS.lesson.quiz[1]!.question);
  await expect(submit(page)).toBeDisabled();
});

test('the score has its word, and the review has every answer in order', async ({ page }) => {
  only('laptop');
  test.setTimeout(60_000);
  const rounds = [
    { right: [true, true, true, true, false], band: 'Mastered', score: '4 of 5 correct (80%)' },
    { right: [true, false, true, false, true], band: 'Solid', score: '3 of 5 correct (60%)' },
    { right: [false, false, true, false, true], band: 'Needs review', score: '2 of 5 correct (40%)' },
  ];
  await openStep(page, QUIZ, COMPLIANCE);
  for (const { right, band, score } of rounds) {
    await takeQuiz(page, COMPLIANCE, right);
    await expect(question(page)).toHaveText([new RegExp(`^${band}\\s*${score.replace(/[()]/g, '\\$&')}$`), 'Every answer, in order.']);
    await expect(question(page).first()).toBeFocused();
    const items = quiz(page).getByRole('listitem');
    await expect(items).toHaveCount(5);
    for (const [index, { question: text, options: choices, correctIndex, explanation }] of COMPLIANCE.lesson.quiz.entries()) {
      const item = items.nth(index);
      const picked = answersFor(COMPLIANCE, right)[index]!;
      await expect(item.getByRole('heading', { level: 3 })).toHaveText(text);
      await expect(item).toContainText(explanation);
      await expect(item.getByRole('term')).toHaveText(right[index] ? ['Your answer'] : ['Your answer', 'Correct answer']);
      await expect(item.getByRole('definition')).toHaveText(right[index] ? [choices[picked]!] : [choices[picked]!, choices[correctIndex]!]);
      await expect(item.getByText(right[index] ? 'Correct' : 'Not quite', { exact: true })).toBeAttached();
    }
    await tryAgain(page).click();
    await expect(question(page)).toHaveText([COMPLIANCE.lesson.quiz[0]!.question]);
    await expect(result(page)).toHaveText('');
    await expect(submit(page)).toBeDisabled();
    for (const option of await options(page).all()) await expect(option).not.toBeChecked();
  }
});

test('the score leads to the next course, and home after the last one', async ({ page }) => {
  only('laptop');
  test.setTimeout(60_000);
  await openDemo(page);
  await card(page, ANALYTICS).click();
  for (const [index, course] of courses.entries()) {
    await expectView(page, course.title);
    await start(page).click();
    await steps(page).nth(QUIZ).click();
    await takeQuiz(page, course, [true, true, true, true, true]);
    const after = courses[index + 1];
    await expect(next(page)).toHaveText(after ? `Next course: ${after.title}` : 'Back to all courses');
    await look(page);
    await next(page).press('Enter');
  }
  await expect(card(page, ANALYTICS)).toBeVisible();
  await expect(h1(page)).toBeFocused();
});

test('answers stay while a visitor opens other steps and other courses', async ({ page }) => {
  only('laptop');
  const leaveAndReturn = async (step: number) => {
    for (const index of [0, 1, 2, 3]) await steps(page).nth(index).click();
    await back(page).press('Enter');
    await back(page).press('Enter');
    await openLesson(page, RETAIL);
    await back(page).press('Enter');
    await back(page).press('Enter');
    await openLesson(page);
    await steps(page).nth(step).click();
  };
  await openStep(page, WORKBOOK);
  const workbook = panel(page, 'Workbook');
  await workbook.getByText('4', { exact: true }).click();
  await workbook.getByRole('textbox').fill('Dana checks on Monday');
  await leaveAndReturn(WORKBOOK);
  await expect(workbook.getByRole('radio', { name: '4' })).toBeChecked();
  await expect(workbook.getByRole('textbox')).toHaveValue('Dana checks on Monday');

  await steps(page).nth(QUIZ).click();
  await answer(page, 3);
  await goOn(page).click();
  await optionCards(page).nth(1).click();
  await leaveAndReturn(QUIZ);
  await expect(question(page)).toHaveText(ANALYTICS.lesson.quiz[1]!.question);
  await expect(options(page).nth(1)).toBeChecked();
  await submit(page).click();
  await leaveAndReturn(QUIZ);
  await expect(result(page)).toContainText('Not quite');
  await expect(goOn(page)).toBeVisible();
});

const LONG = 'A line that goes on for as long as the longest one in the real course does, with a few clauses, some of them short, others not, so that a small frame has to break it again and again before it comes to its end, which is right here, now.';

async function expectSoundAtTop(page: Page, label: string): Promise<void> {
  const at = await page.evaluate(() => scrollY);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expectSound(page, label);
  await page.evaluate((top) => window.scrollTo(0, top), at);
}

for (const [name, sizes] of [['the usual frames', FRAMES], ['every other frame', MORE_FRAMES]] as const) {
  test(`long questions in ${name}: the result shows after Submit, and the next question from its top`, async ({ page }) => {
    only('laptop');
    test.setTimeout(90_000);
    expect(LONG.length).toBeGreaterThanOrEqual(230);
    for (const size of sizes) {
      const label = size.join('x');
      await openStep(page, QUIZ, ANALYTICS, size);
      for (const index of [0, 1]) {
        const at = `question ${index + 1}, ${label}`;
        await expectBetweenRows(page, 'top', at);
        if (index === 1) {
          await question(page).evaluate((el, text) => (el.textContent = text), LONG);
          for (const text of await quiz(page).getByTestId('option-text').all()) await text.evaluate((el, long) => (el.firstChild!.textContent = long), LONG);
        }
        await expect.soft(submit(page), at).toBeInViewport({ ratio: 1 });
        await expectSoundAtTop(page, at);
        await options(page).nth(3).focus();
        const free = await freeSpace(page);
        const last = await box(optionCards(page).nth(3));
        if (last.height < free.bottom - free.top) {
          expect.soft(last.top, `last option, ${at}`).toBeGreaterThanOrEqual(free.top - 1);
          expect.soft(last.bottom, `last option, ${at}`).toBeLessThanOrEqual(free.bottom + 1);
        }
        await options(page).nth(3).press('Space');
        await submit(page).click();
        await expectBetweenRows(page, 'result', at);
        await expect.soft(goOn(page), at).toBeInViewport({ ratio: 1 });
        await look(page);
        await expectSoundAtTop(page, `result, ${at}`);
        await goOn(page).click();
      }
      for (const option of [0, 0, 0]) {
        await answer(page, option);
        await goOn(page).click();
      }
      for (const part of [question(page).first(), next(page), tryAgain(page)]) {
        await expect.soft(part, `score, ${label}`).toBeInViewport({ ratio: 1 });
      }
      await expectSoundAtTop(page, `score, ${label}`);
    }
  });
}

async function expectClear(page: Page, button: Locator, label: string): Promise<void> {
  for (const place of ['where the focus came', 'in the middle of the step']) {
    if (place === 'in the middle of the step') {
      await quiz(page).getByText('Planted').evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 100));
    }
    await expect(button, label).toBeFocused();
    const covered = await button.evaluate((el) => {
      const { left, top, width, height } = el.getBoundingClientRect();
      const spots = { top: top + 2, middle: top + height / 2, bottom: top + height - 2 };
      return Object.entries(spots).filter(([, y]) => !el.contains(document.elementFromPoint(left + width / 2, y))).map(([spot]) => spot);
    });
    expect.soft(covered, `covered or off screen: ${label}, ${place}`).toEqual([]);
  }
}

async function expectControlBetweenRows(page: Page, label: string): Promise<void> {
  const control = quiz(page).getByText('Planted');
  for (const edge of ['top', 'bottom'] as const) {
    await control.evaluate((el, side) => {
      const { top, bottom } = el.getBoundingClientRect();
      window.scrollBy(0, side === 'top' ? top : bottom - window.innerHeight);
      (document.activeElement as HTMLElement).blur();
      el.focus();
    }, edge);
    const { top, bottom } = await box(control);
    const free = await freeSpace(page);
    expect(free.bottom, `the button row is on screen, ${label}`).toBeLessThan(await page.evaluate(() => innerHeight));
    expect.soft(top, `below the step row, from the ${edge}, ${label}`).toBeGreaterThanOrEqual(free.top);
    expect.soft(bottom, `above the button row, from the ${edge}, ${label}`).toBeLessThanOrEqual(free.bottom + 1);
  }
}

test('in the quiz, nothing that has the focus is behind the step row or the button row', async ({ page }) => {
  only('laptop');
  for (const size of [[278, 480], [942, 614]] as const) {
    const label = size.join('x');
    await openStep(page, QUIZ, ANALYTICS, size);
    await quiz(page).locator('form').evaluate((form) => {
      const control = Object.assign(document.createElement('div'), { textContent: 'Planted', tabIndex: 0 });
      control.style.cssText = 'height: 44px; margin-bottom: 600px';
      form.style.paddingTop = '1500px';
      form.prepend(control);
    });

    await options(page).first().focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('Tab');
    await expectClear(page, submit(page), `Submit answer, ${label}`);
    await expectControlBetweenRows(page, `with Submit answer, ${label}`);

    await options(page).first().press('Enter');
    await expect(result(page)).not.toHaveText('');
    await look(page);
    await expectClear(page, goOn(page), `Next question, ${label}`);
    await expectControlBetweenRows(page, `with Next question, ${label}`);

    await goOn(page).press('Enter');
    for (let left = 4; left > 0; left -= 1) {
      await answer(page, 0);
      await goOn(page).click();
    }
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expectClear(page, next(page), `Next course, ${label}`);
    await expectControlBetweenRows(page, `with Next course, ${label}`);
  }
});

test('an answer never moves the page around the frame', async ({ page }) => {
  only('laptop');
  await page.setViewportSize({ width: 1024, height: 500 });
  const frame = await openHost(page);
  await card(frame, ANALYTICS).press('Enter');
  await start(frame).press('Enter');
  await steps(frame).nth(QUIZ).press('Enter');
  const scrolled = () => page.evaluate(() => scrollY);
  const putBottom = (above: number) =>
    page.locator('.demo-panel iframe:visible').evaluate(
      (el, gap) => window.scrollBy({ top: el.getBoundingClientRect().bottom - innerHeight + gap, behavior: 'instant' }), above,
    );
  for (const [index, above] of [-150, 150].entries()) {
    await options(frame).first().focus();
    await page.keyboard.press('Space');
    await putBottom(above);
    const before = await scrolled();
    await page.keyboard.press('Enter');
    await expect(goOn(frame)).toBeFocused();
    await look(page);
    expect(await scrolled(), `result ${index + 1}`).toBe(before);
    await page.keyboard.press('Enter');
    await expect(question(frame)).toBeFocused();
    expect(await scrolled(), `question ${index + 2}`).toBe(before);
  }
});

test('with reduced motion, the result is in view at once and nothing moves', async ({ page }) => {
  only('laptop');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openStep(page, QUIZ, ANALYTICS, [278, 480]);
  await optionCards(page).first().click();
  const seen = await submit(page).evaluate(async (button) => {
    (button as HTMLElement).click();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const at = scrollY;
    const animations = document.getAnimations().length;
    await new Promise((resolve) => setTimeout(resolve, 300));
    return { moved: scrollY - at, scrolled: at > 0, animations };
  });
  expect(seen).toEqual({ moved: 0, scrolled: true, animations: 0 });
});

test('with text at 200%, no step scrolls sideways', async ({ page }) => {
  only('phone');
  for (const css of ['html { -webkit-text-size-adjust: 200%; text-size-adjust: 200%; }', 'html { font-size: 32px; }']) {
    await openDemo(page, [390, 675]);
    await page.addStyleTag({ content: css });
    const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await openLesson(page);
    for (const index of [TAKEAWAYS, WORKBOOK, QUIZ]) {
      await steps(page).nth(index).click();
      expect.soft(await sideways(), `step ${index + 1}, ${css}`).toBeLessThanOrEqual(0);
    }
    await takeQuiz(page, ANALYTICS, [true, false, true, true, true]);
    expect.soft(await sideways(), `score, ${css}`).toBeLessThanOrEqual(0);
  }
});

test('nothing that a visitor types or picks is stored or sent', async ({ page }) => {
  only('laptop');
  await openDemo(page);
  const sent: string[] = [];
  page.on('request', (request) => {
    const { pathname, search } = new URL(request.url());
    const isOwnFile = request.method() === 'GET' && request.postData() === null && search === '' && pathname.startsWith(DEMO);
    if (!isOwnFile) sent.push(`${request.method()} ${request.url()}`);
  });
  await openLesson(page);
  await steps(page).nth(WORKBOOK).click();
  await panel(page, 'Workbook').getByRole('textbox').fill('Dana checks on Monday');
  await panel(page, 'Workbook').getByText('4', { exact: true }).click();
  for (const index of [QUIZ, WORKBOOK, 0, QUIZ]) await steps(page).nth(index).click();
  await takeQuiz(page, ANALYTICS, [true, true, false, true, true]);
  await back(page).click();
  expect(sent).toEqual([]);
  expect(new URL(page.url()).search).toBe('');
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie])).toEqual([0, 0, '']);
});
