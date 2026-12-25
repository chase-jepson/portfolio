import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isPrivateDataRequired, isSkippedWithout } from '../helpers/private-data';

export const BLOCKLIST_PATH = fileURLToPath(
  new URL('../../fixtures/landrace/real-name-hashes.json', import.meta.url),
);
export const SALT = 'landrace-demo-blocklist-v1:';
export const MISSING_MESSAGE = 'The list of real names is missing. It is private, and Git ignores it: copy it from another worktree.';

export const BLOCKLIST_VERSION = 2;
export const REQUIRED_SOURCES = ['source-1', 'source-2', 'source-3', 'source-4'] as const;
export const MIN_EXACT_NAMES = 3000;
export const MIN_DISTINCTIVE_TOKENS = 1000;

export interface Blocklist {
  exactNames: Set<string>;
  distinctiveTokens: Set<string>;
}

export interface BlocklistFile {
  version: number;
  counts: Record<string, number>;
  totals: { exactNames: number; distinctiveTokens: number };
  exactNames: string[];
  distinctiveTokens: string[];
}

export function normalizeName(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function hashName(s: string): string {
  return createHash('sha256').update(SALT + normalizeName(s)).digest('hex');
}

export const MAX_NAME_TOKENS = 6;

export function tokensAndNgrams(text: string): string[] {
  const tokens = normalizeName(text).split(' ').filter(Boolean);
  const grams = new Set<string>(tokens);
  for (let size = 2; size <= MAX_NAME_TOKENS; size += 1) {
    for (let i = 0; i + size <= tokens.length; i += 1) {
      grams.add(tokens.slice(i, i + size).join(' '));
    }
  }
  return [...grams];
}

export const isGuardSkipped = (path: string = BLOCKLIST_PATH, isRequired: boolean = isPrivateDataRequired()) =>
  isSkippedWithout(path, isRequired, MISSING_MESSAGE);

export function loadBlocklist(path: string = BLOCKLIST_PATH): Blocklist {
  if (!existsSync(path)) throw new Error(MISSING_MESSAGE);
  const data = JSON.parse(readFileSync(path, 'utf8')) as {
    exactNames: string[];
    distinctiveTokens: string[];
  };
  if (data.exactNames.length === 0) throw new Error(`The real-name blocklist is empty. ${MISSING_MESSAGE}`);
  return {
    exactNames: new Set(data.exactNames),
    distinctiveTokens: new Set(data.distinctiveTokens),
  };
}

const NEAR_SUFFIXES = ['s', 'es', 'y', 'ly', 'ed'];
const GLUED_MIN_LENGTH = 6;

function suffixVariants(token: string): string[] {
  const stripped = NEAR_SUFFIXES.filter((x) => token.endsWith(x) && token.length > x.length).map((x) => token.slice(0, -x.length));
  return [token, ...stripped];
}

function gluedParts(token: string): string[] {
  const parts: string[] = [];
  for (let size = GLUED_MIN_LENGTH; size < token.length; size += 1) {
    for (let start = 0; start + size <= token.length; start += 1) parts.push(token.slice(start, start + size));
  }
  return parts;
}

export const ORDINARY_INVENTED_WORDS = new Set(['extracts', 'remedies']);

export type MatchMode = 'name' | 'prose';

export function findBlocked(text: string, bl: Blocklist, mode: MatchMode = 'name'): string[] {
  const whole = normalizeName(text);
  const found = new Set<string>();
  for (const gram of tokensAndNgrams(text)) {
    const hash = hashName(gram);
    if (gram.includes(' ')) {
      if (bl.exactNames.has(hash)) found.add(gram);
    } else if (bl.distinctiveTokens.has(hash) || (gram === whole && bl.exactNames.has(hash))) {
      found.add(gram);
    }
  }
  if (mode === 'name') {
    for (const token of whole.split(' ').filter((t) => t && !ORDINARY_INVENTED_WORDS.has(t))) {
      const near = suffixVariants(token).slice(1).some((v) => bl.distinctiveTokens.has(hashName(v)));
      const glued = gluedParts(token).some((part) => bl.distinctiveTokens.has(hashName(part)));
      if (near || glued) found.add(token);
    }
  }
  return [...found];
}
