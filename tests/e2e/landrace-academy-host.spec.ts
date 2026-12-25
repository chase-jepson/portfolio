import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { createTestHarness, unstable_readConfig } from 'wrangler';
import { ANALYTICS, DEMO, openDemo, openLesson } from './landrace-academy-tools';

test.use({ launchOptions: { args: ['--mute-audio'] } });
process.env.WRANGLER_LOG = 'error';

const NAME = `${DEMO}${ANALYTICS.lesson.video.file}`;
const VIDEO = `${NAME}.mp4`;
const server = createTestHarness({ workers: [{ configPath: './wrangler.jsonc', secrets: { RESUME_TO: 'owner@example.com' } }] });
let origin = '';

test.beforeEach(() => test.skip(test.info().project.name !== 'desktop', 'one Worker, tested once'));
test.beforeAll(async () => {
  if (test.info().project.name === 'desktop') origin = (await server.listen()).url.origin;
});
test.afterAll(() => server.close());

const get = (path: string, headers: Record<string, string> = {}, method = 'GET') => fetch(`${origin}${path}`, { method, headers });
const bytes = async (answer: Response) => Buffer.from(await answer.arrayBuffer());
const kept = ({ headers }: Response) => ['content-type', 'cache-control', 'etag'].map((name) => headers.get(name));

test('without a range the whole video comes, and says that parts are possible', async () => {
  const whole = await get(VIDEO);
  expect([whole.status, whole.headers.get('accept-ranges'), whole.headers.get('content-range')]).toEqual([200, 'bytes', null]);
  expect(kept(whole)).toEqual(['video/mp4', expect.any(String), expect.stringMatching(/^"/)]);
  expect(await bytes(whole)).toEqual(readFileSync(`dist${VIDEO}`));
  const head = await get(VIDEO, { range: 'bytes=0-1' }, 'HEAD');
  expect([head.status, head.headers.get('accept-ranges')]).toEqual([200, 'bytes']);
});

test('one range gets that part, with the headers of the whole file', async () => {
  const whole = await get(VIDEO);
  const file = await bytes(whole);
  const size = file.length;
  for (const [range, start, end] of [['bytes=0-1', 0, 1], ['bytes=1000-1999', 1000, 1999], ['bytes=100000-', 100_000, size - 1], ['bytes=-500', size - 500, size - 1]] as const) {
    const part = await get(VIDEO, { range });
    expect([part.status, part.headers.get('content-range'), part.headers.get('accept-ranges')], range).toEqual([206, `bytes ${start}-${end}/${size}`, 'bytes']);
    expect(kept(part), range).toEqual(kept(whole));
    expect((await bytes(part)).equals(file.subarray(start, end + 1)), range).toBe(true);
  }
});

test('a range after the end gets 416, and a form that is not supported gets the whole video', async () => {
  const size = readFileSync(`dist${VIDEO}`).length;
  const outside = await get(VIDEO, { range: `bytes=${size}-` });
  expect([outside.status, outside.headers.get('content-range'), (await bytes(outside)).length]).toEqual([416, `bytes */${size}`, 0]);
  for (const range of ['bytes=0-1,4-5', 'bytes=9-2', 'lines=0-1']) {
    const whole = await get(VIDEO, { range });
    expect([whole.status, whole.headers.get('accept-ranges'), (await bytes(whole)).length], range).toEqual([200, 'bytes', size]);
  }
});

test('a changed file comes whole, and one that did not change is not sent again', async () => {
  const etag = (await get(VIDEO)).headers.get('etag')!;
  expect((await get(VIDEO, { range: 'bytes=0-1', 'if-range': etag })).status).toBe(206);
  expect((await get(VIDEO, { range: 'bytes=0-1', 'if-range': '"an-older-file"' })).status).toBe(200);
  expect((await get(VIDEO, { 'if-none-match': etag })).status).toBe(304);
});

test('only the lesson videos go through the Worker, beside /api/', async () => {
  const { assets } = unstable_readConfig({ config: './wrangler.jsonc' });
  expect(assets?.run_worker_first).toEqual(['/api/*', `${DEMO}*.mp4`]);
  for (const ending of ['webp', 'vtt']) {
    const answer = await get(`${NAME}.${ending}`, { range: 'bytes=0-1' });
    expect([answer.status, answer.headers.get('accept-ranges')], ending).toEqual([200, null]);
  }
  const missing = await get(`${DEMO}no-such.mp4`, { range: 'bytes=0-1' });
  expect([missing.status, missing.headers.get('content-type')]).toEqual([404, expect.stringContaining('text/html')]);
});

test('a visitor can skip ahead in the video', async ({ browser }) => {
  const page = await browser.newPage({ baseURL: origin });
  await openDemo(page);
  await openLesson(page);
  await page.getByRole('button', { name: 'Play video' }).click();
  const time = () => page.locator('video').evaluate((el: HTMLVideoElement) => el.currentTime);
  await expect.poll(time).toBeGreaterThan(0);
  await page.getByRole('slider', { name: 'Seek' }).press('End');
  await expect(page.getByRole('button', { name: 'Watch again' })).toBeVisible();
  expect(await time()).toBeGreaterThan(130);
  await page.close();
});
