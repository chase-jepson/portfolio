import { describe, expect, expectTypeOf, test } from 'vitest';
import market from '../../../src/demos/landrace/fixture/market.json';
import { EMPTY_CATEGORY_STORE, PICKABLE_IDS } from '../../../src/demos/landrace/fixture/generate';
import type { FixtureStore, MarketFixture } from '../../../src/demos/landrace/fixture/types';
import { buildReport } from '../../../src/demos/landrace/score/build-report';
import { REPORT_NOW } from '../../../src/demos/landrace/score/constants';
import { selectCohort } from '../../../src/demos/landrace/score/cohort';
import { EVIDENCE_LABELS, PERCENT_KEYS } from '../../../src/demos/landrace/score/evidence';
import { median } from '../../../src/demos/landrace/score/metrics';
import { buildScrapePayload } from '../../../src/demos/landrace/score/scrape-payload';
import { DEMO_DIMENSIONS } from '../../../src/demos/landrace/score/constants';
import { DIMENSION_LABELS, DIMENSION_ORDER, type ReportPayload } from '../../../src/demos/landrace/report/lib/report';
import { reportSchema } from './report-schema';

const fixture = market as MarketFixture;
const NOW = new Date(REPORT_NOW);
const build = (id: string) => buildReport(fixture, id, NOW);

function numbersIn(value: unknown): number[] {
  if (typeof value === 'number') return [value];
  if (Array.isArray(value)) return value.flatMap(numbersIn);
  if (value && typeof value === 'object') return Object.values(value).flatMap(numbersIn);
  return [];
}

function stringsIn(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(stringsIn);
  if (value && typeof value === 'object') return Object.values(value).flatMap(stringsIn);
  return [];
}

