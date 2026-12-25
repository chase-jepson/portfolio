import { describe, expect, test } from 'vitest';
import { isLeadOfLabel, leadResults, MAX_LEADS } from '../../src/lib/lead-line';
import { projectSlugs, readCopy } from './helpers/project-copy';

const lineOf = (slug: string) =>
  leadResults(readCopy(slug).highlights).map(({ value, words }) => `${value} ${words}`.trim());

const ROLE_ONLY = ['brand-cleanup', 'help-inside-the-app', 'migration-rules', 'recommendation-prototype'];
const MOST_CHARACTERS = 135;

describe('the line above the demo', () => {
  test('a lead is the start of its own label, in whole words', () => {
    const label = 'in use, until June 2025';
    expect(isLeadOfLabel({ value: '2.5 years', label, lead: 'in use' })).toBe(true);
    expect(isLeadOfLabel({ value: '2.5 years', label, lead: '' })).toBe(true);
    expect(isLeadOfLabel({ value: '2.5 years', label })).toBe(true);
    expect(isLeadOfLabel({ value: '2.5 years', label, lead: 'in us' })).toBe(false);
    expect(isLeadOfLabel({ value: '2.5 years', label, lead: 'in daily use' })).toBe(false);
  });

  test('a plain word starts small, and a name or a quarter stays', () => {
    const start = (value: string) => leadResults([{ value, label: 'x', lead: '' }])[0]!.value;
    expect(['All 404', 'A blind spot', 'Released', 'Q2 2023', '13% → 90%'].map(start)).toEqual([
      'all 404', 'a blind spot', 'released', 'Q2 2023', '13% → 90%',
    ]);
  });

  test('Weedy shows the two that Chase named', () => {
    expect(readCopy('weedy').role).toBe('Designed + built');
    expect(lineOf('weedy')).toEqual(['all 404 store launches', '2.5 years in use']);
  });

  test('pages without a result show the role alone', () => {
    expect(projectSlugs().filter((slug) => lineOf(slug).length === 0)).toEqual(ROLE_ONLY);
  });

  test.each(projectSlugs())('%s: two results at most, each from its own highlight, in one line', (slug) => {
    const { role, roleShort = role, highlights } = readCopy(slug);
    expect(highlights.filter((highlight) => !isLeadOfLabel(highlight))).toEqual([]);
    expect(lineOf(slug).length).toBeLessThanOrEqual(MAX_LEADS);
    expect([roleShort, ...lineOf(slug)].join(' · ').length).toBeLessThanOrEqual(MOST_CHARACTERS);
  });
});
