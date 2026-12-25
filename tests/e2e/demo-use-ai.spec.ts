import { expect, test, type Page } from '@playwright/test';
import { useAiDriver } from './helpers/use-ai-driver';
import {
  CLAUDE_DARK_CARD, HARBOR_LIGHT_CARD, expectServedVendorMatchesPin, watchPage, type Problems,
} from './helpers/use-ai-shared';
import { delayScripts, layoutShift } from './layout-shift';

const PAGE = '/demos/use-ai/';

const FRAME_HEIGHT = 600;
const WIDTHS = [278, 320, 348, 360, 390, 430, 639, 640, 688, 768, 960, 1024, 1038, 1440];
const PHONE_MAX_WIDTH = 639;
const MIN_TAP_PX = 44;
const MIN_ROW_PX = 24;
const MIN_INPUT_FONT_PX = 16;

const FAST_4G = { downloadThroughput: 1_179_648, uploadThroughput: 196_608, latency: 170 };
const LOAD_BUDGET_MS = 1000;
const LOAD_RUNS = 3;
const PRESSES_TO_SEE_RESETS = 40;
const TWO_RENDERS_MS = 2_100;
const NARROWEST_FRAME = 278;
const MIN_TEXT_GAP_PX = 4;
const AA_CONTRAST = 4.5;

const frameSize = (page: Page, width = page.viewportSize()!.width) =>
  page.setViewportSize({ width, height: FRAME_HEIGHT });

let problems: Problems;

test.beforeEach(async ({ page }) => {
  problems = watchPage(page);
});

