import { expect, test } from 'vitest';
import { byEmployer, career, demoOf, formatWhen, period } from '../../src/data/career';
import { brokenRules, isPrivateDataMissing, privateRules } from './helpers/private-data';

const EXPECTED = [
  ['oregon-state', 'BS, Supply Chain and Merchandising Management', '2010', '2015'],
  ['williston-data-analyst', 'Data Analyst + Executive Assistant to SVP', '2015-06', '2017-09'],
  ['showgrow-inventory-manager', 'Inventory Manager', '2018-01', '2019-07'],
  ['weedmaps-pos-implementation-specialist', 'POS Implementation Specialist II', '2019-07', '2021-04'],
  ['treez-implementation-manager', 'Implementation Manager', '2021-04', '2022-07'],
  ['treez-senior-business-operations-analyst', 'Senior Business Operations Analyst', '2022-07', '2024-03'],
  ['treez-product-operations-manager', 'Product Operations Manager', '2024-03', '2025-05'],
  ['treez-product-manager-catalog', 'Product Manager, Catalog', '2025-05', '2026-05'],
  ['treez-product-manager-platform-systems-automation', 'Product Manager, Platform Systems & Automation (working title)', '2026-05', 'present'],
] as const;

test('nine stops, oldest to newest, with the titles and dates that every place shares', () => {
  expect(career.map(({ id, title, start, end }) => [id, title, start, end])).toEqual(EXPECTED);
});

test('the newest title says it is a working title', () => {
  expect(career.at(-1)!.title).toMatch(/\(working title\)$/);
});

test('every stop has one sentence, in the first person', () => {
  for (const stop of career) {
    expect(stop.line, stop.id).toMatch(/^I /);
    expect(stop.line.split(/[.!?](\s|$)/).filter((part) => part.trim()).length, stop.id).toBe(1);
  }
});

test('the short lines are word for word the approved ones', () => {
  expect(career.map(({ line }) => line)).toEqual([
    'I studied supply chain and merchandising: how a store decides what to carry, and how it gets there.',
    'I built SQL reports and real-time dashboards, helped merge legacy systems and kept our software rollout on track with a daily schedule and training materials.',
    'I managed inventory, built Metabase dashboards to guide buying decisions and trained every new hire on the point-of-sale system.',
    'I brought 500+ dispensaries onto a point of sale.',
    'I took stores live, and wrote the training for the people who came next.',
    'I built Salesforce tools for the teams that launch and look after stores, and one of them danced.',
    'I moved stores’ data between systems, then taught someone else to do it.',
    'I ran the rollout that moved stores to a new catalog.',
    'I design the tools, direct the AI agents that build them, and check the results with code.',
  ]);
});

test('Treez is named once, above its five stops', () => {
  const employers = byEmployer(career);
  expect(employers.map(({ company, stops }) => [company, stops.length])).toEqual([
    ['Oregon State University', 1],
    ['Williston Financial Group', 1],
    ['ShowGrow', 1],
    ['Weedmaps', 1],
    ['Treez', 5],
  ]);
  expect(employers.flatMap(({ stops }) => stops)).toEqual(career);
});

test('only stops in a row are joined: a return to an old employer is a new entry', () => {
  const [a, b] = [career[0]!, career[1]!];
  expect(byEmployer([a, b, a]).map(({ company }) => company)).toEqual([a.company, b.company, a.company]);
});

test('ids are unique and safe in a URL fragment', () => {
  const ids = career.map(({ id }) => id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
});

const texts = career.flatMap(({ line, title, company }) => [line, title, company]);

test('no line holds a phone number or money', () => {
  for (const text of texts) {
    expect(text).not.toMatch(/\(?\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}/);
    expect(text).not.toMatch(/\$\s?\d|\bARR\b|\bK\/year\b/);
  }
});

test.skipIf(isPrivateDataMissing)('no line holds a private figure, or a name the site must not say', () => {
  expect(brokenRules(texts.join('\n'), privateRules('career'))).toEqual([]);
});

test('a stop holds only what a page shows: the longer résumé lines stay out of the repo', () => {
  const shown = ['id', 'company', 'place', 'title', 'start', 'end', 'line', 'demo'];
  expect(career.flatMap((stop) => Object.keys(stop)).filter((key) => !shown.includes(key))).toEqual([]);
});

test('a demo link shows only when its page is in the build', () => {
  const weedy = career.find(({ demo }) => demo?.slug === 'weedy')!;
  expect(demoOf(weedy, new Set(['weedy']))).toEqual({ slug: 'weedy', label: 'Meet Weedy' });
  expect(demoOf(weedy, new Set(['use-ai']))).toBeUndefined();
  expect(demoOf(career[0]!, new Set(['weedy']))).toBeUndefined();
});

test('dates read as words', () => {
  expect(formatWhen('2026-05')).toBe('May 2026');
  expect(formatWhen('2010')).toBe('2010');
  expect(career.map(period)).toEqual([
    '2010 – 2015', 'Jun 2015 – Sep 2017', 'Jan 2018 – Jul 2019', 'Jul 2019 – Apr 2021', 'Apr 2021 – Jul 2022',
    'Jul 2022 – Mar 2024', 'Mar 2024 – May 2025', 'May 2025 – May 2026', 'Since May 2026',
  ]);
});
