const LESSON_VIDEO = /^\/demos\/landrace\/academy\/[^/]+\.mp4$/;

export const isLessonVideo = (pathname: string): boolean => LESSON_VIDEO.test(pathname);

export interface Part {
  start: number;
  end: number;
}

export function partOf(range: string | null, size: number): Part | 'outside' | null {
  const [, from, to] = range?.match(/^bytes=(\d*)-(\d*)$/) ?? [];
  if (from === undefined || to === undefined || (from === '' && to === '')) return null;
  if (from === '') return Number(to) === 0 ? 'outside' : { start: Math.max(0, size - Number(to)), end: size - 1 };
  const start = Number(from);
  if (to !== '' && Number(to) < start) return null;
  if (start >= size) return 'outside';
  return { start, end: to === '' ? size - 1 : Math.min(Number(to), size - 1) };
}

export function withoutRange(request: Request): Request {
  const headers = new Headers(request.headers);
  headers.delete('range');
  headers.delete('if-range');
  return new Request(request, { headers });
}

export async function answerWithPart(request: Request, answer: Response): Promise<Response> {
  if (!['GET', 'HEAD'].includes(request.method) || answer.status !== 200) return answer;
  const headers = new Headers(answer.headers);
  headers.set('accept-ranges', 'bytes');
  const ifRange = request.headers.get('if-range');
  const isSameFile = ifRange === null || ifRange === answer.headers.get('etag');
  const range = isSameFile && request.method === 'GET' ? request.headers.get('range') : null;
  if (range === null) return new Response(answer.body, { status: 200, headers });

  const file = await answer.arrayBuffer();
  const part = partOf(range, file.byteLength);
  if (part === null) return new Response(file, { status: 200, headers });
  if (part === 'outside') {
    headers.set('content-range', `bytes */${file.byteLength}`);
    headers.delete('content-length');
    return new Response(null, { status: 416, headers });
  }
  const { start, end } = part;
  headers.set('content-range', `bytes ${start}-${end}/${file.byteLength}`);
  headers.set('content-length', String(end - start + 1));
  return new Response(file.slice(start, end + 1), { status: 206, headers });
}
