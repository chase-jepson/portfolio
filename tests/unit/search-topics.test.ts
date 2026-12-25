import { expect, test } from 'vitest';
import { contentEntries } from '../../scripts/site-pages.mjs';
import { CONSULTING_PAGES } from '../../src/data/consulting';
import { RETAIL, SKILLS, UNLISTED_TOPICS } from '../../src/data/search-topics';
import { search, type SearchEntry } from '../../src/lib/search';

const TOPICS = [...SKILLS, ...RETAIL, ...UNLISTED_TOPICS];
const slugs: string[] = contentEntries().map(({ slug }: { slug: string }) => slug);
const pages = CONSULTING_PAGES.map(({ slug }) => `/consulting/${slug}/`);
const entries: SearchEntry[] = [...slugs, ...pages].map((id) => ({
  id, title: '', stack: [], lines: [], topics: TOPICS.filter(({ projects }) => projects.includes(id)),
}));

test('every topic names projects or pages that exist, once each', () => {
  for (const { name, projects } of TOPICS) {
    expect(projects.filter((slug) => ![...slugs, ...pages].includes(slug)), name).toEqual([]);
    expect(new Set(projects).size, name).toBe(projects.length);
  }
  expect(new Set(TOPICS.map(({ name }) => name)).size).toBe(TOPICS.length);
});

test('every project is about something a visitor can look up', () => {
  expect(slugs.filter((slug) => !TOPICS.some(({ projects }) => projects.includes(slug)))).toEqual([]);
});

test('a topic and each of its other names find all of its projects', () => {
  for (const { name, words, projects } of TOPICS) {
    for (const query of [name, ...words]) {
      expect(search(entries, query).map(({ id }) => id), query).toEqual(expect.arrayContaining([...projects]));
    }
  }
});

test('the searches that recruiters and retailers type have an answer', () => {
  for (const query of ['POS', 'point of sale', 'AI', 'dashboards', 'migrations', 'SKU', 'discounts', 'vendors', 'training', 'UX', 'onboarding', 'ecommerce', 'cannabis', 'SKUs', 'taxes', 'golive', 'automated', 'iOS', 'data quality']) {
    expect(search(entries, query).length, query).toBeGreaterThan(0);
  }
});

test('real projects come first for the right reason, and no tool is claimed by accident', () => {
  const real: SearchEntry[] = contentEntries().map(({ slug, title, stack }: { slug: string; title: string; stack: string[] }) => ({
    id: slug, title, stack, lines: [], topics: TOPICS.filter(({ projects }) => projects.includes(slug)),
  }));
  const first = (query: string) => {
    const [top] = search(real, query);
    return top && [top.id, ...('items' in top.reason ? top.reason.items : [])];
  };
  expect(first('rocketlane')).toEqual(['launch-automation', 'Rocketlane']);
  expect(first('parabola')).toEqual(['migration-timeline', 'Parabola']);
  expect(first('api')).toEqual(['landrace-ops', 'FastAPI']);
  expect(first('suppliers')).toEqual(['distributor-migration', 'Suppliers']);
  expect(first('upsell')).toEqual(['recommendation-prototype', 'Upselling']);
  expect(first('iOS')).toEqual(['chido-guey', 'Mobile apps']);
  const ids = (query: string) => search(real, query).map(({ id }) => id);
  expect(ids('etl')).not.toContain('launch-automation');
  expect(ids('tax')).not.toContain('catalog-health-score');
  for (const query of ['python', 'react', 'hubspot', 'tableau']) expect(ids(query), query).toEqual([]);
});
