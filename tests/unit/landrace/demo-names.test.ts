import { describe, expect, expectTypeOf, test } from 'vitest';
import market from '../../../src/demos/landrace/fixture/market.json';
import { PICKABLE_IDS } from '../../../src/demos/landrace/fixture/generate';
import type { MarketFixture } from '../../../src/demos/landrace/fixture/types';
import { DEMO_TABS, type DemoTabId } from '../../../src/demos/landrace/report/ReportTabs';
import {
  DIMENSION_LABELS, DIMENSION_ORDER, type DimensionKey, type ReportPayload,
} from '../../../src/demos/landrace/report/lib/report';
import { buildReport } from '../../../src/demos/landrace/score/build-report';
import { DEMO_DIMENSIONS, REPORT_NOW } from '../../../src/demos/landrace/score/constants';

const DIMENSIONS = ['menu_details', 'descriptions_and_photos', 'menu_prices', 'menu_breadth', 'menu_freshness'] as const;
const TABS = ['summary', 'leaderboard', 'pricing', 'descriptions', 'freshness', 'improvements'] as const;

const notAllowed = (names: readonly string[], allowed: readonly string[]) => [
  ...new Set(names.filter((name) => !allowed.includes(name))),
];

const dimensionNamesIn = (report: ReportPayload): string[] => [
  ...report.dimensions.flatMap((d) => [String(d.key), String(d.dimension)]),
  ...report.improvements.flatMap((i) => [String(i.dimension), String(i.id).replace(/^imp-/, ''), ...(i.also_dimensions ?? [])]),
  ...report.leaderboard.flatMap((row) => Object.keys(row.dimensions ?? {})),
];

const reports = PICKABLE_IDS.map(
  (id) => [id, buildReport(market as MarketFixture, id, new Date(REPORT_NOW))] as const,
);

describe('the demo uses only its own names', () => {
  test('dimension keys: the type, the labels, and both lists', () => {
    expectTypeOf<DimensionKey>().toEqualTypeOf<(typeof DIMENSIONS)[number]>();
    expect(notAllowed(Object.keys(DIMENSION_LABELS), DIMENSIONS)).toEqual([]);
    expect(notAllowed([...DIMENSION_ORDER, ...DEMO_DIMENSIONS], DIMENSIONS)).toEqual([]);
  });

  test.each(reports)('%s: the payload', (_, report) => {
    expect(notAllowed(dimensionNamesIn(report), DIMENSIONS)).toEqual([]);
  });

  test('tab ids', () => {
    expectTypeOf<DemoTabId>().toEqualTypeOf<(typeof TABS)[number]>();
    expect(notAllowed(DEMO_TABS.map((tab) => tab.id), TABS)).toEqual([]);
  });

  test('an invented name is caught in every place a payload can hold one', () => {
    const [, report] = reports[0] as (typeof reports)[number];
    const added = 'shelf_sparkle';
    const planted: ReportPayload[] = [
      { ...report, dimensions: [{ key: added as DimensionKey, dimension: 'menu_prices', weight: 0, evidence: {} }] },
      { ...report, dimensions: [{ key: 'menu_prices', dimension: added, weight: 0, evidence: {} }] },
      { ...report, improvements: [{ id: 'imp-menu_prices', dimension: added }] },
      { ...report, improvements: [{ id: `imp-${added}`, dimension: 'menu_prices' }] },
      { ...report, improvements: [{ id: 'imp-menu_prices', dimension: 'menu_prices', also_dimensions: [added as DimensionKey] }] },
      { ...report, leaderboard: [{ name: 'x', dimensions: Object.fromEntries([[added, 1]]) }] },
    ];
    for (const payload of planted) expect(notAllowed(dimensionNamesIn(payload), DIMENSIONS)).toEqual([added]);
  });
});
