import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const PAGE = readFileSync('src/content/projects/brand-cleanup.md', 'utf8');
const [, front, body] = PAGE.split(/^---$/m) as [string, string, string];
const field = (name: string) => new RegExp(`^${name}: (?:>-\\n)?((?:.*\\n)(?:  .*\\n)*)`, 'm').exec(front)![1]!;
const section = (name: string) => body.split(`## ${name}`)[1]!.split('## ')[0]!;
const wordsIn = (text: string) => text.trim().split(/\s+/).length;

test.each([
  ['why', () => section('Why it matters'), 40],
  ['how', () => section('How it works'), 90],
  ['caption', () => field('demoCaption'), 15],
  ['summary', () => field('summary'), 18],
  ['text version of the demo', () => field('demoSummary'), 70],
] as const)('the %s stays under its ceiling', (_name, text, most) => {
  const count = wordsIn(text());
  expect(count).toBeGreaterThan(5);
  expect(count, text()).toBeLessThanOrEqual(most);
});

test('the visible caption says that the brands are invented', () => {
  expect(field('demoCaption')).toMatch(/invented/);
});
