import {
  DEMO_PATH,
  FRAME,
  PAULINA,
  expect,
  openDemo,
  openDemoInProject,
  openTab,
  overflow,
  placeInTab,
  spokenTexts,
  stubSpeech,
  test,
  topicItems,
} from './helpers/chido';
import { LESSON_WORDS, expectedOrder, longestItems, playSession, readFlashcard, sayWord } from './helpers/chido-lesson';
import { queueWords, saveDueWords, startReview } from './helpers/chido-review';
import { delayScripts, layoutShift } from './layout-shift';

const APP_STORE = 'https://apps.apple.com/us/app/chido-guey/id6761034601';
const MIN_TAP_ON_PHONE = 44;
const MIN_TAP_IN_DEVICE = 28;
const FRAME_HEIGHT = 600;
const FRAME_WIDTHS = [278, 348, 688, 1038];
const SETTLE_MS = 100;

const topicButton = (slug: string) => `button[data-topic="${slug}"]`;

for (const slug of ['survival-basics', 'cdmx-slang']) {
  test(`completes a session inside the project page: ${slug}`, async ({ page }) => {
    await stubSpeech(page, PAULINA);
    const frame = await openDemoInProject(page);
    expect(await overflow(frame)).toBeLessThanOrEqual(0);
    await frame.locator(topicButton(slug)).click();

    let checkedOptions = false;
    const { order, words } = await playSession(frame, {
      miss: 'all',
      onCard: async (type) => {
        expect(await overflow(frame), `${type} fits the frame`).toBeLessThanOrEqual(0);
        if (type !== 'multipleChoice' || checkedOptions) return;
        checkedOptions = true;
        const outer = (await page.locator(FRAME).boundingBox())!;
        const minTap = test.info().project.name === 'phone' ? MIN_TAP_ON_PHONE : MIN_TAP_IN_DEVICE;
        const options = await frame.locator('[data-options] button').all();
        expect(options).toHaveLength(4);
        for (const option of options) {
          const box = (await option.boundingBox())!;
          expect(box.height).toBeGreaterThanOrEqual(minTap);
          expect(box.x + box.width).toBeLessThanOrEqual(outer.x + outer.width);
        }
      },
    });

    expect(checkedOptions).toBe(true);
    expect(words).toHaveLength(LESSON_WORDS);
    expect(order).toEqual(expectedOrder(words, slug));
    await openTab(frame, 'Review');
    await expect(frame.locator('[data-queue] li')).toHaveCount(LESSON_WORDS);
    expect((await queueWords(frame)).sort()).toEqual([...words].sort());
  });
}

test('the slang topic comes first and its first lesson teaches chido and güey', async ({ page }) => {
  await stubSpeech(page, PAULINA);
  await openDemo(page);
  const first = page.locator('button[data-topic]').first();
  await expect(first).toHaveAttribute('data-topic', 'cdmx-slang');
  await expect(first).toContainText('Start here');
  await first.click();
  const { words } = await playSession(page, { miss: 'none' });
  expect(words).toEqual(expect.arrayContaining(['chido', 'güey']));
});

test('listening speaks Spanish with an es-MX voice and hides the text', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'one width is enough: this checks sound, not layout');
  await stubSpeech(page, PAULINA);
  await openDemo(page);
  await page.locator(topicButton('cdmx-slang')).click();
  let listening = 0;
  await playSession(page, {
    miss: 'none',
    onCard: async (type) => {
      if (type !== 'listeningMatch') return expect(await spokenTexts(page), type).toHaveLength(listening);
      listening += 1;
      await expect(page.locator('[data-exercise] [data-es]')).toHaveCount(0);
      await expect(page.locator('[data-listen-fallback]')).toHaveCount(0);
    },
  });
  const spoken = await spokenTexts(page);
  expect(spoken).toHaveLength(LESSON_WORDS);
  for (const entry of spoken) expect(entry).toMatchObject({ lang: 'es-MX', voice: 'Paulina' });
});

test('without a Mexican voice, listening shows the word and explains why once', async ({ page }) => {
  await stubSpeech(page, [{ lang: 'es-ES', name: 'Mónica' }]);
  await openDemo(page);
  await page.locator(topicButton('cdmx-slang')).click();
  let fallbacks = 0;
  await playSession(page, {
    miss: 'none',
    onCard: async (type) => {
      await expect(page.getByRole('button', { name: /play/i })).toHaveCount(0);
      if (type !== 'listeningMatch') return;
      await expect(page.locator('[data-listen-fallback] [data-es]')).toBeVisible();
      fallbacks += 1;
      const notice = page.locator('[data-voice-notice]');
      if (fallbacks === 1) {
        await expect(notice).toBeVisible();
        return;
      }
      await page.waitForTimeout(SETTLE_MS);
      await expect(notice).toHaveCount(0);
    },
  });
  expect(fallbacks).toBe(LESSON_WORDS);
  expect(await spokenTexts(page)).toEqual([]);
});

test('when the browser blocks sound, the listening card shows the word instead', async ({ page }) => {
  await stubSpeech(page, PAULINA, 'blocked');
  await openDemo(page);
  await page.locator(topicButton('cdmx-slang')).click();
  await playSession(page, {
    miss: 'none',
    onCard: async (type) => {
      if (type !== 'listeningMatch') return;
      await expect(page.locator('[data-listen-fallback] [data-es]')).toBeVisible();
      await expect(page.locator('[data-listen-fallback]')).toContainText('Read it aloud. What does it mean?');
    },
  });
  expect(await spokenTexts(page)).toHaveLength(1);
});

