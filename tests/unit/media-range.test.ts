import { describe, expect, test } from 'vitest';
import worker from '../../worker/index';
import { answerWithPart, isLessonVideo, partOf } from '../../worker/media-range';
import type { Context, Env } from '../../worker/form-post';

const FILE = '0123456789';
const ETAG = '"abc"';
const file = () => new Response(FILE, { headers: { 'content-type': 'video/mp4', etag: ETAG } });
const ask = (headers: Record<string, string> = {}, method = 'GET') =>
  answerWithPart(new Request('https://example.com/a.mp4', { method, headers }), file());

describe('the part that a request asks for', () => {
  test.each([
    ['bytes=0-1', { start: 0, end: 1 }],
    ['bytes=4-', { start: 4, end: 9 }],
    ['bytes=-3', { start: 7, end: 9 }],
    ['bytes=-30', { start: 0, end: 9 }],
    ['bytes=8-400', { start: 8, end: 9 }],
  ])('%s', (range, part) => expect(partOf(range, 10)).toEqual(part));

  test.each(['bytes=10-', 'bytes=10-12', 'bytes=-0'])('%s is outside of the file', (range) => expect(partOf(range, 10)).toBe('outside'));

  test.each([null, '', 'bytes=-', 'bytes=5-2', 'bytes=0-1,4-5', 'lines=0-1', 'bytes=a-b'])('%s asks for no part', (range) =>
    expect(partOf(range, 10)).toBeNull(),
  );
});

describe('the answer', () => {
  test('a part comes with its place in the file', async () => {
    const answer = await ask({ range: 'bytes=2-5' });
    expect([answer.status, await answer.text()]).toEqual([206, '2345']);
    expect(Object.fromEntries(answer.headers)).toMatchObject({
      'content-range': 'bytes 2-5/10', 'content-length': '4', 'accept-ranges': 'bytes', 'content-type': 'video/mp4', etag: ETAG,
    });
  });

  test('without a range the whole file comes, and says that parts are possible', async () => {
    const answer = await ask();
    expect([answer.status, await answer.text(), answer.headers.get('accept-ranges')]).toEqual([200, FILE, 'bytes']);
  });

  test('HEAD hears that parts are possible, and gets no part', async () => {
    const answer = await ask({ range: 'bytes=0-1' }, 'HEAD');
    expect([answer.status, answer.headers.get('accept-ranges'), answer.headers.get('content-range')]).toEqual([200, 'bytes', null]);
  });

  test('any other method passes through', async () => {
    const answer = file();
    const request = new Request('https://example.com/a.mp4', { method: 'POST', headers: { range: 'bytes=0-1' } });
    expect(await answerWithPart(request, answer)).toBe(answer);
    expect(answer.headers.has('accept-ranges')).toBe(false);
  });

  test('a part outside of the file is refused, with the size', async () => {
    const answer = await ask({ range: 'bytes=20-' });
    expect([answer.status, await answer.text(), answer.headers.get('content-range')]).toEqual([416, '', 'bytes */10']);
  });

  test('a part of an older file is answered with the whole new one', async () => {
    expect((await ask({ range: 'bytes=0-1', 'if-range': '"old"' })).status).toBe(200);
    expect((await ask({ range: 'bytes=0-1', 'if-range': ETAG })).status).toBe(206);
  });

  test('any other answer passes through: not found, not changed, or a part that the server made itself', async () => {
    const request = new Request('https://example.com/a.mp4', { headers: { range: 'bytes=0-1' } });
    for (const status of [404, 304, 206]) {
      const answer = new Response(status === 304 ? null : 'x', { status });
      expect(await answerWithPart(request, answer)).toBe(answer);
    }
  });
});

describe('the paths that get parts', () => {
  const ACADEMY = '/demos/landrace/academy/';

  test.each([
    [`${ACADEMY}sample.mp4`, true],
    [`${ACADEMY}sample.webp`, false],
    [`${ACADEMY}sample.vtt`, false],
    ['/demos/other/a.mp4', false],
    ['/api/a.mp4', false],
    ['/a.mp4', false],
  ])('%s: %s', async (path, isIn) => {
    expect(isLessonVideo(path)).toBe(isIn);
    const own = file();
    const env = { ASSETS: { fetch: async () => own } } as unknown as Env;
    const request = new Request(`https://example.com${path}`, { headers: { range: 'bytes=0-1' } });
    const answer = await worker.fetch(request, env, {} as Context);
    expect(answer.status).toBe(isIn ? 206 : 200);
    if (!isIn) expect(answer).toBe(own);
  });
});
