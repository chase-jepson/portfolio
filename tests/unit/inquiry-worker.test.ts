import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { MIN_FILL_MS, TRAP_FIELD } from '../../src/lib/form-rules';
import { SERVICE_OPTIONS, INQUIRY_PATH, MAX_LENGTH } from '../../src/lib/inquiry';
import worker from '../../worker/index';
import { MAX_BODY_BYTES, type Env, type OutgoingEmail } from '../../worker/form-post';

const OWNER = 'owner@example.org';
const SITE = 'https://site.example';
const FORM_ID = '0123456789abcdef0123456789abcdef';
const FILLED = {
  id: FORM_ID, name: 'Dana Lee', email: 'dana@example.com', company: 'Example Shop', service: 'data-migration',
  description: 'We move two stores.\nIt starts in spring.', [TRAP_FIELD]: '', elapsedMs: 9000,
};
const SENT = { status: 200, body: { ok: true } };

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
  const counted: string[] = [];
  const kept: Promise<unknown>[] = [];
  const limiter = (success: boolean) => ({
    async limit({ key }: { key: string }) {
      counted.push(key);
      return { success };
    },
  });
  const env: Env = {
    RESUME_TO: OWNER,
    RESUME_EMAIL: { async send(email) { await send(); sent.push(email); } },
    RESUME_VISITOR_LIMIT: limiter(isVisitorAllowed),
    RESUME_SITE_LIMIT: limiter(isSiteOpen),
    ASSETS: { fetch: async () => new Response('the 404 page', { status: 404 }) },
  };
  const context = { waitUntil: (work: Promise<unknown>) => void kept.push(work) };
  const ask = async (request: Request, changes: Partial<Env> = {}) => {
    const response = await worker.fetch(request, { ...env, ...changes }, context);
    return { status: response.status, body: await response.json() };
  };
  return { ask, sent, counted, kept };
}

