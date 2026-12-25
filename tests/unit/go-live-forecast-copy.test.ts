import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { printedSum } from '../../src/demos/go-live-forecast/mix';
import { buildModel, type StoreFile } from '../../src/demos/go-live-forecast/model';
import { leadResults } from '../../src/lib/lead-line';
import { highlightText, readCopy } from './helpers/project-copy';

test('the page says what the forecast missed, and makes no claim about how well it did', () => {
  const { why, how, highlights } = readCopy('go-live-forecast');
  expect(how).toContain("31 launches came from stores with no date, and the forecast couldn't see them.");
  expect([why, how, ...highlights.map(highlightText)].join('\n')).not.toMatch(/\b(close|accurate|good sign|proven?)\b/i);
});

test('a visitor with a calculator gets the forecast that the page shows', () => {
  const model = buildModel(JSON.parse(readFileSync('src/demos/go-live-forecast/data/stores.json', 'utf8')) as StoreFile);
  const { terms, result } = printedSum(model);
  const total = terms.reduce((sum, { count, launched, signed }) => sum + (count * launched) / signed, model.liveDays.length);
  expect(total.toFixed(1)).toBe(String(result));
  expect(result).toBe(45.7);
});

test('the first words name a tab that is there at the start, and the 31 belongs to the real forecast', () => {
  const { demoCaption, highlights } = readCopy('go-live-forecast');
  expect(demoCaption).toMatch(/^Choose “Close the gap”/);
  expect(demoCaption).toMatch(/every number is invented/i);
  expect(highlights.map(highlightText)).toContain('31 real launches it missed: no date yet');
  expect(leadResults(highlights).map(({ value }) => value)).toEqual(['Q2 2023', 'past launches']);
});
