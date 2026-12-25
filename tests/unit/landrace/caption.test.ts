import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { projectSections } from '../../../src/components/project/sections';

const PAGE = fileURLToPath(new URL('../../../src/content/projects/landrace-ops.md', import.meta.url));

const page = readFileSync(PAGE, 'utf8');
const folded = (field: string) =>
  (new RegExp(`^${field}: >-\\n((?:[ ]{2}.*\\n)+)`, 'm').exec(page)?.[1] ?? '').replace(/\s+/g, ' ').trim();
const flat = folded('demoCaption');

test('the text version says what a phone shows, what is simplified, and that the live product has no edit dates', () => {
  const summary = folded('demoSummary');
  expect(summary).toContain('The lessons are abridged, and the scoring is simplified.');
  expect(summary).toContain("It uses invented edit dates, which the live product can't see.");
  expect(summary).toMatch(/On a phone, the report is a short summary\.$/);
});

test('the caption and the text version name both parts, the academy first, because the demo opens there', () => {
  expect(flat).toBe('Take a short lesson, or scan an invented store against its neighbors.');
  const summary = folded('demoSummary');
  expect(summary.search(/academy/i)).toBeGreaterThanOrEqual(0);
  expect(summary.indexOf('Market Scan')).toBeGreaterThan(summary.search(/academy/i));
});

test('the old course preview is gone from the page: the lesson lives in the demo now', () => {
  expect(Object.keys(projectSections)).not.toContain('landrace-ops');
});

test('the home index hint names the lesson first, as the demo does, and the scan that its preview shows', () => {
  expect(/^hint: (.+)$/m.exec(page)?.[1]).toBe('take a lesson or scan');
});

test('links to the public copy, and to no other repo', () => {
  expect(page.match(/github\.com\/[\w/-]+/g)).toEqual(['github.com/chase-jepson/landrace-ops-app']);
});
