import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { MIN_FILL_MS, TRAP_FIELD } from '../../src/lib/form-rules';
import { INQUIRY_PATH, MAX_LENGTH } from '../../src/lib/inquiry';
import worker from '../../worker/index';
import { MAX_BODY_BYTES, type Env, type OutgoingEmail } from '../../worker/form-post';

const OWNER = 'owner@example.org';
const SITE = 'https://site.example';
const FORM_ID = '0123456789abcdef0123456789abcdef';
const FILLED = {
  id: FORM_ID, name: 'Dana Lee', email: 'dana@example.com', company: 'Example Shop', service: 'data-migration',
  description: 'Hello.\nWe move two stores.',
  [TRAP_FIELD]: '', elapsedMs: 9000,
};

function fakeCache() {
  const kept = new Map<string, Response>();
  return {
    kept,
    async match(url: string) { return kept.get(url)?.clone(); },
    async put(url: string, response: Response) { kept.set(url, response); },
    async delete(url: string) { return kept.delete(url); },
  };
}

function setUp({ isVisitorAllowed = true, isSiteOpen = true, send = async () => {} }: {
  isVisitorAllowed?: boolean; isSiteOpen?: boolean; send?: () => Promise<unknown>;
} = {}) {
  const sent: OutgoingEmail[] = [];
  const visitors: string[] = [];
  const everyone: string[] = [];
  const kept: Promise<unknown>[] = [];
  const limiter = (keys: string[], success: boolean) => ({
    async limit({ key }: { key: string }) {
      keys.push(key);
      return { success };
    },
  });
  const env: Env = {
    RESUME_TO: OWNER,
    RESUME_EMAIL: {
      async send(email) {
        await send();
        sent.push(email);
      },
    },
    RESUME_VISITOR_LIMIT: limiter(visitors, isVisitorAllowed),
    RESUME_SITE_LIMIT: limiter(everyone, isSiteOpen),
    ASSETS: { fetch: async () => new Response('the 404 page', { status: 404 }) },
  };
  const context = { waitUntil: (work: Promise<unknown>) => void kept.push(work) };
  const ask = (request: Request, changes: Partial<Env> = {}) => worker.fetch(request, { ...env, ...changes }, context);
  const anotherCopy = async () => {
    vi.resetModules();
    const { default: copy } = await import('../../worker/index');
    return (request: Request) => copy.fetch(request, env, context);
  };
  return { ask, anotherCopy, sent, visitors, everyone, kept };
}

