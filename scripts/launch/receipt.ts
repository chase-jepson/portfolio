import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import type { Result } from './steps.ts';

export type Manifest = Readonly<Record<string, string>>;

export interface Receipt {
  kind: 'full' | 'photos';
  commit: string;
  base?: string;
  at: string;
  steps: readonly Result[];
  files: Manifest;
}

export const RECEIPTS = '.launch';

export const hashOf = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');

export const SHARED_HEADERS = '_headers, without the rule for /about/';
export const withoutAboutRule = (headers: string): string => headers.replace(/^\/about\/\n(?:[ \t]+.*\n?)+\n?/m, '');

export function manifestOf(dist: string): Manifest {
  if (!existsSync(join(dist, 'index.html'))) throw new Error(`There is no built site in ${dist}`);
  const files = readdirSync(dist, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dist, join(entry.parentPath, entry.name)).split('\\').join('/'))
    .toSorted();
  const shared = Buffer.from(withoutAboutRule(readFileSync(join(dist, '_headers'), 'utf8')));
  return { ...Object.fromEntries(files.map((file) => [file, hashOf(readFileSync(join(dist, file)))])), [SHARED_HEADERS]: hashOf(shared) };
}

export const git = (...args: string[]): string => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trim();

export function cleanCommit(): string {
  const changed = git('status', '--porcelain');
  if (changed) throw new Error(`Commit these files first:\n${changed}`);
  return git('rev-parse', 'HEAD');
}

const fileOf = (kind: Receipt['kind'], folder: string) => join(folder, `${kind}.json`);

export function writeReceipt(receipt: Receipt, folder = RECEIPTS): string {
  const file = fileOf(receipt.kind, folder);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(receipt, null, 1)}\n`);
  return file;
}

export function readReceipt(kind: Receipt['kind'], folder = RECEIPTS): Receipt {
  const file = fileOf(kind, folder);
  if (!existsSync(file)) throw new Error(`There is no ${file}. Run pnpm verify:${kind === 'full' ? 'site' : 'photos'} first.`);
  return JSON.parse(readFileSync(file, 'utf8')) as Receipt;
}
