import { expect, test } from 'vitest';
import { contentEntries } from '../../scripts/site-pages.mjs';
import { curlAll, curlQuotes } from '../../src/lib/curly';

test.each([
  ["Treez's system didn't ask", 'Treez’s system didn’t ask'],
  ['A leaf says "High, I\'m Weedy!" Pick a job', 'A leaf says “High, I’m Weedy!” Pick a job'],
  ['("Done") failed', '(“Done”) failed'],
  ['“Done” isn’t new', '“Done” isn’t new'],
])('%s', (straight, curly) => expect(curlQuotes(straight)).toBe(curly));

test('reaches the lists and the highlights, and leaves numbers and addresses alone', () => {
  const entry = { order: 3, arch: ["The retailer's rules"], highlights: [{ countTo: 4, label: "isn't" }], links: { github: 'https://github.com/a/b' } };
  expect(curlAll(entry)).toEqual({ order: 3, arch: ['The retailer’s rules'], highlights: [{ countTo: 4, label: 'isn’t' }], links: { github: 'https://github.com/a/b' } });
});

test('no project field reaches a page with a straight quote', () => {
  expect(JSON.stringify(contentEntries().map((entry) => Object.values(entry))).replaceAll('\\"', '§')).not.toMatch(/\w'\w|§/);
});
