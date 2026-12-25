import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join, relative } from 'node:path';
import { expect, test, type Browser } from '@playwright/test';
import { createTestHarness } from 'wrangler';
import { inlineScriptHashes } from '../../scripts/csp-headers.mjs';
import { listFiles } from './dist-files';
import { PAULINA, micLog, openDemo, screen, stubMicrophone, stubSpeech, topicItems } from './helpers/chido';
import { answerCard, readFlashcard, sayWord } from './helpers/chido-lesson';
import { saveDueWords, startReview } from './helpers/chido-review';
import { inquiryButton, inquiryDialog } from './helpers/inquiry-form';

process.env.WRANGLER_LOG = 'error';

const POLICY: Record<string, string[]> = {
  'default-src': ["'self'"],
  'style-src': ["'self'", "'unsafe-inline'"],
  'img-src': ["'self'", 'data:', 'blob:'],
  'font-src': ["'self'"],
  'connect-src': ["'self'"],
  'media-src': ["'self'"],
  'worker-src': ["'self'"],
  'frame-src': ["'self'", 'blob:'],
  'frame-ancestors': ["'self'"],
  'base-uri': ["'self'"],
  'form-action': ["'self'"],
  'object-src': ["'none'"],
};
const HASH = /^'sha256-[A-Za-z0-9+/]{43}='$/;
const OTHER_HEADERS = {
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'microphone=(self), camera=(), geolocation=(), payment=(), usb=()',
  'x-content-type-options': 'nosniff',
};
const PROBLEM = /Content Security Policy|policy violation|frame-ancestors/i;

test.describe.configure({ mode: 'serial' });
test.beforeEach(() => {
  test.skip(test.info().project.name !== 'desktop', 'the headers are the same at every width');
});

const server = createTestHarness({ workers: [{ configPath: './wrangler.jsonc', secrets: { RESUME_TO: 'owner@example.com' } }] });
let origin = '';

test.beforeAll(async () => {
  if (test.info().project.name !== 'desktop') return;
  origin = (await server.listen()).url.origin;
});
test.afterAll(() => server.close());

function builtPages() {
  return listFiles('dist')
    .filter((file) => file.endsWith('.html'))
    .map((file) => relative('dist', file).split('\\').join('/'))
    .map((file) => ({ file, path: file === '404.html' ? '/no-such-page/' : `/${file.replace(/index\.html$/, '')}` }));
}

function parsePolicy(header: string): Map<string, string[]> {
  return new Map(header.split(';').map((part) => part.trim().split(/\s+/)).map(([name, ...sources]) => [name!, sources]));
}

async function openTab(browser: Browser) {
  const context = await browser.newContext({ baseURL: origin });
  await context.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', ({ violatedDirective, blockedURI }) =>
      console.error(`Content Security Policy: ${violatedDirective} blocked ${blockedURI} on ${location.pathname}`),
    );
  });
  const page = await context.newPage();
  const problems: string[] = [];
  page.on('console', (message) => void (PROBLEM.test(message.text()) && problems.push(message.text())));
  return { context, page, problems };
}

test('every page and file has the security headers, with one policy that allows its inline scripts', async () => {
  const paths = [...builtPages(), { file: '', path: '/favicon.svg' }, { file: '', path: '/robots.txt' }, { file: '', path: '/chase-jepson-resume.pdf' }];
  for (const { file, path } of paths) {
    const { headers } = await fetch(`${origin}${path}`);
    for (const [name, value] of Object.entries(OTHER_HEADERS)) expect(headers.get(name), `${path} ${name}`).toBe(value);
    const header = headers.get('content-security-policy') ?? '';
    expect(header, `${path}: one policy, not two joined by a comma`).not.toContain(',');
    const { 'script-src': scripts = [], ...rest } = Object.fromEntries(parsePolicy(header));
    expect(rest, path).toEqual(POLICY);
    expect(scripts[0], path).toBe("'self'");
    for (const source of scripts.slice(1)) expect(source, path).toMatch(HASH);
    if (!file) continue;
    for (const hash of inlineScriptHashes(readFileSync(join('dist', file), 'utf8'))) {
      expect(scripts, `${path} allows its own script ${hash}`).toContain(hash);
    }
  }
});