function post(body: unknown, { headers = {}, method = 'POST', path = INQUIRY_PATH }: {
  headers?: Record<string, string>; method?: string; path?: string;
} = {}) {
  return new Request(`${SITE}${path}`, {
    method,
    headers: { origin: SITE, 'content-type': 'application/json', 'cf-connecting-ip': '192.0.2.7', ...headers },
    body: method === 'GET' ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
}

const outcome = async (response: Response) => ({ status: response.status, body: await response.json() });
const SENT = { status: 200, body: { ok: true } };

let cache = fakeCache();
beforeEach(() => {
  cache = fakeCache();
  vi.stubGlobal('caches', { default: cache });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('a good request', () => {
  test('sends one plain-text email to the owner, and Reply goes to the visitor', async () => {
    const { ask, sent } = setUp();
    expect(await outcome(await ask(post(FILLED)))).toEqual(SENT);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: OWNER, replyTo: 'dana@example.com' });
    expect(sent[0]).not.toHaveProperty('html');
    expect(sent[0]!.text).toContain('Name: Dana Lee\nEmail: dana@example.com\nCompany: Example Shop\n');
    expect(sent[0]!.text).toContain('Hello.\nWe move two stores.');
  });

  test('says so when the optional field is empty', async () => {
    const { ask, sent } = setUp();
    await ask(post({ ...FILLED, company: '' }));
    expect(sent[0]!.text).toContain('Company: not given');
  });

  test('the subject has the time and nothing about the visitor', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-21T17:32:00Z') });
    try {
      const { ask, sent } = setUp();
      await ask(post(FILLED));
      expect(sent[0]!.subject).toBe('Project inquiry, Mon, Dec 21, 11:32 AM');
    } finally {
      vi.useRealTimers();
    }
  });

  test('no answer may be cached', async () => {
    const { ask } = setUp();
    expect((await ask(post(FILLED))).headers.get('cache-control')).toBe('no-store');
  });
});

describe('header injection', () => {
  test.each(['name', 'company'])('a line break in the %s stays on its own line of the text', async (field) => {
    const { ask, sent } = setUp();
    await ask(post({ ...FILLED, [field]: 'Dana\r\nBcc: eve@example.com\r\n\r\nHi' }));
    expect(sent).toHaveLength(1);
    expect(sent[0]!.text).toContain('Dana Bcc: eve@example.com Hi\n');
    const { text, ...headers } = sent[0]!;
    expect(JSON.stringify(headers)).not.toMatch(/eve|bcc|\\r|\\n/i);
    expect(text).not.toMatch(/^bcc:/im);
  });

  test('a line break in the email is refused', async () => {
    const { ask, sent } = setUp();
    const response = await ask(post({ ...FILLED, email: 'dana@example.com\r\nBcc: eve@example.com' }));
    expect(await outcome(response)).toEqual({ status: 422, body: { ok: false } });
    expect(sent).toEqual([]);
  });
});

describe('what never reaches the inbox', () => {
  const refused = async (request: Request, status: number) => {
    const { ask, sent } = setUp();
    expect(await outcome(await ask(request))).toEqual({ status, body: { ok: false } });
    expect(sent).toEqual([]);
  };

  test('other methods', () => refused(post(null, { method: 'GET' }), 405));
  test('another site', () => refused(post(FILLED, { headers: { origin: 'https://evil.example' } }), 403));
  test('a caller that names no site', () => {
    const request = post(FILLED);
    request.headers.delete('origin');
    return refused(request, 403);
  });
  test('a plain form post', () => refused(post('name=Dana', { headers: { 'content-type': 'text/plain' } }), 415));
  test('broken JSON', () => refused(post('{"name":'), 400));
  test.each(['null', '[]', '"text"', '7'])('JSON that is not a set of fields: %s', (body) => refused(post(body), 400));
  test('missing or wrong fields', () => refused(post({ ...FILLED, email: 'dana' }), 422));
  test('a field over its limit', () => refused(post({ ...FILLED, name: 'x'.repeat(MAX_LENGTH.name + 1) }), 422));
  test('a body over 10 KB', () => refused(post({ ...FILLED, description: 'x'.repeat(MAX_BODY_BYTES) }), 413));

  test('a body over 10 KB that hides its size, without reading it all', async () => {
    const { ask, sent } = setUp();
    let pulled = 0;
    const body = new ReadableStream({
      pull(controller) {
        pulled += 1;
        if (pulled > 1000) controller.close();
        else controller.enqueue(new Uint8Array(1024));
      },
    });
    const request = new Request(`${SITE}${INQUIRY_PATH}`, {
      method: 'POST',
      headers: { origin: SITE, 'content-type': 'application/json' },
      body,
      duplex: 'half',
    } as RequestInit);
    expect((await ask(request)).status).toBe(413);
    expect(pulled).toBeLessThan(20);
    expect(sent).toEqual([]);
  });

  test('the longest allowed form fits in the body limit, in any script', async () => {
    const { ask, sent } = setUp();
    const longest = {
      ...FILLED,
      name: '語'.repeat(MAX_LENGTH.name),
      email: `dana@${'a.'.repeat(118)}example.com`,
      company: '語'.repeat(MAX_LENGTH.company),
      description: '語'.repeat(MAX_LENGTH.description),
    };
    expect(await outcome(await ask(post(longest)))).toEqual(SENT);
    expect(sent).toHaveLength(1);
  });
});

describe('bots', () => {
  test.each([
    ['fills in the hidden field', { [TRAP_FIELD]: 'Buy now' }],
    ['answers too fast', { elapsedMs: MIN_FILL_MS - 1 }],
    ['sends no time', { elapsedMs: undefined }],
    ['sends a time that is not a number', { elapsedMs: '9000' }],
  ])('a bot that %s hears "sent", and nothing is sent', async (_, change) => {
    const { ask, sent } = setUp();
    expect(await outcome(await ask(post({ ...FILLED, ...change })))).toEqual(SENT);
    expect(sent).toEqual([]);
  });

  test('a person who takes exactly the minimum time gets through', async () => {
    const { ask, sent } = setUp();
    await ask(post({ ...FILLED, elapsedMs: MIN_FILL_MS }));
    expect(sent).toHaveLength(1);
  });
});

describe('rate limits', () => {
  const REFUSED = { status: 429, body: { ok: false } };

  test('one visitor has a limit, counted by network', async () => {
    const { ask, sent, visitors } = setUp({ isVisitorAllowed: false });
    const request = post(FILLED, { headers: { 'cf-connecting-ip': '2001:db8:1:2:aaaa::1' } });
    expect(await outcome(await ask(request))).toEqual(REFUSED);
    expect(visitors).toEqual(['2001:db8:1:0::/56']);
    expect(sent).toEqual([]);
  });

  test('the whole site has a limit too, with one key for everybody', async () => {
    const { ask, sent, everyone } = setUp({ isSiteOpen: false });
    expect(await outcome(await ask(post(FILLED)))).toEqual(REFUSED);
    expect(await outcome(await ask(post(FILLED, { headers: { 'cf-connecting-ip': '192.0.2.8' } })))).toEqual(REFUSED);
    expect(everyone).toEqual(['everyone', 'everyone']);
    expect(sent).toEqual([]);
    expect(cache.kept.size).toBe(0);
  });

  test('only real requests use up the limit of the whole site', async () => {
    const { ask, everyone } = setUp();
    await ask(post({ ...FILLED, [TRAP_FIELD]: 'Buy now' }));
    await ask(post({ ...FILLED, email: 'dana' }));
    await ask(post(FILLED));
    await ask(post(FILLED));
    expect(everyone).toHaveLength(1);
  });
});

describe('a retry of the same form', () => {
  test('hears "sent" and sends nothing twice', async () => {
    const { ask, sent } = setUp();
    expect(await outcome(await ask(post(FILLED)))).toEqual(SENT);
    expect(await outcome(await ask(post(FILLED)))).toEqual(SENT);
    expect(sent).toHaveLength(1);
  });

  test('another form is another email', async () => {
    const { ask, sent } = setUp();
    await ask(post(FILLED));
    await ask(post({ ...FILLED, id: 'f'.repeat(32), email: 'dana.lee@example.com' }));
    expect(sent.map(({ replyTo }) => replyTo)).toEqual(['dana@example.com', 'dana.lee@example.com']);
  });

  test('two tries at the same moment send one email, and both hear "sent"', async () => {
    const { ask, sent, everyone } = setUp();
    const answers = await Promise.all([ask(post(FILLED)), ask(post(FILLED))]);
    expect(await Promise.all(answers.map(outcome))).toEqual([SENT, SENT]);
    expect(sent).toHaveLength(1);
    expect(everyone).toHaveLength(1);
  });

  test('a try at the same moment hears what the first try heard, and sends nothing itself', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    let tries = 0;
    const { ask, sent } = setUp({
      send: async () => {
        tries += 1;
        if (tries === 1) throw new Error('down');
      },
    });
    const answers = await Promise.all([ask(post(FILLED)), ask(post(FILLED))]);
    expect(answers.map(({ status }) => status)).toEqual([502, 502]);
    expect(sent).toEqual([]);
    expect(await outcome(await ask(post(FILLED)))).toEqual(SENT);
  });

  test('another copy of the Worker sends nothing while the first try is on its way, and hears "sent" after it', async () => {
    let finish = () => {};
    const { ask, anotherCopy, sent } = setUp({ send: () => new Promise<void>((resolve) => (finish = resolve)) });
    const askAnother = await anotherCopy();
    const first = ask(post(FILLED));
    await vi.waitFor(() => expect(cache.kept.size).toBe(1));
    expect(await outcome(await askAnother(post(FILLED)))).toEqual({ status: 409, body: { ok: false } });
    finish();
    expect(await outcome(await first)).toEqual(SENT);
    expect(await outcome(await askAnother(post(FILLED)))).toEqual(SENT);
    expect(sent).toHaveLength(1);
  });

  test('two copies of the Worker at the same moment can both send', async () => {
    const { ask, anotherCopy, sent } = setUp();
    const askAnother = await anotherCopy();
    await Promise.all([ask(post(FILLED)), askAnother(post(FILLED))]);
    expect(sent).toHaveLength(2);
  });

  test('sends after a try that failed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    let tries = 0;
    const { ask, sent } = setUp({
      send: async () => {
        tries += 1;
        if (tries === 1) throw new Error('down');
      },
    });
    expect((await ask(post(FILLED))).status).toBe(502);
    expect(await outcome(await ask(post(FILLED)))).toEqual(SENT);
    expect(sent).toHaveLength(1);
  });

  test('the send goes on if the visitor leaves', async () => {
    const { ask, sent, kept } = setUp();
    await ask(post(FILLED));
    expect(kept).toHaveLength(1);
    await Promise.all(kept);
    expect(sent).toHaveLength(1);
  });

  test('what the site remembers is a random number and one word, for an hour at most', async () => {
    const { ask } = setUp();
    await ask(post(FILLED));
    const [[url, response]] = [...cache.kept];
    expect(url).toBe(`${SITE}${INQUIRY_PATH}${FORM_ID}`);
    expect(await response.text()).toBe('sent');
    expect([...response.headers.keys()].sort()).toEqual(['cache-control', 'content-type']);
    expect(response.headers.get('cache-control')).toBe('max-age=3600');
  });

  test('a cache that fails never stops a request', async () => {
    const broken = async () => { throw new Error('no cache here'); };
    vi.stubGlobal('caches', { default: { match: broken, put: broken, delete: broken } });
    const { ask, sent } = setUp();
    expect(await outcome(await ask(post(FILLED)))).toEqual(SENT);
    expect(sent).toHaveLength(1);
  });

  test.each([undefined, '', '../../etc', 'F'.repeat(32), '0'.repeat(33), 7])('refuses the form number %s', async (id) => {
    const { ask, sent } = setUp();
    expect(await outcome(await ask(post({ ...FILLED, id })))).toEqual({ status: 400, body: { ok: false } });
    expect(sent).toEqual([]);
  });
});

