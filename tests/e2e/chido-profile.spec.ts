import type { Page } from '@playwright/test';
import {
  DEVICES,
  FRAME,
  PAULINA,
  blockStorage,
  expect,
  failSaves,
  micLog,
  openDemo,
  openDemoInProject,
  openTab,
  overflow,
  reopen,
  saveProfile,
  screen,
  spokenTexts,
  stallScripts,
  stubSpeech,
  test,
  topicItems,
  watchErrors,
  type Device,
  type Root,
} from './helpers/chido';
import { answerCard, playSession, readFlashcards } from './helpers/chido-lesson';
import {
  DAILY_TEXT,
  STREAK_TEXT,
  alertBanner,
  choice,
  savedDay,
  skipButton,
  statTexts,
  timeField,
  toggle,
  withReminders,
} from './helpers/chido-profile';
import { saveDueWords, startReview } from './helpers/chido-review';
import { openSpeaking } from './helpers/chido-speak';
import { delayScripts, layoutShift } from './layout-shift';

const PANEL = { width: 1038, height: 600 };
const TABS = ['Lessons', 'Scenarios', 'Games', 'Review', 'Profile'] as const;
const SETTLE_MS = 300;
const PREVIEW = '¿Qué onda, cómo estás?';

const onlyDesktop = () => test.skip(test.info().project.name !== 'desktop', 'one width is enough');
const onlyPhone = () => test.skip(test.info().project.name !== 'phone', 'this is about a phone');
const pickDevice = async (page: Page, device: Device) => {
  await page.locator(`.device-switch [data-for="${device}"]`).click();
  await expect(page.locator('html')).toHaveAttribute('data-device', device);
};
const heading = (page: Page) => screen(page).getByRole('heading', { level: 1 });
const settled = (root: Root) => alertBanner(root).evaluate((banner) => Promise.all(banner.getAnimations().map((a) => a.finished)).then(() => {}));
const box = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!;

