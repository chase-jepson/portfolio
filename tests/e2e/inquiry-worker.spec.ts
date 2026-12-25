import { randomBytes } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { createTestHarness, unstable_readConfig } from 'wrangler';
import { SHOW_CONSULTING } from '../../src/data/consulting-switch';
import { INQUIRY_PATH } from '../../src/lib/inquiry';
import { INQUIRER, SERVICE_PAGE, THANKS, UNSURE, fillIn, inquiryButton, inquiryDialog, sendButton } from './helpers/inquiry-form';

const OWNER = 'owner@example.com';
const MAIL_DIR = '.wrangler/tmp/email';
const MAIL_LIST = '/cdn-cgi/local/explorer/api/local/email/sending';
const formId = () => randomBytes(16).toString('hex');
const INQUIRY = {
  name: 'Dana Lee', email: 'dana@example.com', company: '', service: 'development', description: 'Hello.',
  subject: '', elapsedMs: 9000,
};

type Mail = { from: string; to: string[]; replyTo: string; subject: string; messageId: string };

process.env.WRANGLER_LOG = 'error';

test.describe.configure({ mode: 'serial' });
test.beforeEach(() => {
  test.skip(test.info().project.name !== 'desktop', 'one Worker, tested once');
});

const server = createTestHarness({ workers: [{ configPath: './wrangler.jsonc', secrets: { RESUME_TO: OWNER } }] });
let origin = '';

test.beforeAll(async () => {
  if (test.info().project.name !== 'desktop') return;
  origin = (await server.listen()).url.origin;
});
test.afterAll(() => server.close());

const post = (body: object, visitor: string, headers: Record<string, string> = {}) =>
  fetch(`${origin}${INQUIRY_PATH}`, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json', 'cf-connecting-ip': visitor, ...headers },
    body: JSON.stringify({ id: formId(), ...body }),
  });

async function sentMail(): Promise<Mail[]> {
  const { result } = (await (await fetch(`${origin}${MAIL_LIST}?per_page=100`)).json()) as { result: Mail[] };
  return result;
}

async function startOver() {
  const leftInMinute = 60_000 - (Date.now() % 60_000);
  if (leftInMinute < 10_000) await new Promise((resolve) => setTimeout(resolve, leftInMinute + 50));
  await server.reset();
  origin = (await server.listen()).url.origin;
}

const count = (statuses: number[], status: number) => statuses.filter((each) => each === status).length;

function savedText({ messageId }: Mail): string | undefined {
  const name = `${messageId.replace(/[<>]/g, '')}.txt`;
  const file = readdirSync(MAIL_DIR, { recursive: true, encoding: 'utf8' }).find((path) => path.endsWith(name));
  return file && readFileSync(join(MAIL_DIR, file), 'utf8');
}