describe('a sender that fails', () => {
  const failWith = (message: string, code: string) => async () => {
    throw Object.assign(new Error(message), { code });
  };

  test('the visitor hears that it did not send, and the log names no one', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { ask } = setUp({ send: failWith(`email to ${OWNER} not allowed`, 'E_RECIPIENT_NOT_ALLOWED') });
    expect(await outcome(await ask(post(FILLED)))).toEqual({ status: 502, body: { ok: false } });
    expect(log.mock.calls).toEqual([['Project inquiry not sent: E_RECIPIENT_NOT_ALLOWED']]);
  });

  test('an address that Cloudflare refuses counts as a wrong field', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { ask } = setUp({ send: failWith('invalid address', 'E_VALIDATION_ERROR') });
    expect(await outcome(await ask(post(FILLED)))).toEqual({ status: 422, body: { ok: false } });
  });

  test('a missing address counts as a failure, never as sent', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { ask, sent } = setUp();
    expect(await outcome(await ask(post(FILLED), { RESUME_TO: '' }))).toEqual({ status: 502, body: { ok: false } });
    expect(log.mock.calls).toEqual([['Project inquiry not sent: RESUME_TO is not set']]);
    expect(sent).toEqual([]);
  });
});

test('every other path gets the static files, so a missing page is still the 404 page', async () => {
  const { ask, sent } = setUp();
  for (const path of ['/api/', '/api/other/', '/api/resume-request/', '/nope/']) {
    const response = await ask(post(FILLED, { path }));
    expect(response.status, path).toBe(404);
    expect(await response.text(), path).toBe('the 404 page');
  }
  expect(sent).toEqual([]);
});
