import { expect, test } from 'vitest';
import { FIELD_LINKS } from '../../src/demos/catalog-health-score/data/numbers';
import { readCopy } from './helpers/project-copy';

test('the page credits the Chrome extension, and says how far it got and what the links prove', () => {
  const { how, highlights } = readCopy('catalog-health-score');
  expect(how).toMatch(/^I built a Chrome extension with Claude Code\./);
  expect(how).toContain("they don't prove that a better listing sells more. It stayed a proof of concept.");
  expect(how).toContain('The color limits are examples.');
  expect(highlights.at(-1)).toEqual({ value: 'Proof of concept', label: 'one customer team tried it' });
});

test('the page opens with the surprise, and the analysis in the demo bears it out', () => {
  expect(readCopy('catalog-health-score').summary).toBe('I gave indica, sativa or hybrid no points. In six months of online sales, only photos ranked higher.');
  const classification = FIELD_LINKS.find(({ field }) => field === 'Has a classification')!;
  expect(FIELD_LINKS.filter(({ index }) => index > classification.index).map(({ field }) => field)).toEqual(['Has a photo']);
});