test('an inquiry goes from the form, through the Worker, into one email that Reply answers', async ({ page }) => {
  test.skip(!SHOW_CONSULTING, 'this build has no inquiry form');
  await page.goto(`${origin}${SERVICE_PAGE}`);
  await inquiryButton(page).click();
  const dialog = inquiryDialog(page);
  await fillIn(dialog);
  await sendButton(dialog).click();
  await expect(dialog.getByText(THANKS)).toBeVisible();

  const mail = await sentMail();
  expect(mail).toHaveLength(1);
  expect(mail[0]).toMatchObject({
    from: '"chasejepson.com" <project-inquiry@chasejepson.com>',
    to: [OWNER],
    replyTo: INQUIRER.Email,
    subject: expect.stringMatching(/^Project inquiry, \w{3}, \w{3} \d{1,2}, \d{1,2}:\d{2} [AP]M$/),
  });
  await expect.poll(() => savedText(mail[0]!)).toBe(
    [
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
  );
});

test('when the answer gets lost, a retry from the form says "sent", and there is one email', async ({ page }) => {
  test.skip(!SHOW_CONSULTING, 'this build has no inquiry form');
  const before = (await sentMail()).length;
  let tries = 0;
  await page.route(`**${INQUIRY_PATH}`, async (route) => {
    tries += 1;
    if (tries > 1) return route.continue();
    expect((await route.fetch()).status()).toBe(200);
    return route.abort('connectionreset');
  });
  await page.goto(`${origin}${SERVICE_PAGE}`);
  await inquiryButton(page).click();
  const dialog = inquiryDialog(page);
  await fillIn(dialog);
  await sendButton(dialog).click();
  await expect(dialog.getByRole('alert')).toHaveText(UNSURE);
  await sendButton(dialog).click();
  await expect(dialog.getByText('Thanks, Dana.')).toBeVisible();
  expect(tries).toBe(2);
  expect(await sentMail()).toHaveLength(before + 1);
});

test('a caught bot, another site, an unknown service and a bad request send nothing', async () => {
  const before = (await sentMail()).length;
  const bot = await post({ ...INQUIRY, subject: 'Buy now' }, '192.0.2.1');
  expect([bot.status, await bot.json()]).toEqual([200, { ok: true }]);
  expect((await post(INQUIRY, '192.0.2.1', { origin: 'https://evil.example' })).status).toBe(403);
  expect((await post({ ...INQUIRY, email: 'dana' }, '192.0.2.1')).status).toBe(422);
  expect((await post({ ...INQUIRY, service: 'plumbing' }, '192.0.2.1')).status).toBe(422);
  expect((await post({ ...INQUIRY, description: 'x'.repeat(20_000) }, '192.0.2.1')).status).toBe(413);
  expect((await fetch(`${origin}${INQUIRY_PATH}`)).status).toBe(405);
  expect(await sentMail()).toHaveLength(before);
});

test('line breaks cannot add a header', async () => {
  const name = 'Dana\r\nBcc: eve@example.com';
  expect((await post({ ...INQUIRY, name, company: name }, '192.0.2.2')).status).toBe(200);
  const [mail] = await sentMail();
  expect(mail).toMatchObject({ to: [OWNER], replyTo: INQUIRY.email });
  expect(mail).not.toHaveProperty('bcc');
  await expect.poll(() => savedText(mail!)).toContain('Name: Dana Bcc: eve@example.com\n');
});

test('a retry of the same form sends nothing twice, and the visitor still hears "sent"', async () => {
  const before = (await sentMail()).length;
  const form = { ...INQUIRY, id: formId() };
  for (let i = 0; i < 3; i += 1) {
    const response = await post(form, '192.0.2.3');
    expect([response.status, await response.json()]).toEqual([200, { ok: true }]);
  }
  expect(await sentMail()).toHaveLength(before + 1);
});

test('30 requests from one IPv6 network send 5 emails, and 30 networks send 20 together', async () => {
  const attack = async (address: (i: number) => string) => {
    const before = (await sentMail()).length;
    const statuses: number[] = [];
    for (let i = 0; i < 30; i += 1) statuses.push((await post(INQUIRY, address(i))).status);
    expect(await sentMail()).toHaveLength(before + count(statuses, 200));
    return statuses;
  };

  await startOver();
  const oneNetwork = await attack((i) => `2001:db8:1:2:${(i * 2111).toString(16)}::${i.toString(16)}`);
  expect([count(oneNetwork, 200), count(oneNetwork, 429)]).toEqual([5, 25]);

  await startOver();
  const manyNetworks = await attack((i) => `2001:db8:2:${(i * 256).toString(16)}::1`);
  expect([count(manyNetworks, 200), count(manyNetworks, 429)]).toEqual([20, 10]);
});

test('Cloudflare keeps no log, only chasejepson.com is public, and a deploy without the address fails', () => {
  const { observability, secrets, workers_dev, preview_urls } = unstable_readConfig({ config: './wrangler.jsonc' });
  expect(observability).toEqual({ enabled: false });
  expect(secrets?.required).toEqual(['RESUME_TO']);
  expect({ workers_dev, preview_urls }).toEqual({ workers_dev: false, preview_urls: false });
});

test('the Worker may send only from the address of the inquiry form', () => {
  const { send_email } = unstable_readConfig({ config: './wrangler.jsonc' });
  expect(send_email.map((binding) => binding.allowed_sender_addresses)).toEqual([['project-inquiry@chasejepson.com']]);
});

test('nothing is sent from the address of the old résumé form', async () => {
  const before = (await sentMail()).length;
  const response = await fetch(`${origin}/api/resume-request/`, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json', 'cf-connecting-ip': '192.0.2.4' },
    body: JSON.stringify({ ...INQUIRY, message: 'Hello.', id: formId() }),
  });
  expect(response.ok).toBe(false);
  expect(await sentMail()).toHaveLength(before);
});

test('the pages stay static files, and a missing one is still the 404 page', async () => {
  const home = await fetch(`${origin}/`);
  expect(home.status).toBe(200);
  expect(await home.text()).toBe(readFileSync('dist/index.html', 'utf8'));
  for (const path of ['/nope/', '/api/nope/', '/api/resume-request/']) {
    const response = await fetch(`${origin}${path}`);
    expect(response.status, path).toBe(404);
    expect(await response.text(), path).toBe(readFileSync('dist/404.html', 'utf8'));
  }
});
