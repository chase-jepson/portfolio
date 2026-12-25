import { describe, expect, test } from 'vitest';
import { projectSlugs, readCopy, wordCount, type ProjectCopy } from './helpers/project-copy';

const CEILINGS = { summary: 18, demoCaption: 15, why: 40, how: 90, demoSummary: 70 } as const;
const LABEL_CEILING = 10;

function tooLong(copy: ProjectCopy): string[] {
  const parts = Object.entries(CEILINGS).map(([part, most]) => ({ part, most, words: wordCount(copy[part as keyof typeof CEILINGS]) }));
  const labels = copy.highlights.map(({ label }) => ({ part: `highlight "${label}"`, most: LABEL_CEILING, words: wordCount(label) }));
  return [...parts, ...labels].filter(({ words, most }) => words > most).map(({ part, words, most }) => `${part}: ${words} words, at most ${most}`);
}

describe('every project page is short enough to read', () => {
  test.each(projectSlugs())('%s', (slug) => {
    expect(tooLong(readCopy(slug))).toEqual([]);
  });
});

test('a link counts by its words, and a dash or an arrow is no word', () => {
  expect(wordCount('I [asked in its forum](https://example.com/a-b). 13% → 90% – **done**')).toBe(8);
});
