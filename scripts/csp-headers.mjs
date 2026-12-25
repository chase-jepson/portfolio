import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const HASHES_MARK = '{inline-script-hashes}';

const POLICY_HEADER = 'Content-Security-Policy';
const MAX_LINE = 2000;
const MAX_RULES = 100;
const EVERY_PATH = '/*';
const SHARED_PAGES = new Set(['index.html', '404.html']);

const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
const SOURCE = /(?:^|\s)src\s*=/i;
const TYPE = /(?:^|\s)type\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;
const RUNS = /^(?:|module|importmap|speculationrules|(?:text|application)\/(?:x-)?(?:java|ecma)script)$/i;

const isRunnable = (attributes) => {
  const [, ...values] = TYPE.exec(attributes) ?? [];
  return RUNS.test((values.find((value) => value !== undefined) ?? '').trim());
};

const hashOf = (text) =>
  `'sha256-${createHash('sha256').update(text.replace(/\r\n?/g, '\n')).digest('base64')}'`;

export function inlineScriptHashes(html) {
  const hashes = [...html.matchAll(SCRIPT)]
    .filter(([, attributes]) => !SOURCE.test(attributes) && isRunnable(attributes))
    .map(([, , text]) => hashOf(text));
  return [...new Set(hashes)].sort();
}

const pathOf = (file) => `/${file.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '')}`;

function sharedHashes(pages) {
  const pagesWith = new Map();
  for (const { hashes } of pages) for (const hash of hashes) pagesWith.set(hash, (pagesWith.get(hash) ?? 0) + 1);
  const isShared = (file, hash) => SHARED_PAGES.has(file) || pagesWith.get(hash) > 1;
  return new Set(pages.flatMap(({ file, hashes }) => hashes.filter((hash) => isShared(file, hash))));
}

export function fillHeaders(template, pages) {
  const lines = template.split('\n');
  const markAt = lines.findIndex((line) => line.trim().startsWith(`${POLICY_HEADER}:`) && line.includes(HASHES_MARK));
  if (markAt === -1) throw new Error(`_headers needs a ${POLICY_HEADER} line with ${HASHES_MARK} in it`);
  const policy = lines[markAt].trim().slice(POLICY_HEADER.length + 1).trim();
  const withHashes = (hashes) => `${POLICY_HEADER}: ${policy.replace(` ${HASHES_MARK}`, hashes.map((hash) => ` ${hash}`).join(''))}`;

  const shared = sharedHashes(pages);
  const ownRules = pages
    .filter(({ file, hashes }) => !SHARED_PAGES.has(file) && hashes.some((hash) => !shared.has(hash)))
    .map(({ file, hashes }) => [pathOf(file), `  ! ${POLICY_HEADER}`, `  ${withHashes(hashes)}`, ''].join('\n'));

  const filled = lines.with(markAt, `  ${withHashes([...shared].sort())}`).join('\n');
  const text = ownRules.length ? `${filled.trimEnd()}\n\n${ownRules.join('\n')}` : filled;
  checkLimits(text);
  return text;
}

function checkLimits(text) {
  const lines = text.split('\n').filter((line) => line.trim() && !line.trim().startsWith('#'));
  const long = lines.find((line) => line.length > MAX_LINE);
  if (long) throw new Error(`_headers has a line over 2,000 characters, which Cloudflare ignores: ${long.slice(0, 80)}…`);
  const paths = lines.filter((line) => line.startsWith('/'));
  if (paths.length > MAX_RULES) throw new Error(`_headers has ${paths.length} rules. Cloudflare reads only 100.`);
  const early = paths.find((path) => path !== EVERY_PATH && Buffer.compare(Buffer.from(path), Buffer.from(EVERY_PATH)) < 0);
  if (early) throw new Error(`_headers: the rule for ${early} would come before ${EVERY_PATH}`);
}

export function cspHeaders() {
  return {
    name: 'csp-headers',
    hooks: {
      'astro:build:done': ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        const pages = readdirSync(root, { recursive: true, encoding: 'utf8' })
          .filter((file) => file.endsWith('.html'))
          .map((file) => file.split('\\').join('/'))
          .map((file) => ({ file, hashes: inlineScriptHashes(readFileSync(join(root, file), 'utf8')) }));
        const headersFile = join(root, '_headers');
        const text = fillHeaders(readFileSync(headersFile, 'utf8'), pages);
        writeFileSync(headersFile, text);
        const rules = text.split('\n').filter((line) => line.startsWith('/')).length;
        logger.info(`_headers: ${rules} rules, ${new Set(pages.flatMap(({ hashes }) => hashes)).size} script hashes`);
      },
    },
  };
}