function post(body: unknown, { headers = {}, method = 'POST' }: {
  headers?: Record<string, string>; method?: string;
} = {}) {
  return new Request(`${SITE}${INQUIRY_PATH}`, {
    method,
    headers: { origin: SITE, 'content-type': 'application/json', 'cf-connecting-ip': '192.0.2.7', ...headers },
    body: method === 'GET' ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
}

let cache = fakeCache();
beforeEach(() => {
  cache = fakeCache();
  vi.stubGlobal('caches', { default: cache });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test('a good inquiry is one plain-text email of its own kind, and Reply goes to the visitor', async () => {
  vi.useFakeTimers({ now: new Date('2026-12-21T17:32:00Z') });
  const { ask, sent, kept } = setUp();
  expect(await ask(post(FILLED))).toEqual(SENT);
  expect(sent).toEqual([
    {
      to: OWNER,
      from: { email: 'project-inquiry@chasejepson.com', name: 'chasejepson.com' },
      replyTo: 'dana@example.com',
      subject: 'Project inquiry, Mon, Dec 21, 11:32 AM',
      text: [
        'Someone wrote about a project on chasejepson.com. Press Reply to answer them.',
        '',
        'Name: Dana Lee',
        'Email: dana@example.com',
        'Company: Example Shop',
        'Service: Data Migration',
        'Project:',
        '',
        'We move two stores.',
        'It starts in spring.',
        '',
      ].join('\n'),
    },
  ]);
  expect(kept, 'the send goes on if the visitor leaves').toHaveLength(1);
});

test.each(SERVICE_OPTIONS)('the email names the service $name', async ({ id, name }) => {
  const { ask, sent } = setUp();
  await ask(post({ ...FILLED, service: id, company: '' }));
  expect(sent[0]!.text).toContain(`Company: not given\nService: ${name}\n`);
});

describe('header injection', () => {
  const ATTACK = '\r\nBcc: eve@example.com\r\n\r\nHi';

  test.each(['name', 'company', 'description'] as const)('a line break in the %s adds no header', async (field) => {
    const { ask, sent } = setUp();
    expect(await ask(post({ ...FILLED, [field]: `Dana${ATTACK}` }))).toEqual(SENT);
    const { text, ...headers } = sent[0]!;
    expect(Object.keys(headers).sort()).toEqual(['from', 'replyTo', 'subject', 'to']);
    expect(JSON.stringify(headers)).not.toMatch(/eve|bcc|\\r|\\n/i);
    expect(text).not.toContain('\r');
    if (field !== 'description') expect(text).toContain('Dana Bcc: eve@example.com Hi\n');
  });

  test.each(['email', 'service'] as const)('a line break in the %s is refused', async (field) => {
    const { ask, sent } = setUp();
    expect((await ask(post({ ...FILLED, [field]: `${FILLED[field]}${ATTACK}` }))).status).toBe(422);
    expect(sent).toEqual([]);
  });
});

describe('what never reaches the inbox', () => {
  const without = (field: keyof typeof FILLED) => ({ ...FILLED, [field]: undefined });
  const REFUSED: Record<string, [Request, number]> = {
    'another method': [post(null, { method: 'GET' }), 405],
    'another site': [post(FILLED, { headers: { origin: 'https://evil.example' } }), 403],
    'a plain form post': [post('name=Dana', { headers: { 'content-type': 'text/plain' } }), 415],
    'broken JSON': [post('{"name":'), 400],
    'a body over 10 KB': [post({ ...FILLED, description: 'x'.repeat(MAX_BODY_BYTES) }), 413],
    'a description over its limit': [post({ ...FILLED, description: 'x'.repeat(MAX_LENGTH.description + 1) }), 422],
    'an unknown service': [post({ ...FILLED, service: 'plumbing' }), 422],
    'a name of a service, not its id': [post({ ...FILLED, service: 'Data Migration' }), 422],
    'no service': [post(without('service')), 422],
    'no name': [post(without('name')), 422],
    'no email': [post(without('email')), 422],
    'no description': [post(without('description')), 422],
    'no form number': [post(without('id')), 400],
    'a message in place of a description': [post({ ...without('description'), service: undefined, message: 'Hello.' }), 422],
  };
  test.each(Object.entries(REFUSED))('%s', async (_, [request, status]) => {
    const { ask, sent } = setUp();
    expect(await ask(request)).toEqual({ status, body: { ok: false } });
    expect(sent).toEqual([]);
  });

  test.each([{ [TRAP_FIELD]: 'Buy now' }, { elapsedMs: MIN_FILL_MS - 1 }, { elapsedMs: '9000' }])(
    'a bot that sends %j hears "sent"',
    async (change) => {
      const { ask, sent } = setUp();
      expect(await ask(post({ ...FILLED, ...change }))).toEqual(SENT);
      expect(sent).toEqual([]);
    },
  );
});

test('the longest allowed inquiry fits in the body limit, in any script', async () => {
  const { ask, sent } = setUp();
  const longest = {
    ...FILLED,
    name: '語'.repeat(MAX_LENGTH.name),
    email: `dana@${'a.'.repeat(118)}example.com`,
    company: '語'.repeat(MAX_LENGTH.company),
    service: 'internal-software-implementation',
    description: '語'.repeat(MAX_LENGTH.description),
  };
  expect(await ask(post(longest))).toEqual(SENT);
  expect(sent).toHaveLength(1);
});

describe('limits and repeats', () => {
  test.each([{ isVisitorAllowed: false }, { isSiteOpen: false }])('a full limit refuses it: %j', async (full) => {
    const { ask, sent } = setUp(full);
    expect(await ask(post(FILLED))).toEqual({ status: 429, body: { ok: false } });
    expect(sent).toEqual([]);
  });

  test('it counts for the visitor and for the whole site', async () => {
    const { ask, counted } = setUp();
    await ask(post(FILLED));
    expect(counted).toEqual(['192.0.2.7', 'everyone']);
  });

  test('the same form number sends once, one after the other or at the same moment', async () => {
    const { ask, sent } = setUp();
    expect(await Promise.all([ask(post(FILLED)), ask(post(FILLED))])).toEqual([SENT, SENT]);
    expect(await ask(post(FILLED))).toEqual(SENT);
    expect(sent).toHaveLength(1);
  });

  test('what the site remembers is a random number and one word', async () => {
    const { ask } = setUp();
    await ask(post(FILLED));
    const [[url, response]] = [...cache.kept];
    expect(url).toBe(`${SITE}${INQUIRY_PATH}${FORM_ID}`);
    expect(await response.text()).toBe('sent');
  });
});

describe('a sender that fails', () => {
  test('the visitor hears it, the log names no one, and a retry goes out', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    let tries = 0;
    const { ask, sent } = setUp({
      send: async () => {
        tries += 1;
        if (tries === 1) throw Object.assign(new Error(`email from ${FILLED.email} to ${OWNER} failed`), { code: 'E_DOWN' });
      },
    });
    expect(await ask(post(FILLED))).toEqual({ status: 502, body: { ok: false } });
    expect(log.mock.calls).toEqual([['Project inquiry not sent: E_DOWN']]);
    expect(await ask(post(FILLED))).toEqual(SENT);
    expect(sent).toHaveLength(1);
  });

  test('a missing address counts as a failure, never as sent', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { ask, sent } = setUp();
    expect(await ask(post(FILLED), { RESUME_TO: '' })).toEqual({ status: 502, body: { ok: false } });
    expect(log.mock.calls).toEqual([['Project inquiry not sent: RESUME_TO is not set']]);
    expect(sent).toEqual([]);
  });
});
