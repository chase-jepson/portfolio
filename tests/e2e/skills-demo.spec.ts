import { expect, test, type Page } from '@playwright/test';
import { DOUBLE_PRESS_MS } from '../../src/demos/double-press';
import { delayScripts, layoutShift } from './layout-shift';

const WIDTHS = [320, 360, 390, 430, 768, 861, 1024, 1440];
const MIN_TAP_PX = 44;
const COMMANDS = ['rotate', 'wind-down', 'check-in', 'pause'] as const;
type Command = (typeof COMMANDS)[number];

const panel = (page: Page, id: Command) => page.locator(`#${id}-panel`);
const tab = (page: Page, id: Command) => page.locator(`#${id}[role="tab"]`);
const says = (page: Page, id: Command) => panel(page, id).getByRole('status');
const read = (page: Page) => page.waitForTimeout(DOUBLE_PRESS_MS);
async function press(page: Page, id: Command, name: string) {
  await panel(page, id).getByRole('button', { name, exact: true }).click();
  await read(page);
}
const part = (page: Page, id: Command, name: string) => panel(page, id).locator(`[data-part="${name}"]`).first();

async function open(page: Page, id: Command = 'rotate') {
  await page.goto(`/skills/#${id}`);
  await expect(panel(page, id)).toHaveAttribute('data-ready', '');
}

const WALKS: Record<Command, readonly (readonly string[])[]> = {
  rotate: [
    ['Close the old session', 'Let it finish', 'Close the old session', 'Start over'],
    ['Close the old session', 'Close it anyway', 'Start over'],
  ],
  'wind-down': [['Start a new task', 'Wait for the alarm', 'Let the running task finish', 'Start over']],
  'check-in': [
    ['Decide later', 'Check in again', 'Decide later', 'Start over'],
    ['Leave them out', 'Check in again', 'Start over'],
    ['Decide later', 'Check in again', 'Include them', 'Start over'],
  ],
  pause: [['Move it to 5 PM', 'Ring the 2 PM alarm', 'Ring the 5 PM alarm', 'Start over']],
};
async function pressAny(page: Page, id: Command, name: string) {
  await panel(page, id).locator('button:enabled').filter({ hasText: name }).first().click();
  await read(page);
}

test('four equal tabs name the problem first and the command under it', async ({ page }) => {
  await open(page);
  const tabs = page.getByRole('tab');
  await expect(tabs.locator('b')).toHaveText(['Hand off a project', 'Set a deadline', 'Leave a decision open', 'Reschedule a restart']);
  await expect(tabs.locator('code')).toHaveText(['/rotate', '/wind-down', '/check-in', '/pause']);
  const sizes = await tabs.evaluateAll((all) => all.map((one) => one.getBoundingClientRect()).map(({ width, height }) => [Math.round(width), Math.round(height)]));
  for (const [width, height] of sizes) {
    expect(Math.abs(width! - sizes[0]![0]!)).toBeLessThanOrEqual(1);
    expect(height).toBe(sizes[0]![1]);
  }
  await expect(page.getByText('Scripted replay. Invented project. No AI runs here.')).toBeVisible();
});

test('/rotate warns, and the window still closes when I insist', async ({ page }) => {
  await open(page);
  await press(page, 'rotate', 'Close the old session');
  await expect(says(page, 'rotate')).toContainText('/rotate already told me not to close it.');
  await expect(says(page, 'rotate')).toBeInViewport();
  await press(page, 'rotate', 'Let it finish');
  await expect(says(page, 'rotate')).toContainText('safe to close');
  await press(page, 'rotate', 'Close the old session');
  await expect(panel(page, 'rotate').getByRole('group', { name: 'The old session' }).getByText('Retry uploads')).toBeHidden();

  await press(page, 'rotate', 'Start over');
  await press(page, 'rotate', 'Close the old window');
  await press(page, 'rotate', 'Close the old window');
  await expect(says(page, 'rotate')).toContainText('can only warn me');
  await expect(panel(page, 'rotate').getByRole('group', { name: 'The new session' })).toContainText('Stopped halfway');
});

