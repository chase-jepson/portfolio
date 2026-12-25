import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import {
  PRIVATE_DATA, brokenRules, isPrivateDataMissing, isPrivateDataRequired, isSkippedWithout, parsePrivateData, privateRules,
} from './helpers/private-data';
import { realWords } from './landrace/markers';
import { loadBlocklist } from './landrace/name-guard';

const HERE = import.meta.filename;
const NOWHERE = join(import.meta.dirname, 'no-such-file');
const invented = parsePrivateData(
  JSON.stringify({
    platforms: ['quibblex'], vendorHashes: ['0'],
    rules: { page: [{ label: 'the secret cutoff', pattern: '\\b37\\b', allow: ['\\$37\\b'], catches: ['37 of them'] }, { label: 'an old name', pattern: 'zorvantic', catches: ['Zorvantic'] }] },
  }),
);

describe('private data that is missing', () => {
  test('is an error in my own repo and in a launch run, and a skip in a public clone', () => {
    expect(isPrivateDataRequired({}, HERE)).toBe(true);
    expect(isPrivateDataRequired({ REQUIRE_PRIVATE_DATA: '1' }, NOWHERE)).toBe(true);
    expect(isPrivateDataRequired({ LAUNCH: '1' }, NOWHERE)).toBe(true);
    expect(isPrivateDataRequired({}, NOWHERE)).toBe(false);
    expect(() => isSkippedWithout(NOWHERE, true)).toThrow(/is missing.*copy it from another worktree/);
    expect(isSkippedWithout(NOWHERE, false)).toBe(true);
    expect(isSkippedWithout(HERE, true)).toBe(false);
  });

  test('an empty list, or an old one without the part that a test asks for, is an error', () => {
    expect(() => parsePrivateData('{}')).toThrow(/not complete/);
    expect(() => parsePrivateData('{"platforms":["a"],"vendorHashes":["0"],"rules":{"page":[]}}')).toThrow(/not complete/);
    expect(() => privateRules('other', invented)).toThrow(/no part "other"/);
    expect(() => privateRules('page', null)).toThrow(/no private rules here/);
  });
});

test('the scan of every page never runs without its words, or with an empty list of names', () => {
  expect(() => realWords(invented)).toThrow(/no part "markers"/);
  expect(realWords(null)).toEqual({ platforms: [], markers: [] });
  const path = join(mkdtempSync(join(tmpdir(), 'names-')), 'names.json');
  writeFileSync(path, JSON.stringify({ exactNames: [], distinctiveTokens: [] }));
  expect(() => loadBlocklist(path)).toThrow(/is empty/);
});

test('a broken rule is named by its label, never by its word, and an allowed use passes', () => {
  const rules = privateRules('page', invented);
  expect(brokenRules('At least 37 of them, as in ZORVANTIC', rules)).toEqual(['the secret cutoff', 'an old name']);
  expect(brokenRules('It costs $37.', rules)).toEqual([]);
  expect(brokenRules('It costs $37, for 37 days.', rules)).toEqual(['the secret cutoff']);
});

test.skipIf(isPrivateDataMissing)('every private rule catches its own examples', () => {
  const wrong = Object.entries(PRIVATE_DATA!.rules).flatMap(([name, rules]) =>
    rules.flatMap((rule, index) => {
      const isRight = rule.catches.length > 0 && rule.catches.every((text) => brokenRules(text, [rule]).length === 1) && rule.passes.every((text) => brokenRules(text, [rule]).length === 0);
      return isRight ? [] : [`${name}, rule ${index + 1}: ${rule.label}`];
    }),
  );
  expect(wrong).toEqual([]);
  expect(PRIVATE_DATA!.platforms.length).toBeGreaterThanOrEqual(3);
});