test.describe('on the loaded page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(PAGE);
    await expect(useAiDriver(page).cards()).toHaveCount(3);
  });

  test('renders three account cards', async ({ page }) => {
    await expect(page.locator('.plan-chip')).toHaveText(['Max (5x)', 'Pro', 'Plus']);
    await expect(page.locator('.provider-header span:last-child')).toHaveText(['Claude', 'Codex']);
  });

  test('switching theme in Settings recolors the cards', async ({ page }) => {
    const demo = useAiDriver(page);
    expect(await demo.cardBackground()).toBe(CLAUDE_DARK_CARD);
    await demo.setTheme('harbor-light');
    await expect.poll(demo.cardBackground).toBe(HARBOR_LIGHT_CARD);
  });

  test('a light widget theme leaves the desktop around it readable', async ({ page }) => {
    const demo = useAiDriver(page);
    const colors = () =>
      page.evaluate(() =>
        ['.menubar', '#demo-controls button', '#native-note'].map(
          (selector) => getComputedStyle(document.querySelector(selector)!).color,
        ),
      );
    const before = await colors();
    await demo.setTheme('harbor-light');
    await expect.poll(demo.cardBackground).toBe(HARBOR_LIGHT_CARD);
    expect(await colors()).toEqual(before);
  });

  test('display toggle takes effect', async ({ page }) => {
    const demo = useAiDriver(page);
    await expect(page.locator('.spark')).toHaveCount(2);
    await demo.openSettings();
    await page.getByLabel('7-day sparkline').uncheck();
    await demo.save();
    await expect(page.locator('.spark')).toHaveCount(0);
  });

  test('Settings Cancel discards changes', async ({ page }) => {
    const demo = useAiDriver(page);
    await demo.openSettings();
    await page.locator('#set-theme').selectOption('harbor-light');
    await demo.cancel();
    await expect(demo.settingsPanel()).toBeHidden();
    expect(await demo.cardBackground()).toBe(CLAUDE_DARK_CARD);
    await demo.openSettings();
    await expect(page.locator('#set-theme')).toHaveValue('claude-dark');
  });

  test('Settings values persist across reopen', async ({ page }) => {
    const demo = useAiDriver(page);
    await demo.openSettings();
    await page.locator('#set-poll').fill('300');
    await demo.save();
    await expect(demo.settingsPanel()).toBeHidden();
    await demo.openSettings();
    await expect(page.locator('#set-poll')).toHaveValue('300');
  });

  test('invalid poll interval shows the error and stays open', async ({ page }) => {
    const demo = useAiDriver(page);
    await demo.openSettings();
    await page.locator('#set-poll').fill('10');
    await demo.save();
    await expect(page.locator('#settings-error')).toHaveText(
      'pollSeconds must be >= 30 (got 10) to stay polite to the API',
    );
    await expect(page.locator('#settings-error')).toHaveRole('alert');
    await expect(demo.settingsPanel()).toBeVisible();
  });

  test('Simulate 90% shows an in-page alert', async ({ page }) => {
    const demo = useAiDriver(page);
    await expect(demo.alert()).toBeEmpty();
    await demo.simulate90();
    await expect(demo.alert()).toHaveRole('alert');
    await expect(demo.alert().locator('.banner-title')).toHaveText('UseAI');
    await expect(demo.alert().locator('.banner-body')).toHaveText(
      /^Work session at 90% — resets in 4h [012]m$/,
    );
    await expect(page.locator('.card').nth(1).locator('.state-critical .percent')).toHaveText('90%');

    await demo.alert().getByRole('button', { name: 'Dismiss' }).click();
    await expect(demo.alert()).toBeEmpty();
    await expect(demo.simulateButton()).toBeFocused();

    await demo.simulate90();
    await expect(demo.alert()).toContainText('90%');
  });

  test('Simulate 90% explains itself when session alerts are off', async ({ page }) => {
    const demo = useAiDriver(page);
    await demo.openSettings();
    await page.getByLabel('Session (5-hour) alerts').uncheck();
    await demo.save();
    await demo.simulate90();
    await expect(demo.status()).toHaveText('No alert: session alerts are off in Settings.');
    await expect(demo.alert()).toBeEmpty();
  });

  test('Simulate 90% with nothing to alert about clears the old banner', async ({ page }) => {
    const demo = useAiDriver(page);
    await demo.simulate90();
    await expect(demo.alert()).toContainText('90%');
    await demo.openSettings();
    await page.locator('#set-thresholds').fill('95');
    await demo.save();
    await demo.simulate90();
    await expect(demo.status()).toContainText('No alert');
    await expect(demo.alert()).toBeEmpty();
  });

  test("Simulate 90% explains itself when 90% isn't a threshold", async ({ page }) => {
    const demo = useAiDriver(page);
    await demo.openSettings();
    await page.locator('#set-thresholds').fill('95');
    await demo.save();
    await demo.simulate90();
    await expect(demo.status()).toHaveText(
      "No alert: 90% isn't one of your alert thresholds in Settings.",
    );
    await expect(demo.alert()).toBeEmpty();

    await demo.refresh();
    await expect(demo.status()).toBeEmpty();
    await expect(demo.announcement()).toHaveText('Refreshed.');
  });

  test('Refresh moves nothing: the widget keeps its place', async ({ page }) => {
    const demo = useAiDriver(page);
    const top = () => page.locator('#mac-window').evaluate((el) => el.getBoundingClientRect().top);
    const before = await top();
    await demo.refresh();
    await expect(demo.announcement()).toHaveText('Refreshed.');
    expect(await top()).toBe(before);
  });

  test('Refresh clears an old alert banner, which would now contradict the cards', async ({ page }) => {
    const demo = useAiDriver(page);
    await demo.simulate90();
    await expect(demo.alert()).toContainText('90%');
    await demo.refresh();
    await expect(demo.alert()).not.toContainText('Work session at 90%');
  });

  test('every Display switch changes the cards', async ({ page }) => {
    const demo = useAiDriver(page);
    const labels = [
      'Session row', 'Weekly row', 'Per-model weekly row', 'Token counts (in / out)',
      'Weekly model mix', '7-day sparkline', 'Service status lines',
    ];
    const text = async () => (await page.locator('#accounts').innerHTML()).replace(/resets in [^<]*/g, '');
    const before = await text();
    for (const label of labels) {
      await demo.openSettings();
      await page.getByLabel(label, { exact: true }).uncheck();
      await demo.save();
      await expect(demo.settingsPanel()).toBeHidden();
      expect(await text(), label).not.toBe(before);
      await demo.openSettings();
      await page.getByLabel(label, { exact: true }).check();
      await demo.save();
      await expect(demo.settingsPanel()).toBeHidden();
    }
  });

  test('after a save error, Save and Cancel are fully in view', async ({ page }) => {
    const demo = useAiDriver(page);
    await frameSize(page);
    await demo.openSettings();
    await page.locator('#set-poll').fill('10');
    await demo.save();
    await expect(page.locator('#settings-error')).toBeVisible();
    for (const id of ['#settings-save', '#settings-cancel']) {
      await expect(page.locator(id)).toBeInViewport({ ratio: 1 });
    }
  });

  test('Refresh only raises the bars, and a bar near 100% starts a new window', async ({ page }) => {
    const demo = useAiDriver(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await frameSize(page, NARROWEST_FRAME);
    const read = () =>
      page.locator('.window-row').evaluateAll((rows) =>
        rows.map((row) => {
          const text = (selector: string) => row.querySelector(selector)?.textContent ?? '';
          return {
            name: text('.window-name'),
            percent: parseFloat(text('.percent')),
            barWidth: parseFloat(row.querySelector<HTMLElement>('.bar-fill')!.style.width),
            resets: text('.resets'),
            height: row.querySelector('.row-top')!.getBoundingClientRect().height,
          };
        }),
      );
    const newWindow = { Session: /^resets in (5h 0m|4h 59m)$/, Weekly: /^resets in (7d 0h|6d 23h)$/ };
    let before = await read();
    expect(before).toHaveLength(7);
    const resets: string[] = [];
    for (let press = 1; press <= PRESSES_TO_SEE_RESETS; press += 1) {
      await demo.refresh();
      const after = await read();
      after.forEach((row, i) => {
        const old = before[i]!;
        const where = `press ${press}, row ${i + 1} (${row.name}): ${old.percent}% to ${row.percent}%`;
        expect(row.barWidth, where).toBe(row.percent);
        expect(row.height, `${where}: stays on one line`).toBeLessThan(20);
        if (row.percent >= old.percent) {
          expect(row.percent - old.percent, where).toBeLessThanOrEqual(9);
          expect(row.percent, where).toBeLessThan(100);
          return;
        }
        const kind = row.name === 'Session' ? 'Session' : 'Weekly';
        resets.push(kind);
        expect(row.percent, where).toBeLessThanOrEqual(kind === 'Session' ? 8 : 25);
        expect(row.resets, where).toMatch(newWindow[kind]);
        if (!/Fable/.test(row.name)) expect(old.percent, where).toBeGreaterThanOrEqual(95);
      });
      before = after;
    }
    expect(new Set(resets)).toEqual(new Set(['Session', 'Weekly']));
  });

  test('a bar that drops says so beside the buttons, on every width, and moves nothing', async ({ page }) => {
    const demo = useAiDriver(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const names = ['Personal', 'Work', 'Side projects'];
    const resting = 'Press Simulate 90%, then Refresh. Pairs like 4m / 400k: tokens in / out.';
    const raised = 'Refresh raised the usage a little. Pairs like 4m / 400k: tokens in / out.';
    const read = () =>
      page.locator('.card').evaluateAll((cards) =>
        cards.flatMap((card) =>
          [...card.querySelectorAll('.window-row')]
            .filter((row) => !row.textContent!.includes('Fable'))
            .map((row) => parseFloat(row.querySelector('.percent')!.textContent!)),
        ),
      );
    const places = () =>
      page.evaluate(() =>
        ['#mac-window', '#control-refresh', '#native-note', '#demo-note'].map((selector) => {
          const { left, top, width, height } = document.querySelector(selector)!.getBoundingClientRect();
          return [selector, left, top, width, height].join(' ');
        }),
      );
    for (const width of [NARROWEST_FRAME, 348, 640, 1038]) {
      await frameSize(page, width);
      await page.reload();
      await expect(demo.cards()).toHaveCount(3);
      await expect(demo.note()).toHaveText(resting);
      const before = await places();
      let [last, cues] = [await read(), 0];
      for (let press = 1; press <= 25; press += 1) {
        await demo.refresh();
        const now = await read();
        const dropped = now.flatMap((percent, i) =>
          percent < last[i]! ? [`${names[Math.floor(i / 2)]} ${i % 2 === 0 ? 'session' : 'weekly limit'}`] : [],
        );
        const where = `${width}px, press ${press}: ${dropped.join(', ') || 'no reset'}`;
        const title = dropped.length > 1 ? `New windows: ${dropped.length} bars` : `New window: ${dropped[0]}`;
        const cue = `${title} This demo resets a bar near 100%.`;
        await expect(demo.note(), where).toHaveText(dropped.length > 0 ? cue : raised);
        await expect(demo.announcement(), where).toHaveText(dropped.length > 0 ? `Refreshed. ${title}.` : 'Refreshed.');
        expect(await places(), where).toEqual(before);
        await expect(demo.note(), where).toBeInViewport({ ratio: 1 });
        await expect(page.locator('#mac-window'), where).not.toContainText('ew window');
        cues += Number(dropped.length > 0);
        last = now;
      }
      expect(cues, `${width}px`).toBeGreaterThan(0);

      const titles = names.flatMap((name) => [`New window: ${name} session`, `New window: ${name} weekly limit`]).concat('Refresh raised the usage a little.');
      const cut = await demo.note().evaluate((note, texts) => {
        const lines = [...note.children];
        const height = note.getBoundingClientRect().height;
        return texts.filter((text) => {
          lines[0]!.textContent = text;
          const isCut = lines.some((line) => line.scrollWidth > line.clientWidth);
          return isCut || note.getBoundingClientRect().height !== height;
        });
      }, titles);
      expect(cut, `cut off at ${width}px`).toEqual([]);
    }
  });

  test('Refresh warns at 75% and 90%, like the real app', async ({ page }) => {
    const demo = useAiDriver(page);
    const work = page.locator('.card').nth(1).locator('.window-row').first().locator('.percent');
    const percent = async () => parseFloat((await work.textContent())!);
    const warnings: string[] = [];
    await page.exposeFunction('keepBanner', (text: string) => warnings.push(text));
    await demo.alert().evaluate((region) => {
      new MutationObserver(() => {
        const text = region.querySelector('.banner-body')?.textContent;
        if (text) (window as unknown as { keepBanner(text: string): void }).keepBanner(text);
      }).observe(region, { childList: true });
    });
    let last = 0;
    while ((await percent()) > last) {
      last = await percent();
      await demo.refresh();
    }
    await expect.poll(() => warnings.length).toBeGreaterThanOrEqual(2);
    for (const warning of warnings) {
      expect(warning).toMatch(/^(Personal|Work|Side projects) (session|weekly limit) at (7[5-9]|8\d|9\d)% — resets in (\d+h )?\d+m$/);
    }
  });

  test('Simulate 90% leaves the new number beside the buttons until the next action, and moves nothing', async ({ page }) => {
    const demo = useAiDriver(page);
    const resting = 'Press Simulate 90%, then Refresh. Pairs like 4m / 400k: tokens in / out.';
    const place = () => demo.note().evaluate((note) => JSON.stringify(note.getBoundingClientRect()));
    for (const width of [NARROWEST_FRAME, 348, 640, 1038]) {
      await frameSize(page, width);
      await page.reload();
      await expect(demo.cards()).toHaveCount(3);
      const before = await place();
      await demo.simulate90();
      await expect(demo.note()).toHaveText('Work session is now at 90%. Simulate 90% raised it.');
      await expect(demo.note()).toBeInViewport({ ratio: 1 });
      const isCut = await demo.note().evaluate((note) => [...note.children].some((line) => line.scrollWidth > line.clientWidth));
      expect(isCut, `${width}px`).toBe(false);
      expect(await place(), `${width}px`).toBe(before);
      await demo.alert().getByRole('button', { name: 'Dismiss' }).click();
      await expect(demo.note()).toHaveText('Work session is now at 90%. Simulate 90% raised it.');
      await demo.button('Collapse cards').click();
      await expect(demo.note()).toHaveText(resting);
    }
  });

  test('Refresh after Simulate 90% says what it did, and does not ask for the same presses again', async ({ page }) => {
    const demo = useAiDriver(page);
    await expect(demo.cards()).toHaveCount(3);
    await demo.simulate90();
    await expect(demo.note()).toContainText('now at 90%');
    await demo.refresh();
    await expect(demo.note()).toHaveText(/^(Refresh raised the usage a little\.|New windows?: )/);
    await demo.button('Collapse cards').click();
    await expect(demo.note()).toHaveText(/^Press Simulate 90%, then Refresh\./);
  });

  test('the alert never covers the bar that it is about', async ({ page }) => {
    const demo = useAiDriver(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const width of [NARROWEST_FRAME, 348, 640, 1038]) {
      await frameSize(page, width);
      await page.reload();
      await expect(demo.cards()).toHaveCount(3);
      await demo.simulate90();
      await expect(demo.alert()).toContainText('90%');
      await page.waitForTimeout(TWO_RENDERS_MS);
      const isSeen = await page.evaluate(() => {
        const row = document.querySelectorAll('.card')[1]!.querySelector('.window-row')!;
        const [bar, scroller, alert] = [row.nextElementSibling!, document.querySelector('#window-scroll')!, document.querySelector('.banner')!].map((one) => one.getBoundingClientRect());
        const top = row.getBoundingClientRect().top;
        const isApart = bar!.bottom <= alert!.top || top >= alert!.bottom || bar!.right <= alert!.left;
        return isApart && top >= scroller!.top && bar!.bottom <= scroller!.bottom;
      });
      expect.soft(isSeen, `${width}px`).toBe(true);
    }
  });

  test('Simulate 90% does not claim a session that was already higher', async ({ page }) => {
    const demo = useAiDriver(page);
    const work = page.locator('.card').nth(1).locator('.window-row').first().locator('.percent');
    const percent = async () => parseFloat((await work.textContent())!);
    await expect(demo.cards()).toHaveCount(3);
    for (let i = 0; i < 30 && (await percent()) <= 90; i += 1) {
      await demo.simulate90();
      await demo.refresh();
    }
    const before = await percent();
    expect(before).toBeGreaterThan(90);
    await demo.simulate90();
    await expect(demo.note()).toHaveText(`Work session is now at ${before}%. It was already there.`);
  });

  test('the demo controls are a group, because arrow keys do not move between them', async ({ page }) => {
    await expect(page.getByRole('group', { name: 'Demo controls' })).toBeVisible();
    await expect(page.getByRole('toolbar')).toHaveCount(0);
  });

  test('Hide then menu bar icon restores', async ({ page }) => {
    const demo = useAiDriver(page);
    const icon = page.getByRole('button', { name: 'Use AI menu bar icon: show window' });
    await expect(icon).not.toHaveAttribute('aria-pressed');
    const height = () => page.locator('#mac-window').evaluate((el) => el.clientHeight);
    const before = await height();
    await demo.button('Hide').click();
    await expect(page.locator('#mac-window')).toBeHidden();
    await page.waitForTimeout(TWO_RENDERS_MS);
    await icon.click();
    await expect(page.locator('#mac-window')).toBeVisible();
    expect(await height()).toBe(before);
  });

  test('the way back stays visible for as long as the window is hidden', async ({ page }) => {
    const demo = useAiDriver(page);
    const hint = 'Hidden. Click the gauge icon in the menu bar to bring it back.';
    await expect(demo.hiddenHint()).toBeEmpty();
    await demo.button('Hide').click();
    await expect(demo.hiddenHint()).toHaveText(hint);
    for (const name of ['Refresh', 'Always on top', 'Simulate 90%', 'Hide']) {
      await demo.button(name).click();
      await expect(demo.hiddenHint(), `after ${name}`).toHaveText(hint);
      await expect(demo.hiddenHint(), `after ${name}`).toBeInViewport({ ratio: 1 });
    }
    await page.locator('#menubar-icon').click();
    await expect(demo.hiddenHint()).toBeEmpty();
  });

  test('an alert covers neither the controls nor the way back', async ({ page }) => {
    const demo = useAiDriver(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const isOnTop = (selector: string) =>
      page.locator(selector).evaluate((el) => {
        const { left, top, width, height } = el.getBoundingClientRect();
        return [0.05, 0.5, 0.95].every((x) =>
          [0.1, 0.5, 0.9].every((y) => {
            const hit = document.elementFromPoint(left + width * x, top + height * y);
            return hit !== null && el.contains(hit);
          }),
        );
      });
    for (const width of WIDTHS) {
      await frameSize(page, width);
      await demo.button('Hide').click();
      await demo.simulate90();
      await expect(demo.alert()).toContainText('90%');
      for (const target of ['#demo-controls', '#menubar-icon', '#hidden-hint']) {
        expect(await isOnTop(target), `${target} at ${width}px`).toBe(true);
      }
      await page.locator('#menubar-icon').click();
      await demo.alert().getByRole('button', { name: 'Dismiss' }).click();
    }
  });

  test('Settings brings back a hidden window', async ({ page }) => {
    const demo = useAiDriver(page);
    await demo.button('Hide').click();
    await demo.openSettings();
    await expect(page.locator('#mac-window')).toBeVisible();
    await expect(demo.hiddenHint()).toBeEmpty();
  });

  test('buttons never suggest a browser shortcut; the note lists the Mac ones', async ({ page }) => {
    await expect(page.locator('#demo-controls')).not.toContainText('⌘');
    const note = page.locator('#native-note');
    await note.locator('summary').click();
    await expect(note).toContainText(
      'Shortcuts in the Mac app: ⌘R refresh · ⌘, settings · ⌘T always on top · ⌘W hide',
    );
    await expect(note).toContainText('Start hidden');
  });

  test('opening Settings by touch focuses its heading, not a field', async ({ page, isMobile }) => {
    const demo = useAiDriver(page);
    await demo.openSettings();
    const target = isMobile ? page.locator('#settings h2') : page.locator('#set-poll');
    await expect(target).toBeFocused();
    await demo.cancel();
    await expect(demo.settingsButton()).toBeFocused();
  });

  test('the cards can be scrolled with the keyboard', async ({ page }) => {
    await frameSize(page);
    const scroller = page.getByRole('region', { name: 'UseAI window' });
    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press('Tab');
      if (await scroller.evaluate((el) => el === document.activeElement)) break;
    }
    await expect(scroller).toBeFocused();
    await expect(scroller).toHaveAttribute('tabindex', '0');
    const outline = await scroller.evaluate((el) => {
      const { outlineStyle, outlineOffset } = getComputedStyle(el);
      return { outlineStyle, offset: parseFloat(outlineOffset) };
    });
    expect(outline.outlineStyle).toBe('solid');
    expect(outline.offset, 'inset, so the window does not clip it').toBeLessThan(0);
    await page.keyboard.press('End');
    await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);

    const demo = useAiDriver(page);
    await demo.openSettings();
    await expect(scroller, 'covered by Settings').toHaveAttribute('tabindex', '-1');
    await demo.cancel();
    await expect(scroller).toHaveAttribute('tabindex', '0');
  });

  test('the token mix line is readable in every theme', async ({ page }) => {
    const demo = useAiDriver(page);
    const contrast = () =>
      page.locator('.mix-line').first().evaluate((el) => {
        const rgb = (color: string) => color.match(/[\d.]+/g)!.slice(0, 3).map(Number);
        const luminance = (color: number[]) => {
          const [r, g, b] = color.map((v) => {
            const c = v / 255;
            return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
        };
        const { color, opacity } = getComputedStyle(el);
        const card = rgb(getComputedStyle(el.closest('.card')!).backgroundColor);
        const text = rgb(color).map((v, i) => v * Number(opacity) + card[i]! * (1 - Number(opacity)));
        const [light, dark] = [luminance(text), luminance(card)].sort((a, b) => b - a);
        return (light! + 0.05) / (dark! + 0.05);
      });
    expect(await contrast(), 'claude-dark').toBeGreaterThanOrEqual(AA_CONTRAST);
    for (const theme of ['aurora-dark', 'harbor-light'] as const) {
      await demo.setTheme(theme);
      await expect.poll(contrast, theme).toBeGreaterThanOrEqual(AA_CONTRAST);
    }
  });

  test('nothing pokes out or wraps in the narrowest frame', async ({ page }) => {
    const demo = useAiDriver(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await frameSize(page, NARROWEST_FRAME);

    const poking = (root: string) =>
      page.locator(root).evaluate((el) =>
        [...el.querySelectorAll<HTMLElement>('*')]
          .filter((node) => node instanceof HTMLElement && node.offsetWidth > 0)
          .filter((node) => {
            const own = node.getBoundingClientRect();
            const parent = node.parentElement!.getBoundingClientRect();
            const { paddingLeft, paddingRight } = getComputedStyle(node.parentElement!);
            return (
              own.left < parent.left + parseFloat(paddingLeft) - 0.5 ||
              own.right > parent.right - parseFloat(paddingRight) + 0.5
            );
          })
          .map((node) => node.id || node.className || node.tagName),
      );

    expect(await poking('#shell')).toEqual([]);
    const rowHeights = await page
      .locator('.row-top')
      .evaluateAll((rows) => rows.map((row) => row.getBoundingClientRect().height));
    expect(Math.max(...rowHeights), 'usage rows stay on one line').toBeLessThan(20);

    const gaps = await page.locator('#demo-controls button').evaluateAll((buttons) =>
      buttons.map((button) => {
        const text = document.createRange();
        text.selectNodeContents(button);
        const box = button.getBoundingClientRect();
        const inner = text.getBoundingClientRect();
        return Math.min(inner.left - box.left, box.right - inner.right, inner.top - box.top);
      }),
    );
    expect(Math.min(...gaps), 'labels clear their borders').toBeGreaterThanOrEqual(MIN_TEXT_GAP_PX);

    await demo.simulate90();
    await expect(demo.alert()).toContainText('90%');
    expect(await poking('#demo-alert')).toEqual([]);
    await demo.openSettings();
    expect(await poking('#settings')).toEqual([]);
  });

  test('Collapse cards toggles every card', async ({ page }) => {
    const collapse = useAiDriver(page).button('Collapse cards');
    const collapsed = page.locator('.card.collapsed');
    await expect(collapsed).toHaveCount(0);
    await collapse.focus();
    await page.keyboard.press('Enter');
    await expect(collapsed).toHaveCount(3);
    await expect(collapse).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Enter');
    await expect(collapsed).toHaveCount(0);
    await expect(collapse).toHaveAttribute('aria-pressed', 'false');
  });

  test('Collapse cards follows clicks on the cards themselves', async ({ page }) => {
    const collapse = useAiDriver(page).button('Collapse cards');
    for (const header of await page.locator('.provider-header').all()) await header.click();
    await expect(page.locator('.card')).toHaveCount(0);
    await expect(collapse).toHaveAttribute('aria-pressed', 'true');
    await collapse.click();
    await expect(page.locator('.card:not(.collapsed)')).toHaveCount(3);
  });

  test('the keyboard opens and closes an account and a provider, and keeps its place', async ({ page }) => {
    const provider = page.locator('.provider-header').first();
    const account = page.locator('.card-header').first();
    for (const [heading, hidden] of [[account, page.locator('.card').first().locator('.window-row')], [provider, page.locator('.provider-section').first().locator('.card')]] as const) {
      await expect(heading).toHaveRole('button');
      await expect(heading).toHaveAttribute('aria-expanded', 'true');
      const count = await hidden.count();
      expect(count).toBeGreaterThan(0);
      await heading.focus();
      for (const key of ['Enter', 'Space']) {
        await page.keyboard.press(key);
        await expect(hidden).toHaveCount(key === 'Enter' ? 0 : count);
        await expect(heading).toHaveAttribute('aria-expanded', String(key === 'Space'));
        await page.waitForTimeout(TWO_RENDERS_MS);
        await expect(heading).toBeFocused();
      }
    }
    await expect(provider).toHaveAccessibleName('Claude');
  });

  test('nothing behind the open Settings takes the focus', async ({ page }) => {
    await useAiDriver(page).openSettings();
    await page.waitForTimeout(TWO_RENDERS_MS);
    const behind: string[] = [];
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Shift+Tab');
      const name = await page.evaluate(() => (document.activeElement!.closest('#shell') ? document.activeElement!.textContent : null));
      if (name) behind.push(name);
    }
    expect(behind).toEqual([]);
    await useAiDriver(page).cancel();
    await page.locator('.card-header').first().focus();
    await expect(page.locator('.card-header').first()).toBeFocused();
  });

  test('the list on the page is not built again every second', async ({ page }) => {
    const added = await page.evaluate(async (ms) => {
      let count = 0;
      new MutationObserver((list) => { for (const { addedNodes } of list) count += addedNodes.length; })
        .observe(document.querySelector('#window-scroll')!, { subtree: true, childList: true });
      await new Promise((done) => setTimeout(done, ms));
      return count;
    }, TWO_RENDERS_MS);
    expect(added).toBe(0);
  });

  test('Always on top toggles and says what it does on a Mac', async ({ page }) => {
    const demo = useAiDriver(page);
    const pin = demo.button('Always on top');
    await expect(pin).toHaveAttribute('aria-pressed', 'true');
    await pin.click();
    await expect(pin).toHaveAttribute('aria-pressed', 'false');
    await expect(demo.status()).toContainText('Always on top is off.');
    await pin.click();
    await expect(pin).toHaveAttribute('aria-pressed', 'true');
    await expect(demo.status()).toContainText('Always on top is on.');
  });

  test('Settings controls are big enough to hit, and stay inside the frame', async ({ page }) => {
    const demo = useAiDriver(page);
    const isTouch = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
    const minHeight = isTouch ? MIN_TAP_PX : MIN_ROW_PX;
    for (const width of [278, 320, 348, 390]) {
      await frameSize(page, width);
      await demo.openSettings();
      const controls = await page
        .locator('#settings .check, #settings .field input:visible, #settings .field select, #settings-save, #settings-cancel')
        .all();
      for (const control of controls) {
        const name = (await control.getAttribute('id')) ?? (await control.textContent())?.trim();
        const box = (await control.boundingBox())!;
        expect(box.height, `${name} at ${width}px`).toBeGreaterThanOrEqual(minHeight);
        expect(box.x + box.width, `${name} at ${width}px`).toBeLessThanOrEqual(width);
        if (isTouch && !(await control.evaluate((el) => el.matches('.check')))) {
          const fontSize = await control.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
          expect(fontSize, `${name} text at ${width}px`).toBeGreaterThanOrEqual(MIN_INPUT_FONT_PX);
        }
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `page at ${width}px`).toBeLessThanOrEqual(width);
      expect(
        await page.locator('#settings').evaluate((el) => el.scrollWidth <= el.clientWidth),
        `settings at ${width}px`,
      ).toBe(true);
      await demo.cancel();
    }
  });

  test('Settings fits inside the frame', async ({ page }) => {
    const demo = useAiDriver(page);
    await frameSize(page);
    await demo.openSettings();
    const box = (await page.locator('#mac-window').boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(FRAME_HEIGHT);
    for (const button of [page.locator('#settings-save'), page.locator('#settings-cancel')]) {
      await button.scrollIntoViewIfNeeded();
      await expect(button).toBeInViewport({ ratio: 1 });
      await button.click({ trial: true });
    }
    await demo.cancel();
    await expect(demo.settingsPanel()).toBeHidden();
  });

  test('Settings opens at its top, wherever the visitor scrolled before', async ({ page }) => {
    const demo = useAiDriver(page);
    const heading = page.getByRole('heading', { name: 'Settings' });
    await frameSize(page);
    await page.locator('.status-line').last().scrollIntoViewIfNeeded();
    await demo.openSettings();
    await expect(heading).toBeInViewport({ ratio: 1 });
    await demo.save();
    await expect(demo.settingsPanel()).toBeHidden();
    await demo.openSettings();
    await expect(heading).toBeInViewport({ ratio: 1 });
  });

  test('a cut-off window fades at the bottom until it is scrolled to the end', async ({ page }) => {
    const demo = useAiDriver(page);
    const fade = () =>
      page.locator('#mac-window').evaluate((el) => getComputedStyle(el, '::after').opacity);
    await frameSize(page);
    await expect.poll(fade).toBe('1');
    const scroller = page.locator('#window-scroll');
    const end = await scroller.evaluate((el) => {
      el.scrollTo(0, el.scrollHeight);
      return el.scrollTop;
    });
    expect(end).toBeGreaterThan(0);
    await expect.poll(fade).toBe('0');
    await page.waitForTimeout(TWO_RENDERS_MS);
    expect(await scroller.evaluate((el) => el.scrollTop)).toBe(end);
    await demo.openSettings();
    await expect.poll(fade).toBe('1');
    await page.locator('#settings').evaluate((el) => el.scrollTo(0, el.scrollHeight));
    await expect.poll(fade).toBe('0');
    await demo.cancel();
    await demo.button('Collapse cards').click();
    await expect.poll(fade).toBe('0');
  });

  test('keyboard: Settings opens, focus moves in, Escape returns it', async ({ page }) => {
    const demo = useAiDriver(page);
    const settings = demo.settingsButton();
    const isFocused = () => settings.evaluate((el) => el === document.activeElement);
    for (let i = 0; i < 10 && !(await isFocused()); i += 1) await page.keyboard.press('Tab');
    await expect(settings).toBeFocused();
    expect(await settings.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe('none');

    await page.keyboard.press('Enter');
    await expect(page.locator('#set-poll')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(demo.settingsPanel()).toBeHidden();
    await expect(settings).toBeFocused();
  });

  test('no console errors, page errors, failed requests, or external hosts', async ({ page }) => {
    const demo = useAiDriver(page);
    await demo.setTheme('aurora-dark');
    await demo.refresh();
    await demo.simulate90();
    await expect(demo.alert()).toContainText('90%');
    await page.locator('#native-note summary').click();

    const { origin } = new URL(page.url());
    expect(problems.errors).toEqual([]);
    expect(problems.failed).toEqual([]);
    expect(problems.urls.length).toBeGreaterThan(0);
    expect(problems.urls.filter((url) => !url.startsWith(`${origin}/`))).toEqual([]);
  });

  test('everything fits at every width, with full-size tap targets on phones', async ({ page }) => {
    const demo = useAiDriver(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const width of WIDTHS) {
      await frameSize(page, width);
      await demo.simulate90();
      await expect(demo.alert()).toContainText('90%');
      const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(contentWidth, `content at ${width}px`).toBeLessThanOrEqual(width);

      const buttons = await page.locator('button:visible').all();
      const targets = [page.locator('#mac-window'), page.locator('#native-note summary'), ...buttons];
      for (const target of targets) {
        const name = (await target.getAttribute('id')) ?? (await target.textContent());
        const box = (await target.boundingBox())!;
        expect(box.x, `${name} at ${width}px`).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width, `${name} at ${width}px`).toBeLessThanOrEqual(width);
        if (width <= PHONE_MAX_WIDTH) {
          expect(box.height, `${name} at ${width}px`).toBeGreaterThanOrEqual(MIN_TAP_PX);
        }
      }
      await demo.alert().getByRole('button', { name: 'Dismiss' }).click();
    }
  });
});

test('loading never shifts the layout', async ({ page }) => {
  await delayScripts(page);
  await frameSize(page);
  await page.goto(PAGE);
  await expect(useAiDriver(page).cards()).toHaveCount(3);
  await page.waitForTimeout(TWO_RENDERS_MS);
  expect(await layoutShift(page)).toBe(0);
});

test('the alert hides itself after 8 seconds', async ({ page }) => {
  await page.clock.install();
  await page.goto(PAGE);
  const demo = useAiDriver(page);
  await demo.simulate90();
  await page.mouse.move(0, FRAME_HEIGHT / 2);
  await expect(demo.alert()).toContainText('90%');
  await page.clock.fastForward(7_000);
  await expect(demo.alert()).toContainText('90%');
  await page.clock.fastForward(1_500);
  await expect(demo.alert()).toBeEmpty();
});

test('countdowns follow the clock after a pause', async ({ page }) => {
  const minutesLeft = async () => {
    const text = (await page.locator('.resets').first().textContent())!;
    const [, hours, minutes] = /resets in (?:(\d+)h )?(\d+)m/.exec(text)!;
    return Number(hours ?? 0) * 60 + Number(minutes);
  };
  await page.clock.install();
  await page.goto(PAGE);
  await expect(page.locator('.resets').first()).toContainText('resets in');
  const before = await minutesLeft();
  await page.clock.fastForward('10:00');
  await expect.poll(async () => Math.abs(before - (await minutesLeft()) - 10)).toBeLessThanOrEqual(1);
});

test('reduced motion removes bar transitions', async ({ page }) => {
  const duration = () =>
    page.locator('.bar-fill').first().evaluate((el) => getComputedStyle(el).transitionDuration);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(PAGE);
  await expect.poll(duration).toBe('0s');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(duration).toBe('0.4s');
});

test('without JavaScript the page says why it is empty', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto(PAGE);
  const message = page.locator('noscript p');
  await expect(message).toBeVisible();
  await expect(message).toContainText('This demo needs JavaScript.');
  await expect(page.getByText('Loading…')).toBeHidden();
  await context.close();
});

test('served vendored files match PINNED.json', async ({ request }) => {
  await expectServedVendorMatchesPin(request, PAGE);
});

test('loads in under 1 s on fast 4G', async ({ browser, baseURL }, testInfo) => {
  test.skip(testInfo.project.name !== 'laptop', 'one project is enough for timing');
  const runs: number[] = [];
  for (let i = 0; i < LOAD_RUNS; i += 1) {
    const context = await browser.newContext({ baseURL, viewport: { width: 1024, height: 768 } });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    await cdp.send('Network.emulateNetworkConditions', { offline: false, ...FAST_4G });
    await page.addInitScript(() => {
      const check = () => {
        const card = document.querySelector('.card');
        if (card && card.getBoundingClientRect().height > 0) {
          (window as unknown as { firstCardMs: number }).firstCardMs = performance.now();
        } else requestAnimationFrame(check);
      };
      requestAnimationFrame(check);
    });
    await page.goto(PAGE);
    const firstCard = await page.waitForFunction(
      () => (window as unknown as { firstCardMs?: number }).firstCardMs,
    );
    runs.push(Math.round((await firstCard.jsonValue())!));
    await context.close();
  }
  const median = [...runs].sort((a, b) => a - b)[Math.floor(LOAD_RUNS / 2)]!;
  console.log(`first card on fast 4G: ${runs.join(', ')} ms, median ${median} ms`);
  expect(median).toBeLessThan(LOAD_BUDGET_MS);
});