test('a double click never skips the warning', async ({ page }) => {
  for (const name of ['Close the old window', 'Close the old session']) {
    await page.goto('/');
    await open(page);
    await panel(page, 'rotate').getByRole('button', { name, exact: true }).dblclick();
    await expect(says(page, 'rotate'), name).toContainText('/rotate already told me not to close it.');
    await expect(part(page, 'rotate', 'oldWindow'), name).toHaveAttribute('data-state', 'open');
  }
});

test('a double tap never skips the warning, also when both taps say they are the first, as on an iPhone', async ({ page }) => {
  for (const name of ['Close the old window', 'Close the old session']) {
    await page.goto('/');
    await open(page);
    await panel(page, 'rotate').getByRole('button', { name, exact: true }).evaluate(async (button) => {
      const { x, y, width, height } = button.getBoundingClientRect();
      const at = { clientX: x + width / 2, clientY: y + height / 2 };
      const tap = (target: Element) => target.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1, ...at }));
      tap(button);
      await new Promise((resolve) => setTimeout(resolve, 110));
      tap(button);
    });
    await expect(says(page, 'rotate'), name).toContainText('/rotate already told me not to close it.');
    await expect(part(page, 'rotate', 'oldWindow'), name).toHaveAttribute('data-state', 'open');
  }
});

test('a double click on a button selects no text, and one on a word or in a text field still does', async ({ page }) => {
  await open(page);
  const selected = () => page.evaluate(() => getSelection()!.toString().trim());
  await panel(page, 'rotate').getByRole('button', { name: 'Close the old session', exact: true }).dblclick();
  await expect(says(page, 'rotate')).toContainText('/rotate already told me not to close it.');
  expect(await selected()).toBe('');
  await panel(page, 'rotate').locator('h3').dblclick({ position: { x: 12, y: 12 } });
  expect(await selected()).toMatch(/^\S+$/);
  await panel(page, 'rotate').evaluate((node) => node.insertAdjacentHTML('afterbegin', '<input value="wonderful" aria-label="Try">'));
  const field = page.getByLabel('Try', { exact: true });
  await field.dblclick({ position: { x: 20, y: 10 } });
  await expect(field).toBeFocused();
  expect(await field.evaluate((input: HTMLInputElement) => input.selectionEnd! - input.selectionStart!)).toBe('wonderful'.length);
});

test('the first screen holds the first action, on phones too', async ({ page }) => {
  await page.goto('/skills/');
  const close = panel(page, 'rotate').getByRole('button', { name: 'Close the old window' });
  await expect(close).toBeEnabled();
  await expect(close).toBeInViewport({ ratio: 1 });
  await expect(close).toContainText('Close');
});

test('/wind-down blocks the new task before the late alarm rings', async ({ page }) => {
  await open(page, 'wind-down');
  await press(page, 'wind-down', 'Start a new task');
  await expect(says(page, 'wind-down')).toContainText('Blocked since 4:00 PM.');
  await expect(part(page, 'wind-down', 'alarm')).toContainText('Hasn’t rung');
  await expect(part(page, 'wind-down', 'upload')).toContainText('Running');
  await press(page, 'wind-down', 'Wait for the alarm');
  await expect(part(page, 'wind-down', 'alarm')).toContainText('Rang at 4:20 PM');
  await expect(part(page, 'wind-down', 'captions')).toContainText('Waits for tomorrow');
});

test('/check-in keeps a deferred question open, and the highlighted answer is never taken', async ({ page }) => {
  await open(page, 'check-in');
  await expect(part(page, 'check-in', 'exclude')).toContainText('Recommended');
  await press(page, 'check-in', 'Decide later');
  await press(page, 'check-in', 'Check in again');
  await expect(says(page, 'check-in')).toContainText('Still open');
  await expect(part(page, 'check-in', 'decision')).toContainText('Still open');
  await expect(part(page, 'check-in', 'resize')).toContainText('Done');
  await expect(part(page, 'check-in', 'preview')).toContainText('Waits for my answer');
  await part(page, 'check-in', 'include').click();
  await expect(part(page, 'check-in', 'include')).toHaveAttribute('data-state', 'picked');
  await expect(part(page, 'check-in', 'decision')).toContainText('Decided');
});

