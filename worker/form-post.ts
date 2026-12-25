import { MIN_FILL_MS, TRAP_FIELD, type Errors } from '../src/lib/form-rules';
import { rememberForm } from './form-memory';
import { visitorKey } from './visitor-key';

export interface OutgoingEmail {
  to: string;
  from: { email: string; name: string };
  replyTo: string;
  subject: string;
  text: string;
}

interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface Context {
  waitUntil(work: Promise<unknown>): void;
}

export interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  RESUME_EMAIL: { send(email: OutgoingEmail): Promise<unknown> };
  RESUME_VISITOR_LIMIT: RateLimiter;
  RESUME_SITE_LIMIT: RateLimiter;
  RESUME_TO: string;
}

export interface FormKind<Filled extends { email: string }> {
  path: string;
  label: string;
  sender: string;
  clean(input: Record<string, unknown>): Filled;
  findErrors(filled: Filled): Errors<string>;
  write(filled: Filled): string[];
}

export const MAX_BODY_BYTES = 10 * 1024;

const FORM_ID = /^[0-9a-f]{32}$/;
const EVERYONE = 'everyone';
const BAD_ADDRESS_CODE = 'E_VALIDATION_ERROR';

const DOMAIN = 'chasejepson.com';

const sending = new Map<string, Promise<number>>();

const sentAt = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Mexico_City',
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

type Submission = Record<string, unknown>;
type RememberedForm = ReturnType<typeof rememberForm>;

const answer = (status: number) =>
  Response.json({ ok: status === 200 }, { status, headers: { 'cache-control': 'no-store' } });

async function readBody(request: Request): Promise<string | null> {
  const reader = request.body?.getReader();
  if (!reader) return '';
  const decoder = new TextDecoder();
  let text = '';
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

function parseSubmission(body: string): Submission | null {
  try {
    const parsed: unknown = JSON.parse(body);
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? (parsed as Submission) : null;
  } catch {
    return null;
  }
}

function isBot(submission: Submission): boolean {
  const { elapsedMs, [TRAP_FIELD]: trap = '' } = submission;
  return trap !== '' || typeof elapsedMs !== 'number' || elapsedMs < MIN_FILL_MS;
}

function composeEmail<Filled extends { email: string }>(kind: FormKind<Filled>, filled: Filled, to: string): OutgoingEmail {
  return {
    to,
    from: { email: `${kind.sender}@${DOMAIN}`, name: DOMAIN },
    replyTo: filled.email,
    subject: `${kind.label}, ${sentAt.format(new Date())}`,
    text: [...kind.write(filled), ''].join('\n'),
  };
}

function failureReason(error: unknown): string {
  if (!(error instanceof Error)) return 'unknown error';
  return 'code' in error ? String(error.code) : error.name;
}

function logFailure(label: string, reason: string) {
  console.error(`${label} not sent: ${reason}`);
}

async function deliver(email: OutgoingEmail, label: string, env: Env, form: RememberedForm): Promise<number> {
  await form.keep('sending');
  try {
    await env.RESUME_EMAIL.send(email);
  } catch (error) {
    const reason = failureReason(error);
    logFailure(label, reason);
    await form.forget();
    return reason === BAD_ADDRESS_CODE ? 422 : 502;
  }
  await form.keep('sent');
  return 200;
}

async function sendOnce<Filled extends { email: string }>(
  kind: FormKind<Filled>, filled: Filled, env: Env, form: RememberedForm,
): Promise<number> {
  const state = await form.recall();
  if (state) return state === 'sent' ? 200 : 409;

  if (!env.RESUME_TO) {
    logFailure(kind.label, 'RESUME_TO is not set');
    return 502;
  }
  if (!(await env.RESUME_SITE_LIMIT.limit({ key: EVERYONE })).success) return 429;
  return deliver(composeEmail(kind, filled, env.RESUME_TO), kind.label, env, form);
}

function sendShared(key: string, start: () => Promise<number>): Promise<number> {
  const running = sending.get(key);
  if (running) return running;
  const started = start().finally(() => sending.delete(key));
  sending.set(key, started);
  return started;
}

export async function handleForm<Filled extends { email: string }>(
  kind: FormKind<Filled>, request: Request, env: Env, context: Context,
): Promise<Response> {
  const { origin } = new URL(request.url);
  if (request.method !== 'POST') return answer(405);
  if (request.headers.get('origin') !== origin) return answer(403);
  if (!/^application\/json\b/i.test(request.headers.get('content-type') ?? '')) return answer(415);

  const visitor = visitorKey(request.headers.get('cf-connecting-ip') ?? '');
  if (!(await env.RESUME_VISITOR_LIMIT.limit({ key: visitor })).success) return answer(429);

  const body = await readBody(request);
  if (body === null) return answer(413);
  const submission = parseSubmission(body);
  if (!submission) return answer(400);
  if (isBot(submission)) return answer(200);

  const { id } = submission;
  if (typeof id !== 'string' || !FORM_ID.test(id)) return answer(400);
  const filled = kind.clean(submission);
  if (Object.keys(kind.findErrors(filled)).length > 0) return answer(422);

  const form = rememberForm(`${origin}${kind.path}${id}`);
  const delivery = sendShared(form.key, () => sendOnce(kind, filled, env, form));
  context.waitUntil(delivery);
  return answer(await delivery);
}