describe('buildReport', () => {
  test('returns ReportPayload', () => expectTypeOf(buildReport).returns.toEqualTypeOf<ReportPayload>());

  test.each(PICKABLE_IDS)('%s: passes the schema, every number is finite, no placeholder text', (id) => {
    const report = build(id);
    expect(reportSchema.safeParse(report).error).toBeUndefined();
    for (const n of numbersIn(report)) expect(Number.isFinite(n)).toBe(true);
    for (const text of stringsIn(report)) expect(text).not.toMatch(/NaN|undefined|null|Infinity|\[object/);
  });

  test.each(PICKABLE_IDS)('%s: 11 rows, one home, ranks follow the displayed score, ties share a rank', (id) => {
    const report = build(id);
    const rows = report.leaderboard;
    expect(rows).toHaveLength(11);
    expect(rows.filter((r) => r.is_home)).toHaveLength(1);
    const shown = rows.map((r) => Math.round(r.overall_score as number));
    expect(shown).toEqual([...shown].sort((a, b) => b - a));
    rows.forEach((row, i) => {
      const better = shown.filter((s) => s > (shown[i] as number)).length;
      expect(row.rank).toBe(1 + better);
    });
    for (let i = 1; i < rows.length; i += 1) {
      if (shown[i] === shown[i - 1]) expect((rows[i - 1]?.dispensary_id as string) < (rows[i]?.dispensary_id as string)).toBe(true);
    }
    expect(rows.find((r) => r.is_home)?.rank).toBe(report.rank);
    expect(rows.find((r) => r.is_home)?.miles).toBe(0);
  });

  test.each(PICKABLE_IDS)('%s: overall is the mean of the five dimensions; cohort median is the competitors\'', (id) => {
    const report = build(id);
    const mean = report.dimensions.reduce((sum, d) => sum + (d.home_score as number), 0) / report.dimensions.length;
    expect(Math.abs((report.overall_score as number) - mean)).toBeLessThanOrEqual(0.05);
    const competitors = report.leaderboard.filter((r) => !r.is_home).map((r) => r.overall_score as number);
    expect(competitors).toHaveLength(10);
    expect(Math.abs((report.cohort_median as number) - (median(competitors) as number))).toBeLessThanOrEqual(0.0501);
    expect(report.cohort_size).toBe(10);
  });

  test.each(PICKABLE_IDS)('%s: improvements sort by lift, at most 3 now, hygiene only later', (id) => {
    const { improvements } = build(id);
    const lifts = improvements.map((i) => i.estimated_impact as number);
    expect(lifts).toEqual([...lifts].sort((a, b) => b - a));
    expect(improvements.filter((i) => i.bucket === 'now').length).toBeLessThanOrEqual(3);
    for (const card of improvements) {
      expect(card.tier === 'hygiene').toBe(card.bucket === 'later');
      expect(card.tier).toBe((card.estimated_impact as number) >= 1 ? 'action' : 'hygiene');
    }
    const actions = improvements.filter((i) => i.tier === 'action');
    expect(actions.slice(0, 3).every((i) => i.bucket === 'now')).toBe(true);
    expect(actions.slice(3).every((i) => i.bucket === 'next')).toBe(true);
  });

  test.each(PICKABLE_IDS)('%s: below the competitor median on 2+ dimensions, so 2+ cards and 1+ action', (id) => {
    const report = build(id);
    const below = report.dimensions.filter((d) => !d.thin_note && (d.home_score as number) < (d.cohort_median as number));
    expect(below.length).toBeGreaterThanOrEqual(2);
    expect(report.improvements.length).toBeGreaterThanOrEqual(2);
    expect(report.improvements.some((i) => i.tier === 'action')).toBe(true);
    const belowKeys = below.map((d) => d.key);
    for (const card of report.improvements) expect(belowKeys).toContain(card.dimension);
    const covered = report.improvements.flatMap((i) => [i.dimension, ...(i.also_dimensions ?? [])]);
    expect(belowKeys.filter((key) => !covered.includes(key))).toEqual([]);
  });

  test.each(PICKABLE_IDS)('%s: home_store matches the fixture; evidence keys are labeled', (id) => {
    const report = build(id);
    const store = fixture.stores.find((s) => s.id === id) as FixtureStore;
    expect(report.home_store).toEqual({ id, name: store.name, city: store.city, state: store.state });
    const keys = report.dimensions.flatMap((d) => Object.keys(d.evidence));
    for (const key of keys) expect(EVIDENCE_LABELS[key]).toBeTruthy();
    expect(new Set(keys)).toEqual(new Set(Object.keys(EVIDENCE_LABELS)));
    expect([...PERCENT_KEYS].every((k) => k.endsWith('_pct'))).toBe(true);
  });

  test.each(PICKABLE_IDS)('%s: every card has a title, observation, and action', (id) => {
    for (const card of build(id).improvements) {
      expect(card.title?.trim()).toBeTruthy();
      expect(card.observation?.trim()).toBeTruthy();
      expect(card.action?.trim()).toBeTruthy();
    }
  });

  test('store-09 sits in a pickable cohort; the edible average counts its missing edibles as 0', () => {
    const id = PICKABLE_IDS.find((p) => selectCohort(fixture, p).some((s) => s.id === EMPTY_CATEGORY_STORE)) as string;
    expect(id).toBeDefined();
    const report = build(id);
    const row = report.leaderboard.find((r) => r.dispensary_id === EMPTY_CATEGORY_STORE) as ReportPayload['leaderboard'][number];
    expect(row.category_breakdown).not.toHaveProperty('edible');
    const edibleCounts = selectCohort(fixture, id).map(
      (s) => s.scrape.items.filter((i) => i.category === 'edible').length,
    );
    expect(edibleCounts.some((n) => n === 0)).toBe(true);
    const sum = edibleCounts.reduce((a, b) => a + b, 0);
    const avg = report.cohort_summary?.category_avg?.edible?.avg_count as number;
    expect(avg).toBeCloseTo(sum / 10, 1);
    const carriers = edibleCounts.filter((n) => n > 0).length;
    expect(avg).toBeLessThan(sum / carriers);
  });

  test('the five homes do not share one rank; one ranks 3 or better and one ranks 8 or worse', () => {
    const ranks = PICKABLE_IDS.map((id) => build(id).rank as number);
    expect(new Set(ranks).size).toBeGreaterThan(1);
    expect(ranks.some((r) => r <= 3)).toBe(true);
    expect(ranks.some((r) => r >= 8)).toBe(true);
  });

  test('same fixture and same time give identical JSON', () => {
    for (const id of PICKABLE_IDS) {
      expect(JSON.stringify(build(id))).toBe(JSON.stringify(buildReport(fixture, id, new Date(REPORT_NOW))));
    }
  });

  test('the report time comes from the argument, not the clock', () => {
    const later = buildReport(fixture, 'store-01', new Date('2027-01-01T00:00:00.000Z'));
    expect(later.created_at).toBe('2027-01-01T00:00:00.000Z');
    expect(build('store-01').created_at).toBe(REPORT_NOW);
  });

  test('a menu with no sizes shows no price gap, instead of a gap of 0', () => {
    const noSizes: MarketFixture = {
      ...fixture,
      stores: fixture.stores.map((s) =>
        s.id === 'store-01' ? { ...s, scrape: { ...s.scrape, items: s.scrape.items.map((i) => ({ ...i, weight: '' })) } } : s,
      ),
    };
    const report = buildReport(noSizes, 'store-01', NOW);
    const prices = report.dimensions.find((d) => d.key === 'menu_prices');
    expect(prices?.evidence).toEqual({ compared_sku_count: 0, left_out_sku_count: 44 });
    expect(prices?.home_score).toBe(50);
    expect(Object.values(report.home_summary!.category_breakdown!).every((c) => c.price_gap_pct === null)).toBe(true);
  });

  test('an empty home menu gives finite numbers and the empty-menu flag', () => {
    const empty: MarketFixture = {
      ...fixture,
      stores: fixture.stores.map((s) =>
        s.id === 'store-01' ? { ...s, scrape: { ...s.scrape, totalProducts: 0, items: [] } } : s,
      ),
    };
    const report = buildReport(empty, 'store-01', NOW);
    expect(report.scrape_status).toBe('empty_menu');
    for (const n of numbersIn(report)) expect(Number.isFinite(n)).toBe(true);
    for (const text of stringsIn(report)) expect(text).not.toMatch(/NaN|undefined|Infinity/);
  });
});

describe('no invented hours, lift in score points', () => {
  test.each(PICKABLE_IDS)('%s: no hours or effort anywhere; every lift says "score points"', (id) => {
    const report = build(id);
    expect(JSON.stringify(report)).not.toMatch(/hours|effort/i);
    for (const card of report.improvements) {
      expect(card.impact_label).toBe(`+${(card.estimated_impact as number).toFixed(1)} score points`);
      expect(stringsIn(card).join(' ')).not.toMatch(/sales|revenue|profit/i);
    }
  });
});

describe('a score equal to the nearby median', () => {
  test('reads "the same", never "0 points ahead"', () => {
    const [first] = fixture.stores;
    const twins: MarketFixture = { ...fixture, stores: fixture.stores.map((s) => ({ ...s, scrape: first!.scrape })) };
    const details = buildReport(twins, 'store-01', NOW).headline_insights!.slice(1).map((i) => i.detail);
    expect(details).toHaveLength(2);
    for (const detail of details) expect(detail).toMatch(/^You score ([\d.]+) against a nearby median of \1, the same\./);
    for (const id of PICKABLE_IDS) for (const { detail } of build(id).headline_insights ?? []) expect(detail).not.toMatch(/\b0 points/);
  });
});

describe('dimension names', () => {
  const NAMES = ['Menu details', 'Descriptions and photos', 'Pricing', 'Catalog breadth', 'Content freshness'];

  test('the five labels are the plain demo names, in order', () => {
    expect(DIMENSION_ORDER.map((k) => DIMENSION_LABELS[k])).toEqual(NAMES);
    expect(DIMENSION_ORDER).toEqual([...DEMO_DIMENSIONS]);
  });

  test.each(PICKABLE_IDS)('%s: dimensions and insights use the plain names', (id) => {
    const report = build(id);
    expect(report.dimensions.map((d) => d.label)).toEqual(NAMES);
    const insights = report.headline_insights ?? [];
    expect(NAMES.some((n) => insights[1]?.headline.includes(n))).toBe(true);
    expect(NAMES.some((n) => insights[2]?.headline.includes(n))).toBe(true);
  });
});

describe('buildScrapePayload', () => {
  test.each(PICKABLE_IDS)('%s: ten competitors in cohort order, at most 8 sample rows each', (id) => {
    const payload = buildScrapePayload(fixture, id);
    expect(payload.competitors.map((c) => c.id)).toEqual(selectCohort(fixture, id).map((s) => s.id));
    expect(payload.homeId).toBe(id);
    for (const c of payload.competitors) {
      expect(c.sampleRows.length).toBeGreaterThan(0);
      expect(c.sampleRows.length).toBeLessThanOrEqual(8);
      expect(Number.isFinite(c.miles)).toBe(true);
    }
  });

  test('an unknown home id throws', () => {
    expect(() => buildScrapePayload(fixture, 'nope')).toThrow('Unknown store: nope');
  });
});