test('/check-in: "Decide later" stands with the two answers, once, and the keyboard keeps its place', async ({ page }) => {
  await open(page, 'check-in');
  const later = panel(page, 'check-in').getByRole('button', { name: 'Decide later' });
  await expect(later).toHaveCount(1);
  const question = panel(page, 'check-in').getByRole('group', { name: 'The open question' });
  await expect(question.getByRole('button')).toHaveText([/^Leave them out/, /^Include them/, 'Decide later']);
  for (const press of ['Decide later', 'Check in again', 'Decide later', 'Start over']) {
    await panel(page, 'check-in').getByRole('button', { name: press }).focus();
    await page.keyboard.press('Enter');
    await expect(panel(page, 'check-in').locator('button:focus')).toBeEnabled();
  }
  await expect(says(page, 'check-in')).toContainText('I can still decide later.');
});

test('/check-in dims the answers while they do nothing, and marks what I chose', async ({ page }) => {
  await open(page, 'check-in');
  const opacity = (name: string) => part(page, 'check-in', name).evaluate((one) => getComputedStyle(one).opacity);
  const opacities = async () => [await opacity('exclude'), await opacity('include'), await opacity('later')];
  expect(await opacities()).toEqual(['1', '1', '1']);
  await press(page, 'check-in', 'Decide later');
  expect(await opacities()).toEqual(['0.5', '0.5', '1']);
  await expect(part(page, 'check-in', 'later')).toHaveAttribute('data-state', 'chosen');
  await press(page, 'check-in', 'Check in again');
  expect(await opacities()).toEqual(['1', '1', '1']);
  await part(page, 'check-in', 'include').click();
  expect(await opacities()).toEqual(['0.5', '1', '0.5']);
});

test('a press in the picture brings its answer and the choices into view', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the picture and the answer fit one screen elsewhere');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/skills/');
  await expect(panel(page, 'rotate')).toHaveAttribute('data-ready', '');
  await panel(page, 'rotate').getByRole('button', { name: 'Close the old window' }).tap();
  await expect(says(page, 'rotate')).toBeInViewport({ ratio: 1 });
  for (const name of ['Let it finish', 'Close it anyway']) {
    await expect(panel(page, 'rotate').getByRole('button', { name })).toBeInViewport({ ratio: 1 });
  }
});

test('/pause rejects the old alarm, and only the latest one restarts the work', async ({ page }) => {
  await open(page, 'pause');
  await press(page, 'pause', 'Move it to 5 PM');
  await press(page, 'pause', 'Ring the 2 PM alarm');
  await expect(says(page, 'pause')).toContainText('Rejected.');
  await expect(part(page, 'pause', 'work')).toContainText('Still paused');
  await press(page, 'pause', 'Ring the 5 PM alarm');
  await expect(part(page, 'pause', 'work')).toContainText('Running again');
});

