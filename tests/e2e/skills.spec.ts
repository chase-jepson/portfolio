import { expect, test } from '@playwright/test';
import { SHOW_CONSULTING } from '../../src/data/consulting-switch';

const COMMANDS = ['rotate', 'wind-down', 'check-in', 'pause'];
const OPENING =
  'I often have several AI agents working on the same project while I’m away. I designed four commands to decide who owns each task, what needs my approval and when work should stop.';

test('Skills opens with the approved words, and the retired worksheet stays gone', async ({ page, request }) => {
  await page.goto('/skills/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('AI skills');
  await expect(page.locator('.page-intro')).toHaveText(OPENING);
  await expect(page.locator('#worksheet, [data-worksheet], [data-static-table]')).toHaveCount(0);
  for (const url of ['/skills/', ...(SHOW_CONSULTING ? ['/consulting/development/'] : []), '/llms.txt']) {
    const response = await request.get(url);
    expect(response.ok()).toBe(true);
    expect(await response.text(), url).not.toMatch(/worksheet|systems[- ]audit|manual workarounds/i);
  }
});

test('the page gives the credit right, and never claims the writing or the code', async ({ page }) => {
  await page.goto('/skills/');
  await expect(page.locator('main')).toContainText(
    'I designed and directed these skills. Claude wrote most of the text and code. Codex drafted three briefs.',
  );
  const description = await page.locator('meta[name="description"]').getAttribute('content');
  const said = [await page.title(), description, await page.locator('main').textContent()].join('\n');
  expect(said).not.toMatch(/\bI (wrote|coded|built|made|programmed)\b/i);
});

test('three scores name their baselines, the limits wait in the details, and no use count shows', async ({ page }) => {
  await page.goto('/skills/');
  const tests = page.getByRole('region', { name: 'What the tests show' });
  const score = (command: string) => tests.getByRole('listitem').filter({ has: page.getByRole('heading', { name: command }) });
  await expect(tests.locator('.scores .who')).toHaveText(['/pause', '/check-in', '/rotate']);
  await expect(score('/pause')).toContainText(/With it\s*93 of 93\s*Without it\s*53 of 93/);
  await expect(score('/check-in')).toContainText(/With it\s*215 of 216\s*Without it\s*169 of 216/);
  await expect(score('/rotate')).toContainText(/Improved version\s*41 of 41\s*First version\s*35 of 41/);
  await expect(tests.getByText('Checks passed on behavior I asked for, in simulated scenarios.')).toBeVisible();

  const limits = ['missed 2 of 108', 'were edited on December 22, 2026, after these tests', 'the raw results are gone'];
  for (const limit of limits) await expect(tests.getByText(limit)).toBeHidden();
  await tests.getByText('How the tests worked').click();
  for (const limit of limits) await expect(tests.getByText(limit)).toBeVisible();
  expect(await page.locator('main').textContent()).not.toMatch(/\d+ (?:check-ins|finished|handoffs|handovers|pauses|wind-downs)/i);
});

test('without JavaScript every command shows its picture and says how it goes on', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  const page = await context.newPage();
  await page.goto('/skills/');
  for (const id of COMMANDS) {
    const panel = page.locator(`#${id}-panel`);
    await expect(panel.locator('.picture')).toBeVisible();
    await expect(panel.locator('.outcome')).toBeVisible();
    await panel.locator('summary').click();
    await expect(panel.locator('.transcript')).toBeVisible();
  }
  await expect(page.locator('.skills-demo button:enabled')).toHaveCount(0);
  await expect(page.locator('.skills-demo [data-action]:visible')).toHaveCount(0);
  await expect(page.locator('.proof .scores')).toBeVisible();
  await context.close();
});
