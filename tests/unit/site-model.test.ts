import { existsSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { contentEntries } from '../../scripts/site-pages.mjs';
import { PREVIEWS, hasPreview } from '../../src/components/previews/registry';
import { GROUP_NAMES, WORK_GROUPS } from '../../src/data/work-groups';
import { HOME_COUNT, featured } from '../../src/lib/home-features';
import { PUBLIC_REPO } from '../../src/lib/public-repo';

interface Entry {
  slug: string;
  title: string;
  kind: 'work' | 'project';
  group?: string;
  homeOrder?: number;
  status?: string;
  summary: string;
  links?: { github?: string };
}

const entries = contentEntries() as Entry[];
const titleOf = (slug: string) => entries.find((entry) => entry.slug === slug)!.title;

const HOME = ['catalog-rollout', 'winston-reports', 'corc', 'weedy', 'go-live-forecast', 'bulk-price-update', 'distributor-migration'];
const MAX_SUMMARY = 140;

describe('the home page', () => {
  test('features the seven projects that the four reviewers agreed on for Chase, in this order', () => {
    const order = entries.filter(({ homeOrder }) => homeOrder).toSorted((a, b) => a.homeOrder! - b.homeOrder!);
    expect(order.map(({ slug, homeOrder }) => [homeOrder, slug])).toEqual(HOME.map((slug, i) => [i + 1, slug]));
  });

  test('has a scene for each of them', () => {
    expect(HOME.filter((slug) => !hasPreview(slug))).toEqual([]);
  });
});

describe('featured', () => {
  const sample = (orders: (number | undefined)[]) => orders.map((homeOrder, i) => ({ id: `p${i}`, data: { homeOrder } }));
  const good = sample([3, 1, 2, undefined, 4, 7, 6, 5]);
  const always = () => true;

  test('returns the features in order', () => {
    expect(HOME_COUNT).toBe(7);
    expect(featured(good, always).map(({ id }) => id)).toEqual(['p1', 'p2', 'p0', 'p4', 'p7', 'p6', 'p5']);
  });

  test.each([
    ['one is missing', sample([1, 2, 3, 4, 5, 6])],
    ['there is an eighth', sample([1, 2, 3, 4, 5, 6, 7, 8])],
    ['two share a place', sample([1, 2, 3, 4, 5, 6, 6])],
  ])('stops the build when %s', (_name, list) => {
    expect(() => featured(list, always)).toThrow('homeOrder must be 1 to 7, each once');
  });

  test('stops the build when a feature has no scene, and names it', () => {
    expect(() => featured(good, (id) => id !== 'p4')).toThrow('p4 is on the home page but has no preview scene');
  });
});

describe('the content', () => {
  test('every work entry is in one of the four groups, and the last one is Development', () => {
    expect(WORK_GROUPS).toEqual(['retail-product', 'implementation', 'data', 'development']);
    expect(GROUP_NAMES.development).toBe('Development');
    const groups: readonly string[] = WORK_GROUPS;
    expect(entries.filter(({ kind, group }) => kind === 'work' && !groups.includes(group!))).toEqual([]);
  });

  test('the renamed projects keep their addresses', () => {
    expect(titleOf('prompt-to-product')).toBe('Prototype to Product');
    expect(titleOf('recommendation-prototype')).toBe('Product Recommendation Engine');
    expect(titleOf('distributor-migration')).toBe('Distributor Migration Service');
    expect(titleOf('migration-rules')).toBe('Catalog Migration Service');
    expect(titleOf('launch-automation')).toBe('Implementation Automation');
  });

  test('only the recommendation engine is marked as a prototype', () => {
    expect(entries.filter(({ status }) => status === 'prototype').map(({ slug }) => slug)).toEqual(['recommendation-prototype']);
  });

  test('a project links only to the public copy of its code, never to its private repository', () => {
    const links = entries.flatMap(({ links }) => links?.github ?? []);
    expect(links).toContain('https://github.com/chase-jepson/chido-guey-app');
    expect(links.filter((link) => !PUBLIC_REPO.test(link))).toEqual([]);
    for (const name of ['chido-guey', 'landrace-ops', 'use-ai', 'corc-the-cyborg']) {
      expect(PUBLIC_REPO.test(`https://github.com/chase-jepson/${name}`), name).toBe(false);
      expect(PUBLIC_REPO.test(`https://github.com/chase-jepson/${name}/`), name).toBe(false);
    }
  });

  test('every summary is short enough for its card', () => {
    expect(entries.filter(({ summary }) => summary.length > MAX_SUMMARY).map(({ slug }) => slug)).toEqual([]);
  });
});

test('every scene in the registry belongs to a project, and its file exists', () => {
  const slugs = entries.map(({ slug }) => slug);
  for (const [slug, component] of Object.entries(PREVIEWS)) {
    expect(slugs).toContain(slug);
    expect(existsSync(`src/components/previews/${component}.astro`), component).toBe(true);
  }
});