test('a fill card shows the finished sentence after the answer', async ({ page }) => {
  await stubSpeech(page, PAULINA);
  await openDemo(page);
  await page.locator(topicButton('survival-basics')).click();
  const items = topicItems('survival-basics');
  let blank = '';
  const seen: string[] = [];
  await page.exposeFunction('recordSentence', (text: string) => seen.push(text));
  await page.evaluate(() => {
    new MutationObserver(() => {
      const finished = document.querySelector('[data-sentence] strong');
      const report = (window as unknown as { recordSentence(text: string): void }).recordSentence;
      if (finished) report(finished.closest('[data-sentence]')!.textContent!.trim());
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  const blanks: string[] = [];
  await playSession(page, {
    miss: 'none',
    onCard: async (type) => {
      if (type !== 'fillBlank') return;
      blank = (await page.locator('[data-sentence]').innerText()).trim();
      blanks.push(blank);
    },
  });
  expect(blanks.length).toBeGreaterThan(0);
  for (const sentence of blanks) {
    const item = items.find((i) => i.blank === sentence)!;
    expect(seen).toContain(sentence.replace('___', item.answer!));
  }
});

for (const width of FRAME_WIDTHS) {
  test(`the answer buttons stay put from card to card at ${width}px`, async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'this test sets its own frame sizes');
    await page.setViewportSize({ width, height: FRAME_HEIGHT });
    await stubSpeech(page, PAULINA);
    await saveDueWords(page, longestItems());
    await openDemo(page);
    await startReview(page);
    const tops = new Set<number>();
    const measure = async (type: string) => {
      expect(await overflow(page), `${type} fits`).toBeLessThanOrEqual(0);
      if (type !== 'flashcard' && type !== 'speakCompare') tops.add((await placeInTab(page, '[data-options]')).y);
    };
    await playSession(page, { miss: 'all', onCard: measure, onAnswered: measure });
    expect([...tops]).toHaveLength(1);
  });
}

test('loading the demo never moves or focuses the project page', async ({ page }) => {
  await delayScripts(page);
  await openDemoInProject(page);
  expect(await layoutShift(page)).toBe(0);
  const inFrame = await page
    .frames()
    .find((frame) => new URL(frame.url()).pathname === DEMO_PATH)!
    .evaluate(() => document.activeElement === document.body);
  expect(inFrame).toBe(true);
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
});

test('playing a lesson never scrolls the project page', async ({ page }) => {
  await stubSpeech(page, 'none');
  const frame = await openDemoInProject(page);
  await page.evaluate(() => {
    const top = document.querySelector('.demo-panel')!.getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, top - window.innerHeight + 200);
  });
  const before = await page.evaluate(() => window.scrollY);
  const click = (selector: string) => frame.locator(selector).first().evaluate((el: HTMLElement) => el.click());
  await click(topicButton('cdmx-slang'));
  for (let card = 1; card <= LESSON_WORDS; card += 1) {
    await expect(frame.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(card));
    await expect(frame.locator('[data-exercise] h2')).toBeFocused();
    await click('.session-foot button');
  }
  await expect(frame.locator('[data-exercise="multipleChoice"] h2')).toBeFocused();
  await click('[data-options] button');
  await expect(frame.getByRole('button', { name: 'Continue' })).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
});

test('a finished lesson survives a review queue that fails to load', async ({ page }) => {
  await stubSpeech(page, PAULINA);
  await openDemo(page);
  await page.locator(topicButton('cdmx-slang')).hover();
  await page.waitForLoadState('networkidle');
  await page.route('**/_astro/*.js', (route) => route.abort());
  await page.locator(topicButton('cdmx-slang')).click();
  const progress = page.getByRole('progressbar');
  const total = Number(await progress.getAttribute('aria-valuemax'));
  for (let step = 1; step <= total; step += 1) {
    await expect(progress).toHaveAttribute('aria-valuenow', String(step));
    if (step <= LESSON_WORDS) {
      await readFlashcard(page);
      continue;
    }
    const type = await page.locator('[data-exercise]').getAttribute('data-exercise');
    if (type === 'speakCompare') await sayWord(page);
    else await page.locator('[data-options] button').first().click();
    await page.getByRole('button', { name: 'Continue' }).click();
  }
  await expect(page.locator('[data-error]')).toBeVisible();

  await page.unroute('**/_astro/*.js');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('[data-result]')).toBeVisible();
  await openTab(page, 'Review');
  expect(await page.locator('[data-queue-due] li').count()).toBeGreaterThan(0);
});

test('keyboard focus follows the lesson', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'one width is enough: this checks focus');
  await stubSpeech(page, PAULINA);
  await openDemo(page);
  await page.locator(topicButton('cdmx-slang')).focus();
  await page.keyboard.press('Enter');
  for (let i = 0; i < LESSON_WORDS; i += 1) {
    await expect(page.locator('[data-exercise] h2')).toBeFocused();
    await page.getByRole('button', { name: 'Got it' }).focus();
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('[data-exercise="multipleChoice"] h2')).toBeFocused();
  await page.locator('[data-options] button').first().focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Continue' })).toBeFocused();
  await expect(page.locator('[data-feedback]')).toHaveText(/Correct|Not quite: it’s/);
});

test('without JavaScript the page points to the app and shows no dead buttons', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto(DEMO_PATH);
  await expect(page.locator('.no-script')).toHaveText(
    'This demo needs JavaScript. The app itself is on the App Store.',
  );
  await expect(page.locator('button:visible')).toHaveCount(0);
  await expect(page.locator('[data-queue]')).toBeHidden();
  await context.close();
});

test('App Store link opens in a new tab', async ({ page }) => {
  await openDemo(page);
  const link = page.locator(`a[href="${APP_STORE}"][target=_blank][rel~=noopener]`);
  await expect(link).toHaveCount(1);
  await expect(link).toBeVisible();
});

test('the demo page stays out of search results', async ({ page }) => {
  await openDemo(page);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
});
