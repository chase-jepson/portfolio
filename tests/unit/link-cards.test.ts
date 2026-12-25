import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { linkCards } from '../../scripts/make-link-cards';
import made from '../../src/data/link-cards.json';

test('every link-preview card carries the words of its page today (if not: pnpm cards)', () => {
  const today = Object.fromEntries(Object.entries(linkCards()).map(([path, { image, title, text }]) => [path, { image, title, text }]));
  expect(made).toEqual(today);
});

test('every card is a 1200x630 PNG', () => {
  for (const { image } of Object.values(made)) {
    const bytes = readFileSync(new URL(`../../public${image}`, import.meta.url));
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], image).toEqual([1200, 630]);
  }
});