test('no page breaks its policy, and each demo loads in the frame on its project page', async ({ browser }) => {
  test.setTimeout(240_000);
  const { context, page, problems } = await openTab(browser);
  const pages = builtPages();
  expect(pages.length).toBeGreaterThan(40);
  let frames = 0;
  for (const { path } of pages) {
    await page.goto(path, { waitUntil: 'networkidle' });
    const panel = page.locator('.demo-panel');
    if ((await panel.count()) > 0) {
      await panel.scrollIntoViewIfNeeded();
      await expect(panel.locator('iframe:visible').first()).toHaveAttribute('src', /^\/demos\//);
      await page.waitForLoadState('networkidle');
      frames += page.frames().filter((frame) => new URL(frame.url()).pathname.startsWith('/demos/')).length;
    }
    expect(problems, path).toEqual([]);
  }
  expect(frames).toBeGreaterThan(15);
  await context.close();
});

test('the inquiry form opens with no violation', async ({ browser }) => {
  const { context, page, problems } = await openTab(browser);
  await page.goto('/consulting/');
  await inquiryButton(page).click();
  await expect(inquiryDialog(page).getByLabel('Name')).toBeFocused();
  await expect(inquiryDialog(page).getByLabel('Service')).toHaveCSS('min-height', '44px');
  await expect(inquiryDialog(page).getByRole('button', { name: 'Send message' })).toHaveCSS('min-height', '44px');
  expect(problems).toEqual([]);
  await context.close();
});

test('Chido’s Speak card may use the microphone, also in its frame, and nothing may use the camera', async ({ browser }) => {
  const { context, page, problems } = await openTab(browser);
  await page.goto('/work/chido-guey/');
  await page.locator('.demo-panel').scrollIntoViewIfNeeded();
  await expect.poll(() => page.frames().some((frame) => frame.url().endsWith('/demos/chido/'))).toBe(true);
  const chido = page.frames().find((frame) => frame.url().endsWith('/demos/chido/'))!;
  for (const where of [page.mainFrame(), chido]) {
    const allows = await where.evaluate(() => {
      const policy = (document as unknown as { featurePolicy: { allowsFeature(name: string): boolean } }).featurePolicy;
      return ['microphone', 'camera', 'geolocation', 'payment', 'usb'].map((name) => policy.allowsFeature(name));
    });
    expect(allows, where.url()).toEqual([true, false, false, false, false]);
  }
  expect(problems, 'the project page and its frame').toEqual([]);

  const word = topicItems('cdmx-slang').find(({ es }) => es === 'neta')!;
  await stubSpeech(page, PAULINA);
  await stubMicrophone(page, { hears: word.es });
  await saveDueWords(page, [word]);
  await openDemo(page);
  await startReview(page);
  await readFlashcard(page);
  for (let card = 0; card < 2; card += 1) {
    await answerCard(page, () => false);
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
  }
  await expect(screen(page).locator('[data-exercise="speakCompare"]')).toBeVisible();
  expect(await micLog(page)).toMatchObject({ asked: 0 });
  await sayWord(page, 'microphone');
  expect(await micLog(page)).toMatchObject({ asked: 1 });
  expect(problems).toEqual([]);
  await context.close();
});

test('another site cannot show a page in a frame', async ({ browser }) => {
  const elsewhere = createServer((_, response) => {
    response.setHeader('content-type', 'text/html');
    response.end(`<h1>Elsewhere</h1><iframe src="${origin}/"></iframe>`);
  });
  await new Promise<void>((resolve) => elsewhere.listen(0, '127.0.0.1', resolve));
  const { context, page } = await openTab(browser);
  try {
    await page.goto(`http://127.0.0.1:${(elsewhere.address() as AddressInfo).port}/`);
    await expect.poll(() => page.frames()[1]?.url()).toBe('chrome-error://chromewebdata/');
    await expect(page.frameLocator('iframe').getByRole('heading', { name: 'Chase Jepson' })).toHaveCount(0);
  } finally {
    await context.close();
    await new Promise((resolve) => elsewhere.close(resolve));
  }
});