test('the address opens a tab, follows the tab, and never adds to the history', async ({ page }) => {
  await open(page, 'pause');
  await expect(tab(page, 'pause')).toHaveAttribute('aria-selected', 'true');
  await expect(panel(page, 'rotate')).toBeHidden();
  const entries = await page.evaluate(() => history.length);
  const before = await page.evaluate(() => scrollY);
  await tab(page, 'check-in').evaluate((node: HTMLElement) => node.click());
  await expect(page).toHaveURL(/#check-in$/);
  expect(await page.evaluate(() => [history.length, scrollY])).toEqual([entries, before]);
  await page.evaluate(() => void (location.hash = 'wind-down'));
  await expect(panel(page, 'wind-down')).toBeVisible();
  await expect(panel(page, 'check-in')).toBeHidden();
  await page.goto('/');
  await page.goto('/skills/#something-else');
  await expect(panel(page, 'rotate')).toBeVisible();
});

test('a replay’s steps load when its tab opens, and all four stay light', async ({ page }) => {
  const loaded: string[] = [];
  let bytes = 0;
  page.on('response', async (response) => {
    if (!response.url().endsWith('.js')) return;
    loaded.push(response.url());
    bytes += (await response.body()).length;
  });
  await open(page);
  await page.waitForLoadState('networkidle');
  for (const id of COMMANDS.slice(1)) {
    const before = loaded.length;
    await tab(page, id).click();
    await expect(panel(page, id)).toHaveAttribute('data-ready', '');
    expect(loaded.length, id).toBeGreaterThan(before);
  }
  await page.waitForLoadState('networkidle');
  expect(bytes).toBeLessThan(30 * 1024);
});

test('the tabs and a whole replay work from the keyboard, and the focus is never lost', async ({ page }) => {
  await open(page);
  await tab(page, 'rotate').focus();
  await page.keyboard.press('ArrowLeft');
  await expect(tab(page, 'pause')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(tab(page, 'rotate')).toBeFocused();
  await page.keyboard.press('End');
  await expect(tab(page, 'pause')).toBeFocused();
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(tab(page, 'check-in')).toHaveAttribute('aria-selected', 'true');
  await expect(panel(page, 'check-in')).toHaveAttribute('data-ready', '');
  await expect(page.locator('[role="tab"][tabindex="0"]')).toHaveCount(1);

  await page.keyboard.press('Tab');
  await expect(part(page, 'check-in', 'exclude')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(panel(page, 'check-in').getByRole('button', { name: 'Check in again' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(panel(page, 'check-in').getByRole('button', { name: 'Start over' })).toBeFocused();
});

for (const id of COMMANDS) {
  test(`/${id}: no step moves the page or makes it scroll sideways, at any width`, async ({ page }) => {
    test.skip(test.info().project.name !== 'laptop', 'sets its own width');
    test.setTimeout(90_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      await open(page, id);
      const size = () =>
        page.evaluate((name) => {
          const box = (part: string) => document.querySelector(`#${name}-panel ${part}`)!.getBoundingClientRect();
          return {
            picture: box('.picture').height,
            result: box('.result').height,
            empty: Math.round(box('details').top - box('.result').bottom),
            content: document.documentElement.scrollWidth,
          };
        }, id);
      const first = await size();
      expect(first.content, `${width}px`).toBeLessThanOrEqual(width);
      expect(first.empty, `${width}px`).toBe(0);
      for (const names of WALKS[id]) {
        for (const name of names) {
          await pressAny(page, id, name);
          expect(await size(), `"${name}" at ${width}px`).toEqual(first);
          const cut = await panel(page, id).evaluate((node) =>
            [...node.querySelectorAll<HTMLElement>('.picture b, .picture span, .picture dd, .actions button')]
              .filter((one) => one.offsetWidth > 0 && one.scrollWidth > one.clientWidth + 1 && getComputedStyle(one).display !== 'inline')
              .map((one) => one.textContent),
          );
          expect(cut, `cut off after "${name}" at ${width}px`).toEqual([]);
        }
      }
    }
  });
}

for (const id of COMMANDS) {
  test(`opening #${id} shifts nothing while the page loads`, async ({ page }) => {
    await delayScripts(page);
    await open(page, id);
    expect(await layoutShift(page)).toBe(0);
  });
}

const MAX_WORDS = 50;
test('no tab shows more than 50 words beside its scene, at any step', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const words = (id: Command) =>
    page.locator('.skills-demo').evaluate((demo, name) => {
      const shown = [...demo.querySelectorAll<HTMLElement>(`#${name}-panel :is(h3, [data-status], [data-action], summary), .replay`)];
      return shown.map((one) => one.innerText).join(' ').split(/\s+/).filter(Boolean).length;
    }, id);
  for (const id of COMMANDS) {
    await page.goto('/');
    await open(page, id);
    const before = await page.locator('main').evaluate((main, name) => {
      const lead = main.querySelectorAll<HTMLElement>(`h1, .page-intro, [role="tab"], #${name}-panel h3`);
      return [...lead].map((one) => one.innerText).join(' ').split(/\s+/).length;
    }, id);
    expect(before, id).toBeLessThanOrEqual(60);
    await expect(panel(page, id).locator('.stage > *')).toHaveCount(3);
    expect(await words(id), id).toBeLessThanOrEqual(MAX_WORDS);
    for (const name of WALKS[id].flat()) {
      await pressAny(page, id, name);
      expect(await words(id), `${id}, ${name}`).toBeLessThanOrEqual(MAX_WORDS);
    }
  }
});

test('the first scene moves by itself in the first screen, and then stops', async ({ page }) => {
  await page.goto('/skills/', { waitUntil: 'commit' });
  const moving = () =>
    page.evaluate(() =>
      [...(document.querySelector('.skills-demo')?.getAnimations({ subtree: true }) ?? [])]
        .filter((one) => one.playState === 'running')
        .map((one) => (one.effect as KeyframeEffect).target!.getBoundingClientRect())
        .filter(({ top, bottom }) => top >= 0 && bottom <= innerHeight).length,
    );
  await expect.poll(moving).toBeGreaterThan(0);
  const longest = await page.locator('.skills-demo').evaluate((demo) =>
    Math.max(...demo.getAnimations({ subtree: true }).map((one) => Number(one.effect!.getComputedTiming().endTime))),
  );
  expect(longest).toBeLessThanOrEqual(5000);
});

for (const id of COMMANDS.slice(1)) {
  test(`/${id} moves when its tab opens`, async ({ page }) => {
    await open(page);
    await tab(page, id).click();
    const count = () =>
      panel(page, id).evaluate((node) => node.getAnimations({ subtree: true }).filter((one) => one instanceof CSSAnimation).length);
    await expect.poll(count).toBeGreaterThan(0);
  });
}

test('every control is big enough for a thumb', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'tap targets matter on touch screens');
  for (const id of COMMANDS) {
    await page.goto('/');
    await open(page, id);
    if (id === 'rotate') await press(page, id, 'Close the old session');
    for (const control of await page.locator('.skills-demo :is(button, summary):visible').all()) {
      const box = (await control.boundingBox())!;
      const name = await control.innerText();
      expect(box.height, name).toBeGreaterThanOrEqual(MIN_TAP_PX);
      expect(box.width, name).toBeGreaterThanOrEqual(MIN_TAP_PX);
    }
  }
});

test('reduced motion tells the same story without movement', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const id of COMMANDS) {
    await page.goto('/');
    await open(page, id);
    for (const name of WALKS[id][0]!) {
      await pressAny(page, id, name);
      expect(await page.locator('.skills-demo').evaluate((node) => node.getAnimations({ subtree: true }).length)).toBe(0);
    }
  }
});

test('the technical part waits behind "How it works", and names what is real', async ({ page }) => {
  for (const id of COMMANDS) {
    await page.goto('/');
    await open(page, id);
    await expect(panel(page, id).locator('.transcript')).toBeHidden();
    await panel(page, id).getByText('How it works').click();
    await expect(panel(page, id).locator('.transcript')).toBeVisible();
    await expect(panel(page, id).locator('.source')).toContainText(id === 'check-in' ? 'no script' : 'The script output is real');
  }
});

test('changing the tab leaves the rest of the page where it is, even after "How it works" was open', async ({ page }) => {
  await open(page);
  const top = () => page.locator('#tests').evaluate((node) => node.getBoundingClientRect().top + scrollY);
  const first = await top();
  await panel(page, 'rotate').getByText('How it works').click();
  expect(await top()).toBeGreaterThan(first);
  for (const id of COMMANDS.slice(1)) {
    await tab(page, id).click();
    expect(await top(), id).toBe(first);
  }
});

test('a replay that cannot load says so', async ({ page }) => {
  await open(page);
  await page.route('**/_astro/pause*.js', (route) => route.abort());
  await tab(page, 'pause').click();
  await expect(says(page, 'pause')).toContainText('didn’t load');
});
