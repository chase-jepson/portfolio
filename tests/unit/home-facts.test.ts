import { expect, test } from 'vitest';
import { factOf } from '../../src/lib/home-facts';
import { readCopy, highlightText } from './helpers/project-copy';

const HOME = ['catalog-rollout', 'winston-reports', 'corc', 'weedy', 'go-live-forecast', 'bulk-price-update', 'distributor-migration'];
const MAX_WORDS = 9;

test.each(HOME)('%s has one short fact', (slug) => {
  expect(factOf(slug).split(/\s+/).filter((word) => /[\p{L}\d]/u.test(word)).length).toBeLessThanOrEqual(MAX_WORDS);
});

test('a project without a fact stops the build', () => {
  expect(() => factOf('use-ai')).toThrow('use-ai is on the home page but has no fact');
});

test.each(HOME)('%s: the page says the same numbers', (slug) => {
  const { why, how, highlights, summary } = readCopy(slug);
  const page = [summary, ...highlights.map(highlightText), why, how].join(' ').replace(/\bThree\b/gi, '3');
  for (const number of factOf(slug).match(/\b\w*\d+/g) ?? []) expect(page).toMatch(new RegExp(`\\b${number}\\b`));
});

test('the forecast does not claim the 31 launches: they had no date, so it missed them', () => {
  expect(factOf('go-live-forecast')).not.toContain('31');
});

test('the price update says that only a first group of retailers has it', () => {
  expect(factOf('bulk-price-update')).toContain('released to a first group of retailers');
});
