import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { contentEntries } from '../../scripts/site-pages.mjs';
import { SHOW_CONSULTING } from '../../src/data/consulting-switch';
import { byPlace } from '../../src/lib/work';
import { search, type Result } from '../../src/lib/search';
import { career } from '../../src/data/career';
import { site } from '../../src/data/site';
import { otherPages, toSearchEntry } from '../../src/lib/search-index';

const entries = (contentEntries() as { slug: string; kind: string; order: number }[])
  .map(({ slug, ...data }) => ({ id: slug, data, body: readFileSync(`src/content/projects/${slug}.md`, 'utf8').split(/^---$/m).slice(2).join('---') }))
  .toSorted((a, b) => a.data.kind.localeCompare(b.data.kind) || byPlace(a as never, b as never))
  .map((entry) => toSearchEntry(entry as never));
const results = (query: string): Result[] => search(entries, query);
const ids = (query: string) => results(query).map(({ id }) => id);

const AI_PRODUCTS = ['corc', 'use-ai', 'winston-adoption', 'winston-reports'];
const REPORTS = ['winston-reports', 'go-live-forecast', 'customer-health-score'];

const WANTED: Record<string, string[]> = {
  AI: AI_PRODUCTS,
  'AI tools': AI_PRODUCTS,
  'AI agents': AI_PRODUCTS,
  'developer tools': AI_PRODUCTS,
  Codex: ['corc', 'use-ai'],
  POS: ['sales-demo', 'catalog-rollout', 'customer-health-score', 'weedy'],
  'point of sale': ['sales-demo', 'catalog-rollout', 'customer-health-score', 'weedy'],
  reporting: REPORTS,
  dashboard: REPORTS,
  dashboards: REPORTS,
  metrics: REPORTS,
  Rocketlane: ['launch-automation', ...(SHOW_CONSULTING ? ['weedy'] : [])],
  leadership: ['migration-timeline', 'catalog-rollout'],
  'team management': ['migration-timeline', 'catalog-rollout'],
  implementation: ['catalog-rollout'],
  'head of implementation': ['catalog-rollout'],
  'implementation manager': ['catalog-rollout'],
  'product manager': ['catalog-rollout', 'prompt-to-product'],
  'senior product manager': ['catalog-rollout', 'prompt-to-product'],
  'data and analytics product manager': ['winston-reports'],
};

describe('the first results for what recruiters type', () => {
  test.each(Object.entries(WANTED))('%s', (query, wanted) => {
    expect(ids(query).slice(0, wanted.length)).toEqual(wanted);
  });
});

test('reports: Landrace Ops is the last project that is about them, and metrics has Winston Adoption', () => {
  for (const query of ['reporting', 'dashboard', 'metrics']) {
    const about = results(query).filter(({ reason }) => reason.kind === 'topic').map(({ id }) => id);
    expect(about.at(-1), query).toBe('landrace-ops');
  }
  expect(ids('metrics')).toContain('winston-adoption');
});

test('no result comes from a part of another word', () => {
  expect(ids('POS')).not.toContain('landrace-ops');
  expect(ids('POS')).not.toContain('launch-automation');
  const quoted = ['POS', 'team management', 'team', 'leadership'].flatMap((query) =>
    results(query).flatMap(({ reason }) => (reason.kind === 'line' ? [reason.text] : [])));
  for (const text of quoted) expect(text).toMatch(/\b(pos|teams?|team[’']s)\b/i);
});

test('the words of a sentence result stand in one sentence', () => {
  expect(ids('point of sale')).not.toContain('catalog-health-score');
});

test.runIf(SHOW_CONSULTING)('leadership also points to the consulting page on implementation', () => {
  expect(search(otherPages, 'leadership').map(({ id }) => id)).toContain('/consulting/customer-implementation/');
});

test.each([...new Set(career.map(({ company }) => company))])('a search for %s leads to my LinkedIn profile, my résumé and my career', (company) => {
  expect(search(otherPages, company).map(({ id }) => id)).toEqual(expect.arrayContaining([site.linkedin, site.resume, '/about/#career']));
});