test.describe('reminders', () => {
  test.beforeEach(onlyDesktop);

  test('a changed time moves the alert, and the clock moves with it', async ({ page }) => {
    const problems = watchErrors(page);
    await openDemo(page);
    await expect(skipButton(page)).toHaveText('Skip to 9:00 AM');
    await openTab(page, 'Profile');
    await timeField(page, 'Daily Reminder').fill('10:30');
    await expect(skipButton(page)).toHaveText('Skip to 10:30 AM');
    await expect(alertBanner(page)).toHaveCount(0);

    await skipButton(page).click();
    await expect(alertBanner(page)).toContainText('CDMX Spanish');
    await expect(alertBanner(page)).toContainText(DAILY_TEXT);
    await expect(page.locator('.status-time')).toContainText('10:30');
    await expect(skipButton(page)).toHaveText('Skip to 8:00 PM');

    await alertBanner(page).evaluate((banner) => banner.classList.add('first'));
    await skipButton(page).click();
    await expect(alertBanner(page)).toHaveCount(1);
    await expect(alertBanner(page)).not.toHaveClass(/first/);
    await expect(alertBanner(page)).toContainText(STREAK_TEXT);
    await expect(skipButton(page)).toHaveText('Skip to 10:30 AM');

    await reopen(page);
    await expect(skipButton(page)).toHaveText('Skip to 10:30 AM');
    await expect(alertBanner(page)).toHaveCount(0);
    expect(problems).toEqual([]);
  });

  test('the switches decide what comes', async ({ page }) => {
    await openDemo(page);
    await openTab(page, 'Profile');
    await toggle(page, 'Daily Reminder').uncheck();
    await expect(timeField(page, 'Daily Reminder')).toHaveCount(0);
    await expect(skipButton(page)).toHaveText('Skip to 8:00 PM');
    await toggle(page, 'Streak at Risk').uncheck();
    await expect(skipButton(page)).toHaveCount(0);
    await expect(page.locator('.desk-bar')).toContainText('No reminder to skip to');
    await expect(screen(page).getByText('To see one arrive')).toHaveCount(0);
    await toggle(page, 'Streak at Risk').check();
    await expect(skipButton(page)).toHaveText('Skip to 8:00 PM');
    await expect(screen(page).getByText('To see one arrive')).toBeVisible();

    await toggle(page, 'Enable Reminders').uncheck();
    await expect(skipButton(page)).toHaveCount(0);
    await expect(toggle(page, 'Daily Reminder')).toBeDisabled();
    await expect(toggle(page, 'Streak at Risk')).toBeDisabled();
    await expect(timeField(page, 'Streak at Risk')).toBeDisabled();
    await toggle(page, 'Enable Reminders').check();
    await expect(toggle(page, 'Daily Reminder')).not.toBeChecked();
    await expect(skipButton(page)).toHaveText('Skip to 8:00 PM');
  });

  test('without a streak, only the daily reminder comes, and Profile says why', async ({ page }) => {
    await openDemo(page);
    const longAgo = await savedDay(page, 9);
    await saveProfile(page, { playedOn: longAgo, streakDays: 6, lessonsDone: 6, xp: 180 });
    await reopen(page);
    await openTab(page, 'Profile');
    expect((await statTexts(page))[0]).toMatch(/^0\s/);
    await expect(screen(page)).toContainText('only when you have a streak');
    await skipButton(page).click();
    await expect(alertBanner(page)).toContainText(DAILY_TEXT);
    await expect(skipButton(page)).toHaveText('Skip to 9:00 AM');
  });

  test('a time that the visitor clears keeps the last one', async ({ page }) => {
    await openDemo(page);
    await openTab(page, 'Profile');
    const field = timeField(page, 'Daily Reminder');
    await field.fill('');
    await expect(skipButton(page)).toHaveText('Skip to 9:00 AM');
    await field.blur();
    await expect(field).toHaveValue('09:00');
  });

  test('a changed time on a return visit moves nothing in the page', async ({ page }) => {
    await saveProfile(page, withReminders({ daily: { isOn: true, time: '10:45' } }));
    await delayScripts(page);
    await openDemo(page);
    await expect(skipButton(page)).toHaveText('Skip to 10:45 AM');
    expect(await layoutShift(page)).toBe(0);
  });
});

