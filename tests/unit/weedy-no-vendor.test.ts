import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { expect, test } from 'vitest';
import { PRIVATE_DATA, isPrivateDataMissing } from './helpers/private-data';
import { hashName, tokensAndNgrams } from './landrace/name-guard';

const VENDOR = new Set(PRIVATE_DATA?.vendorHashes);
const DATA = 'src/demos/weedy/data';
const SOURCES = ['src/demos/weedy', 'src/demos/salesforce', 'src/content/projects/weedy.md'];
const TEXT = new Set(['.ts', '.json', '.css', '.md', '.astro']);

const names = (text: string) => tokensAndNgrams(text).filter((gram) => VENDOR.has(hashName(gram)));
const mask = (path: string) => path.replace(/[A-Za-z0-9]+/g, (word) => (VENDOR.has(hashName(word)) ? '<name>' : word));

function strings(value: unknown, path: string): [string, string][] {
  if (typeof value === 'string') return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((one, index) => strings(one, `${path}[${index}]`));
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, one]) => [[`${path}.${key} (key)`, key] as [string, string], ...strings(one, `${path}.${key}`)]);
  }
  return [];
}

const files = (path: string): string[] =>
  statSync(path).isDirectory() ? readdirSync(path).flatMap((name) => files(join(path, name))) : TEXT.has(extname(path)) ? [path] : [];

test.skipIf(isPrivateDataMissing)('no label, line, or id in the Weedy data names the license-data company', () => {
  const found = readdirSync(DATA).flatMap((file) =>
    strings(JSON.parse(readFileSync(join(DATA, file), 'utf8')), file).filter(([, text]) => names(text).length > 0).map(([path]) => mask(path)),
  );
  expect(found).toEqual([]);
});

test.skipIf(isPrivateDataMissing)('no file a visitor can read names it either', () => {
  const found = SOURCES.flatMap(files).filter((file) => names(readFileSync(file, 'utf8')).length > 0);
  expect(found).toEqual([]);
});
