import { renderToString } from 'preact-render-to-string';
import { describe, expect, test } from 'vitest';
import { DispensaryPicker } from '../../../src/demos/landrace/app/DispensaryPicker';
import { PhonePicker } from '../../../src/demos/landrace/app/PhonePicker';
import { SummaryCards } from '../../../src/demos/landrace/app/SummaryCards';
import { buildStoreCards } from '../../../src/demos/landrace/app/store-cards';
import { PICKABLE_IDS } from '../../../src/demos/landrace/fixture/generate';
import market from '../../../src/demos/landrace/fixture/market.json';
import type { MarketFixture, MenuItem } from '../../../src/demos/landrace/fixture/types';
import { DemoReportView } from '../../../src/demos/landrace/report/DemoReportView';
import { DEMO_TABS } from '../../../src/demos/landrace/report/ReportTabs';
import { buildReport } from '../../../src/demos/landrace/score/build-report';
import { selectCohort } from '../../../src/demos/landrace/score/cohort';
import { REPORT_NOW } from '../../../src/demos/landrace/score/constants';

const fixture = market as MarketFixture;
const reportFor = (id: string) => buildReport(fixture, id, new Date(REPORT_NOW));
const textOf = (html: string) => html.replace(/<!--.*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

const screens = (id: string): string[] => [
  ...DEMO_TABS.map((t) => textOf(renderToString(<DemoReportView report={reportFor(id)} activeTab={t.id} onSelectTab={() => {}} />))),
  textOf(renderToString(<SummaryCards report={reportFor(id)} />)),
];
const stores = buildStoreCards(fixture);
const pickers = [
  textOf(renderToString(<DispensaryPicker stores={stores} pickedId={null} onPick={() => {}} headingRef={null} />)),
  textOf(renderToString(<PhonePicker stores={stores} onPick={() => {}} />)),
];

const MENU_AGE = [
  /menu[^.]{0,30}\b(old|aging|stale|out of date|last changed|last updated)\b/i,
  /\b(old|oldest|aging|stale|stalest|newer) menus?\b/i,
  /last (change|update)|updated \d+ days?|\bdays? (ago|old)\b|update your menu/i,
  /\b(stale|old|aging) (prices?|stock|inventory)\b|\b(prices?|stock|inventory) (is|are) (stale|old)\b/i,
];

describe('only descriptions and photos can be stale', () => {
  test.each(PICKABLE_IDS)('%s: no screen calls a menu, a price, or stock old', (id) => {
    for (const text of screens(id)) for (const pattern of MENU_AGE) expect(text).not.toMatch(pattern);
  });

  test('neither picker does', () => {
    for (const text of pickers) for (const pattern of MENU_AGE) expect(text).not.toMatch(pattern);
  });

  test.each([
    'The menu last changed 43 days ago', 'Update your menu more often', 'Great content, aging menu', 'updated 26 days ago',
    'The oldest menu nearby', 'The menu is also a month old', 'stale prices',
  ])('the check catches "%s"', (planted) => {
    expect(MENU_AGE.some((pattern) => pattern.test(planted))).toBe(true);
  });
});

describe('every freshness number, counted again from the menus', () => {
  const withContent = (items: readonly MenuItem[]) => items.filter((i) => i.description !== '' || i.imageUrl !== '');
  const itemsOf = (id: string) => fixture.stores.find((s) => s.id === id)!.scrape.items;
  const staleIn = (items: readonly MenuItem[]) => withContent(items).filter((i) => i.contentAgeDays! >= 183);
  const freshShare = (items: readonly MenuItem[]) => 100 * (1 - staleIn(items).length / withContent(items).length);

  test.each(PICKABLE_IDS)('%s: the score, its inputs, the card, and every row of the leaderboard', (id) => {
    const report = reportFor(id);
    const dimension = report.dimensions.find((d) => d.key === 'menu_freshness')!;
    const [mine, stale] = [withContent(itemsOf(id)), staleIn(itemsOf(id))];
    expect(dimension.home_score).toBeCloseTo(freshShare(itemsOf(id)), 1);
    expect(dimension.evidence).toEqual({
      content_sku_count: mine.length, stale_content_pct: Math.round((1000 * stale.length) / mine.length) / 10,
    });
    for (const s of selectCohort(fixture, id)) {
      const row = report.leaderboard.find((r) => r.dispensary_id === s.id)!;
      expect(row.dimensions!.menu_freshness, s.id).toBeCloseTo(freshShare(s.scrape.items), 1);
    }
    const card = report.improvements.find((i) => i.dimension === 'menu_freshness');
    if (!card) return;
    const isComplete = (i: MenuItem) => i.description.trim().length >= 40 && i.imageUrl !== '';
    const [complete, old] = [mine.filter(isComplete), stale.filter(isComplete)];
    expect(card.title).toBe(`Refresh stale descriptions and photos on ${old.length} SKUs`);
    expect(card.observation).toContain(`On ${old.length} of the ${complete.length} SKUs with a photo and a description of 40+ characters,`);
    expect(card.observation).toContain(`${stale.length - old.length} more stale SKUs still need a photo or a longer description.`);
  });
});

describe('a dimension tab never says that all is well while the store is behind', () => {
  const FINE = 'Nothing to fix here. You are at or above the nearby median on this dimension.';
  const TABS = [['pricing', 'menu_prices'], ['descriptions', 'descriptions_and_photos'], ['freshness', 'menu_freshness']] as const;
  const blankStore = (id: string): MarketFixture => ({
    ...fixture,
    stores: fixture.stores.map((s) =>
      s.id === id
        ? { ...s, scrape: { ...s.scrape, items: s.scrape.items.map((i) => ({ ...i, description: '', imageUrl: '', contentAgeDays: null })) } }
        : s,
    ),
  });
  const cases = [
    ...PICKABLE_IDS.map((id) => [id, reportFor(id)] as const),
    ['store-04 with no descriptions and no photos', buildReport(blankStore('store-04'), 'store-04', new Date(REPORT_NOW))] as const,
  ];

  test.each(cases)('%s', (_, report) => {
    for (const [tab, key] of TABS) {
      const { home_score: own, cohort_median: nearby } = report.dimensions.find((d) => d.key === key)!;
      const text = textOf(renderToString(<DemoReportView report={report} activeTab={tab} onSelectTab={() => {}} />));
      expect(text.includes(FINE), tab).toBe(own! >= nearby!);
    }
  });

  test('a card that raises two dimensions shows on both tabs, and names both', () => {
    const [first] = reportFor('store-02').improvements;
    expect(first).toMatchObject({ dimension: 'descriptions_and_photos', also_dimensions: ['menu_freshness'] });
    for (const tab of ['descriptions', 'freshness'] as const) {
      const text = textOf(renderToString(<DemoReportView report={reportFor('store-02')} activeTab={tab} onSelectTab={() => {}} />));
      expect(text, tab).toContain(first!.title);
      expect(text, tab).toContain(`Descriptions and photos, Content freshness ${first!.impact_label} overall`);
    }
  });

  test('behind, with no card for it: the tab says so', () => {
    const report = { ...reportFor('store-05'), improvements: [] };
    const text = textOf(renderToString(<DemoReportView report={report} activeTab="freshness" onSelectTab={() => {}} />));
    expect(text).toContain('You are behind the nearby median here. Your action plan has no step for it yet.');
  });
});

test.each(PICKABLE_IDS)('%s: the Freshness tab says where its dates come from', (id) => {
  const text = textOf(renderToString(<DemoReportView report={reportFor(id)} activeTab="freshness" onSelectTab={() => {}} />));
  expect(text.split("Edit dates are invented. The live product can't see them.")).toHaveLength(2);
});