test.describe('the alert', () => {
  test.beforeEach(onlyDesktop);

  test('arrives where each device shows alerts, and stays through a switch of device', async ({ page }) => {
    await page.setViewportSize(PANEL);
    await openDemo(page);
    await skipButton(page).click();
    const place = async () => {
      const [banner, device, skip] = [await box(page, '[data-alert]'), await box(page, '.device'), await box(page, '.desk-bar .skip-to')];
      expect(banner.x).toBeGreaterThanOrEqual(0);
      expect(banner.x + banner.width).toBeLessThanOrEqual(PANEL.width);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      return {
        fromTop: banner.y - device.y,
        fromCenter: Math.abs(banner.x + banner.width / 2 - (device.x + device.width / 2)),
        fromRight: device.x + device.width - (banner.x + banner.width),
        toSkip: banner.y - (skip.y + skip.height),
        isInside: banner.x > device.x && banner.x + banner.width < device.x + device.width,
      };
    };
    await settled(page);
    const onPhone = await place();
    expect(onPhone).toMatchObject({ isInside: true });
    expect(onPhone.fromTop).toBeLessThan(60);
    expect(onPhone.fromCenter).toBeLessThan(1);

    await pickDevice(page, 'ipad');
    await expect(alertBanner(page)).toContainText(DAILY_TEXT);
    const onPad = await place();
    expect(onPad).toMatchObject({ isInside: true });
    expect(onPad.fromTop).toBeLessThan(60);
    expect(onPad.fromCenter).toBeLessThan(1);

    await pickDevice(page, 'mac');
    await expect(alertBanner(page)).toHaveCount(1);
    const onMac = await place();
    expect(onMac.fromTop).toBeLessThan(20);
    expect(onMac.fromRight).toBeLessThan(20);
    expect(onMac.fromCenter).toBeGreaterThan(150);
    expect(onMac.toSkip, 'the round close button stays clear of “Skip to”').toBeGreaterThan(9);

    await page.keyboard.press('Escape');
    await expect(alertBanner(page)).toHaveCount(0);
    await expect(page.getByRole('radio', { name: 'Mac' })).toBeFocused();
  });

  for (const device of DEVICES) {
    test(`takes the focus and gives it back: ${device}`, async ({ page }) => {
      await saveProfile(page, { device });
      await openDemo(page);
      await openTab(page, 'Review');
      const theAlert = alertBanner(page).getByRole('button', { name: DAILY_TEXT });

      await skipButton(page).press('Enter');
      await expect(theAlert).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(alertBanner(page)).toHaveCount(0);
      await expect(skipButton(page)).toBeFocused();

      await skipButton(page).press('Enter');
      await expect(alertBanner(page).getByRole('button', { name: STREAK_TEXT })).toBeFocused();
      await page.getByRole('button', { name: 'Dismiss' }).click();
      await expect(alertBanner(page)).toHaveCount(0);
      await expect(skipButton(page)).toBeFocused();
      await expect(page.getByRole('tab', { name: 'Review' })).toHaveAttribute('aria-selected', 'true');

      await skipButton(page).press('Enter');
      await expect(theAlert).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(alertBanner(page)).toHaveCount(0);
      await expect(page.getByRole('tab', { name: 'Lessons' })).toHaveAttribute('aria-selected', 'true');
      await expect(screen(page)).toBeFocused();
    });
  }

  test('leaves when the focus goes into the app, so the focus is never behind it', async ({ page }) => {
    await openDemo(page);
    await skipButton(page).press('Enter');
    await expect(alertBanner(page).getByRole('button', { name: DAILY_TEXT })).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(alertBanner(page)).toHaveCount(0);
    expect(await page.evaluate(() => document.activeElement?.closest('.glass') !== null)).toBe(true);

    await skipButton(page).click();
    await expect(alertBanner(page)).toHaveCount(1);
    await page.locator('button[data-topic="food-and-drink"]').click();
    await expect(alertBanner(page)).toHaveCount(0);
    await expect(screen(page).locator('[data-exercise]')).toBeVisible();
  });

  test('leaves on a click in the app, and the focus stays on what was clicked', async ({ page }) => {
    await openDemo(page);
    await openTab(page, 'Profile');
    await skipButton(page).click();
    await expect(alertBanner(page).getByRole('button', { name: DAILY_TEXT })).toBeFocused();
    await toggle(page, 'Enable Reminders').click();
    await expect(alertBanner(page)).toHaveCount(0);
    await expect(toggle(page, 'Enable Reminders')).toBeFocused();
    await expect(toggle(page, 'Enable Reminders')).not.toBeChecked();
  });

  test('stays when the app moves the focus by itself, and gives the focus to that place afterwards', async ({ page }) => {
    await openDemo(page);
    await skipButton(page).click();
    await expect(alertBanner(page)).toHaveCount(1);
    await page.keyboard.press('Escape');
    await page.waitForLoadState('networkidle');
    const release = await stallScripts(page);
    await page.locator('button[data-topic="food-and-drink"]').click();
    await skipButton(page).click();
    const theAlert = alertBanner(page).getByRole('button', { name: STREAK_TEXT });
    await expect(theAlert).toBeFocused();
    await release();
    await expect(screen(page).locator('[data-exercise]')).toBeVisible();
    await page.waitForTimeout(SETTLE_MS);
    await expect(alertBanner(page)).toHaveCount(1);
    await expect(theAlert).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(alertBanner(page)).toHaveCount(0);
    expect(await page.evaluate(() => document.activeElement?.closest('.session') !== null)).toBe(true);
  });

  test('stays while the microphone listens, and through its result', async ({ page }) => {
    await openSpeaking(page, { hears: 'qué onda' }, { showsOutcome: true });
    await skipButton(page).click();
    await expect(alertBanner(page)).toHaveCount(1);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Use my microphone' }).click();
    await expect.poll(async () => (await micLog(page)).on).toBe(1);
    await skipButton(page).click();
    const theAlert = alertBanner(page).getByRole('button', { name: STREAK_TEXT });
    await expect(theAlert).toBeFocused();
    await expect(screen(page)).toContainText('Got It!');
    await page.waitForTimeout(SETTLE_MS);
    await expect(theAlert).toBeFocused();
    expect(await micLog(page)).toEqual({ asked: 1, on: 0 });
    await page.getByRole('button', { name: 'Dismiss' }).click();
    expect(await page.evaluate(() => document.activeElement?.textContent)).toContain('Got It!');
  });

  test('a double-click on “Skip to” is one skip', async ({ page }) => {
    await openDemo(page);
    await skipButton(page).click();
    await expect(alertBanner(page)).toHaveCount(1);
    await page.keyboard.press('Escape');
    await skipButton(page).dblclick();
    await expect(alertBanner(page)).toContainText(STREAK_TEXT);
    await expect(page.locator('.status-time')).toContainText('8:00');
  });

  test('after a resize to a phone’s width, dismissing it keeps the focus in the app', async ({ page }) => {
    await openDemo(page);
    await skipButton(page).click();
    await expect(alertBanner(page)).toHaveCount(1);
    await page.setViewportSize({ width: 390, height: 700 });
    await page.getByRole('button', { name: 'Dismiss' }).click();
    await expect(alertBanner(page)).toHaveCount(0);
    await expect(screen(page)).toBeFocused();
  });

  test('that cannot load says so, and a second try brings it', async ({ page }) => {
    await openDemo(page);
    await page.waitForLoadState('networkidle');
    await page.route('**/_astro/*.js', (route) => route.abort());
    await skipButton(page).click();
    const retry = page.getByRole('button', { name: 'Didn’t load. Try again' });
    await expect(retry).toBeFocused();
    await expect(page.locator('.status-time')).toContainText('8:52');
    await page.unroute('**/_astro/*.js');
    await retry.click();
    await expect(alertBanner(page)).toContainText(DAILY_TEXT);
    await expect(skipButton(page)).toHaveText('Skip to 8:00 PM');
  });

  test('in the middle of a lesson costs nothing: opening it goes back to the same card', async ({ page }) => {
    const problems = watchErrors(page);
    await stubSpeech(page, PAULINA);
    await openDemo(page);
    await page.locator('button[data-topic="cdmx-slang"]').click();
    await readFlashcards(page);
    await answerCard(page, () => true);
    await openTab(page, 'Profile');
    await skipButton(page).click();
    await alertBanner(page).getByRole('button', { name: DAILY_TEXT }).click();
    await expect(page.getByRole('progressbar', { name: 'Lesson progress' })).toHaveAttribute('aria-valuenow', '5');
    await expect(screen(page).locator('[data-feedback]')).toContainText('Not quite');
    expect(problems).toEqual([]);
  });

  for (const device of DEVICES) {
    test(`slides in without a scrollbar, and never over “Skip to”: ${device}`, async ({ page }) => {
      await page.setViewportSize({ width: 640, height: 600 });
      await saveProfile(page, { device });
      await openDemo(page);
      const before = await box(page, '.device');
      await skipButton(page).click();
      await alertBanner(page).evaluate((banner) => {
        for (const animation of banner.getAnimations()) {
          animation.pause();
          animation.currentTime = 0;
        }
      });
      expect(await alertBanner(page).evaluate((banner) => banner.getAnimations().length)).toBe(1);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      expect(await box(page, '.device')).toEqual(before);
      const bar = await box(page, '.desk-bar');
      expect((await box(page, '[data-alert]')).y).toBeGreaterThanOrEqual(bar.y + bar.height - 8);
    });
  }

  test('with reduced motion, it does not slide', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openDemo(page);
    await skipButton(page).click();
    expect(await alertBanner(page).evaluate((el) => el.getAnimations().length)).toBe(0);
  });
});

test.describe('on a phone', () => {
  test.beforeEach(onlyPhone);

  test('“Skip to” is in Profile, and the alert drops from the top', async ({ page }) => {
    const frame = await openDemoInProject(page);
    await expect(skipButton(frame)).toHaveCount(0);
    await openTab(frame, 'Profile');
    await skipButton(frame).click();
    await settled(frame);
    const [banner, app] = [(await alertBanner(frame).boundingBox())!, (await frame.locator('.glass').boundingBox())!];
    expect(banner.width).toBeGreaterThan(app.width * 0.9);
    expect(banner.x).toBeGreaterThanOrEqual(app.x);
    const close = (await frame.getByRole('button', { name: 'Dismiss' }).boundingBox())!;
    expect(Math.min(close.width, close.height)).toBeGreaterThanOrEqual(44);
    await frame.getByRole('button', { name: 'Dismiss' }).click();
    await expect(alertBanner(frame)).toHaveCount(0);
    await expect(skipButton(frame)).toBeFocused();
    await expect(skipButton(frame)).toHaveText('Skip to 8:00 PM');

    await skipButton(frame).click();
    await alertBanner(frame).getByRole('button', { name: STREAK_TEXT }).click();
    await expect(frame.getByRole('tab', { name: 'Lessons' })).toHaveAttribute('aria-selected', 'true');
    await expect(screen(frame)).toBeFocused();
  });

  for (const reducedMotion of ['reduce', 'no-preference'] as const) {
    test(`the alert stays in view without scrolling the project page: motion ${reducedMotion}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
      await page.setViewportSize({ width: 390, height: 664 });
      const frame = await openDemoInProject(page);
      await openTab(frame, 'Profile');
      await screen(frame).evaluate((panel) => panel.scrollTo(0, panel.scrollHeight));
      await page.locator(FRAME).evaluate((iframe) => window.scrollBy(0, iframe.getBoundingClientRect().top + 120));
      expect((await frame.locator('.glass').boundingBox())!.y).toBeLessThan(-80);
      await expect(skipButton(frame)).toBeInViewport();
      const before = await page.evaluate(() => window.scrollY);
      await skipButton(frame).evaluate((button: HTMLElement) => button.click());
      await expect(alertBanner(frame).getByRole('button', { name: DAILY_TEXT })).toBeFocused();
      await settled(frame);
      expect(await page.evaluate(() => window.scrollY)).toBe(before);
      const banner = (await alertBanner(frame).boundingBox())!;
      expect(banner.y).toBeGreaterThanOrEqual(0);
      expect(banner.y + banner.height).toBeLessThan(664);
      await page.keyboard.press('Escape');
      await expect(skipButton(frame)).toBeFocused();
      expect(await page.evaluate(() => window.scrollY)).toBe(before);
    });
  }

  test('“Skip to” waits for Profile, so nothing pushes it down', async ({ page }) => {
    await openDemo(page);
    await page.waitForLoadState('networkidle');
    const release = await stallScripts(page);
    await page.getByRole('tab', { name: 'Profile' }).click();
    await expect(screen(page)).toContainText('Loading');
    await expect(skipButton(page)).toHaveCount(0);
    await release();
    await expect(skipButton(page)).toBeVisible();
  });
});

test.describe('settings', () => {
  test.beforeEach(onlyDesktop);

  test('the speed changes the voice, in the preview and in a lesson, and it is saved', async ({ page }) => {
    await stubSpeech(page, PAULINA);
    await openDemo(page);
    await openTab(page, 'Profile');
    await expect(choice(page, 'Normal')).toBeChecked();
    const preview = page.getByRole('button', { name: 'Preview Speed' });
    for (const [name, rate] of [['Slow', 0.75], ['Fast', 1.25], ['Normal', 1]] as const) {
      await choice(page, name).check();
      await preview.click();
      await expect.poll(async () => (await spokenTexts(page)).at(-1)).toMatchObject({ text: PREVIEW, lang: 'es-MX', rate });
    }
    const rings = await screen(page).locator('.segments label').evaluateAll((labels) => labels.map((label) => getComputedStyle(label).boxShadow));
    expect(rings).toEqual(['none', 'rgb(163, 58, 5) 0px 0px 0px 2px inset', 'none']);
    await choice(page, 'Normal').press('ArrowLeft');
    await expect(choice(page, 'Slow')).toBeChecked();
    await reopen(page);
    await page.locator('button[data-topic="cdmx-slang"]').click();
    await page.getByRole('button', { name: 'Play the Spanish' }).click();
    await expect.poll(async () => (await spokenTexts(page)).at(-1)?.rate).toBe(0.75);
  });

  test('without a Mexican voice, there is no preview, and Profile says so', async ({ page }) => {
    await stubSpeech(page, 'none');
    await openDemo(page);
    await openTab(page, 'Profile');
    await expect(page.getByRole('button', { name: 'Preview Speed' })).toHaveCount(0);
    await expect(screen(page)).toContainText('No Mexican Spanish voice in this browser');
  });

  test('a preview that does not play says so, and stays there to try again', async ({ page }) => {
    await stubSpeech(page, PAULINA, 'blocked');
    await openDemo(page);
    await openTab(page, 'Profile');
    await page.getByRole('button', { name: 'Preview Speed' }).click();
    await expect(screen(page)).toContainText('The sound didn’t play.');
    await expect(page.getByRole('button', { name: 'Preview Speed' })).toBeFocused();
  });

  test('the four themes change every tab, and the choice is saved', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await saveDueWords(page, topicItems('food-and-drink').slice(0, 1));
    await openDemo(page);
    const colors = () =>
      page.evaluate(() => {
        const panel = document.querySelector('.tab-panel:not([hidden])')!;
        const color = (selector: string, property: 'color' | 'backgroundColor') => {
          const element = panel.querySelector(selector);
          return element && getComputedStyle(element)[property];
        };
        return [
          getComputedStyle(panel.closest('.glass')!).backgroundColor,
          color('h1', 'color'),
          color('.card, .grid-card, .group', 'backgroundColor'),
        ];
      });
    const expected = {
      'Forest Dark': ['rgb(0, 0, 0)', 'rgb(255, 255, 255)', 'rgb(28, 28, 30)'],
      'Verde Light': ['rgb(242, 242, 247)', 'rgb(12, 17, 20)', 'rgb(255, 255, 255)'],
      System: ['rgb(0, 0, 0)', 'rgb(255, 255, 255)', 'rgb(28, 28, 30)'],
      'Chido Guey': ['rgb(184, 220, 240)', 'rgb(12, 17, 20)', 'rgba(255, 255, 255, 0.85)'],
    };
    for (const [theme, wanted] of Object.entries(expected)) {
      await openTab(page, 'Profile');
      await choice(page, theme).check();
      for (const name of TABS) {
        await openTab(page, name);
        expect(await colors(), `${theme}, ${name}`).toEqual(wanted);
      }
    }
    await openTab(page, 'Profile');
    await choice(page, 'System').check();
    await page.emulateMedia({ colorScheme: 'light' });
    expect(await colors()).toEqual(expected['Verde Light']);
    await reopen(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'system');
  });
});

test.describe('progress', () => {
  test.beforeEach(onlyDesktop);

  test('starts as a labeled sample', async ({ page }) => {
    await openDemo(page);
    await openTab(page, 'Profile');
    await expect(screen(page).locator('[data-sample]')).toBeVisible();
    expect(await statTexts(page)).toEqual(['3\nCurrent Streak', '3\nLessons Done', '12\nWords Learned']);
    await expect(screen(page).locator('[data-level]')).toContainText('Turista');
    await expect(screen(page).locator('[data-level]')).toContainText('817 XP to next level');
  });

  test.describe('after a run', () => {
    test('the sample gives way to the visitor’s own numbers, even after a lesson that is not passed', async ({ page }) => {
      await stubSpeech(page, 'none');
      await openDemo(page);
      await page.locator('button[data-topic="food-and-drink"]').click();
      await playSession(page, { miss: 'all' });
      await openTab(page, 'Profile');
      await expect(screen(page).locator('[data-sample]')).toHaveCount(0);
      expect(await statTexts(page)).toEqual(['1\nCurrent Streak', '1\nLessons Done', '0\nWords Learned']);
      await expect(screen(page).getByText('0 XP', { exact: true })).toBeVisible();
    });

    test('a review on the next day adds a day to the streak, and 10 XP', async ({ page }) => {
      await stubSpeech(page, 'none');
      await openDemo(page);
      await saveProfile(page, { playedOn: await savedDay(page, 1), streakDays: 4, lessonsDone: 2, xp: 60 });
      await saveDueWords(page, topicItems('food-and-drink').slice(0, 1));
      await reopen(page);
      await openTab(page, 'Profile');
      expect((await statTexts(page))[0]).toBe('4\nCurrent Streak');
      await startReview(page);
      await playSession(page, { miss: 'none' });
      await openTab(page, 'Profile');
      expect((await statTexts(page))[0]).toBe('5\nCurrent Streak');
      await expect(screen(page).getByText('70 XP', { exact: true })).toBeVisible();
    });
  });

  test('Review offers a reset for progress alone, with nothing in the queue', async ({ page }) => {
    await openDemo(page);
    await openTab(page, 'Review');
    await expect(page.getByRole('button', { name: 'Reset demo' })).toHaveCount(0);
    await saveProfile(page, { playedOn: await savedDay(page), streakDays: 1, xp: 3 });
    await reopen(page);
    await openTab(page, 'Review');
    await page.getByRole('button', { name: 'Reset demo' }).click();
    await expect(heading(page)).toBeFocused();
    await expect(page.getByRole('button', { name: 'Reset demo' })).toHaveCount(0);
    await openTab(page, 'Profile');
    await expect(screen(page).locator('[data-sample]')).toBeVisible();
  });

  test('a reset in Review starts the progress over, and keeps the settings', async ({ page }) => {
    await openDemo(page);
    const today = await savedDay(page);
    await saveProfile(page, { theme: 'verde-light', playedOn: today, streakDays: 5, lessonsDone: 4, xp: 130, wordsLearned: ['x'] });
    await saveDueWords(page, topicItems('food-and-drink').slice(0, 1));
    await reopen(page);
    await openTab(page, 'Review');
    await page.getByRole('button', { name: 'Reset demo' }).click();
    await openTab(page, 'Profile');
    await expect(screen(page).locator('[data-sample]')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'verde-light');
  });
});

test.describe('storage', () => {
  test.beforeEach(onlyDesktop);

  for (const [name, breakStorage] of [
    ['blocked', blockStorage],
    ['full', (page: Page) => failSaves(page, 'chido-demo:profile:v1')],
  ] as const) {
    test(`${name}: settings work for this visit, and Profile says so`, async ({ page }) => {
      const problems = watchErrors(page);
      await breakStorage(page);
      await openDemo(page);
      await pickDevice(page, 'ipad');
      await openTab(page, 'Profile');
      await expect(screen(page).locator('[data-storage-notice]')).toContainText('This browser won’t let me save');
      await timeField(page, 'Daily Reminder').fill('11:00');
      await expect(skipButton(page)).toHaveText('Skip to 11:00 AM');
      expect(problems).toEqual([]);
    });
  }

  test('works: Profile shows no notice', async ({ page }) => {
    await openDemo(page);
    await pickDevice(page, 'ipad');
    await openTab(page, 'Profile');
    await expect(heading(page)).toHaveText('Profile');
    await expect(screen(page).locator('[data-storage-notice]')).toHaveCount(0);
  });
});
