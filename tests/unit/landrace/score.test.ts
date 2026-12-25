import { describe, expect, test } from 'vitest';
import { generateMarket } from '../../../src/demos/landrace/fixture/generate';
import type { FixtureStore, MenuItem } from '../../../src/demos/landrace/fixture/types';
import { DEMO_DIMENSIONS } from '../../../src/demos/landrace/score/constants';
import { cohortContext, median, storeMetrics, type CohortContext } from '../../../src/demos/landrace/score/metrics';
import { overallScore, scoreDimensions } from '../../../src/demos/landrace/score/score';

const LONG = 'A description that is comfortably longer than forty characters.';

function item(over: Partial<MenuItem> = {}): MenuItem {
  return {
    id: 'i', name: 'n', brand: 'b', category: 'flower', subcategory: 'sub', strainType: 'Hybrid',
    thc: '20%', cbd: '', price: 40, weight: '3.5g', description: LONG, imageUrl: 'x', contentAgeDays: 1, externalId: 'e',
    source: 'source-a', ...over,
  };
}

function makeStore(items: MenuItem[]): FixtureStore {
  return {
    id: 's', name: 's', city: 'c', state: 'OR', x: 0, y: 0, chain: 'independent', tradeArea: 'urban',
    pickable: false,
    scrape: { platform: 'source-a', slug: 's', scrapedAt: '', totalProducts: items.length, items },
  };
}

const ctx = (over: Partial<CohortContext> = {}): CohortContext => ({
  nearbyPrices: { 'flower|sub|3.5g': { medianCents: 5000, stores: 3 } }, maxCategoryCount: 6, medianBrandCount: 8, ...over,
});
const score = (s: FixtureStore, c = ctx()) => scoreDimensions(storeMetrics(s), c);

describe('simplified scoring', () => {
  test('content: 2/4 long descriptions, 3/4 images → 62.5', () => {
    const fixed = [item(), item(), item({ description: 'short' }), item({ description: '', imageUrl: '' })];
    expect(score(makeStore(fixed)).descriptions_and_photos).toBe(62.5);
  });

  const priced = (...prices: number[]) => score(makeStore(prices.map((price) => item({ price })))).menu_prices;

  test('pricing: the nearby price scores 100, and each 1% away takes 4 points, up or down', () => {
    expect(priced(50)).toBe(100);
    expect([priced(51), priced(49)]).toEqual([92, 92]);
    expect([priced(55), priced(45)]).toEqual([60, 60]);
  });

  test('pricing: every step away from the nearby price scores lower, on both sides', () => {
    for (const direction of [1, -1]) {
      const scores = [0, 2, 5, 10, 12].map((step) => priced(50 + direction * step));
      expect(scores).toEqual([...scores].sort((x, y) => y - x));
      expect(new Set(scores).size).toBe(scores.length);
    }
  });

  test('pricing: high prices and low prices do not cancel out', () => {
    expect(priced(60, 60, 40, 40)).toBe(20);
  });

  test('pricing: every SKU counts, so a store far off on half of its menu can not score 100', () => {
    expect(priced(...Array.from({ length: 41 }, (_, i) => (i < 21 ? 50 : 75)))).toBe(2.4);
  });

  test('pricing: every compared SKU counts once, whatever its category', () => {
    const c = ctx({ nearbyPrices: { 'flower|sub|3.5g': { medianCents: 5000, stores: 3 }, 'vape|sub|1g': { medianCents: 8000, stores: 3 } } });
    const home = [...Array.from({ length: 3 }, () => item({ price: 55 })), item({ category: 'vape', weight: '1g', price: 80 })];
    expect(score(makeStore(home), c).menu_prices).toBe(70);
  });

  test('pricing: a SKU with no nearby match is skipped, not scored', () => {
    const home = [item({ price: 45 }), item({ category: 'topical', price: 10 }), item({ category: 'topical', price: 10 })];
    expect(score(makeStore(home)).menu_prices).toBe(60);
  });

  test('pricing stops at 0, far above and far below', () => {
    expect([priced(200), priced(1)]).toEqual([0, 0]);
  });

  test('all prices missing: pricing scores the neutral 50 and no dimension is NaN', () => {
    const items = [item({ price: null }), item({ price: null })];
    const d = score(makeStore(items));
    expect(d.menu_prices).toBe(50);
    for (const k of DEMO_DIMENSIONS) expect(Number.isFinite(d[k])).toBe(true);
  });

  const aged = (...ages: number[]) => ages.map((contentAgeDays) => item({ contentAgeDays }));
  const blank = item({ description: '', imageUrl: '', contentAgeDays: null });

  test('freshness: the share of descriptions and photos changed in the last 6 months', () => {
    expect(score(makeStore(aged(1, 90, 182, 183))).menu_freshness).toBe(75);
    expect(score(makeStore(aged(400, 900))).menu_freshness).toBe(0);
  });

  test('freshness: a SKU with no description and no photo is left out, because another score counts it', () => {
    expect(score(makeStore([...aged(1, 400), blank, blank])).menu_freshness).toBe(50);
    expect(score(makeStore([blank])).menu_freshness).toBe(0);
  });

  test('freshness: a missing price never counts. It is a missing menu detail', () => {
    const noPrice = score(makeStore([item({ price: null }), item()]));
    expect(noPrice.menu_freshness).toBe(100);
    expect(noPrice.menu_details).toBe(90);
  });

  test('breadth: 3 of max 6 categories, 4 brands vs median 8 → 50', () => {
    const items = [
      item({ category: 'flower', brand: 'a' }), item({ category: 'vape', brand: 'b' }),
      item({ category: 'edible', brand: 'c' }), item({ category: 'edible', brand: 'd' }),
    ];
    expect(score(makeStore(items)).menu_breadth).toBe(50);
  });

  test('metadata: strain type counts for flower, not for edibles', () => {
    const edible = (over: Partial<MenuItem> = {}) =>
      item({ category: 'edible', strainType: '', thc: '10mg', weight: '100mg', ...over });
    expect(score(makeStore([edible(), edible()])).menu_details).toBe(100);
    expect(score(makeStore([item({ strainType: '' })])).menu_details).toBe(80);
    expect(score(makeStore([item({ strainType: '' }), item(), edible()])).menu_details).toBe(90);
  });

  test('empty menu scores 0 on every dimension, never NaN', () => {
    const d = score(makeStore([]));
    for (const k of DEMO_DIMENSIONS) expect(d[k]).toBe(0);
    expect(overallScore(d)).toBe(0);
  });

  test('median([]) is null; median([1,2,3,4]) is 2.5', () => {
    expect(median([])).toBeNull();
    expect(median([1, 2, 3, 4])).toBe(2.5);
  });

  test('bounds: 500 random stores (seeds 1..500) → every dimension finite and within [0, 100]', () => {
    for (let seed = 1; seed <= 500; seed += 1) {
      const stores = generateMarket(seed).stores.slice(0, 11);
      const metrics = stores.map(storeMetrics);
      const c = cohortContext(metrics.slice(1));
      for (const m of metrics) {
        const d = scoreDimensions(m, c);
        for (const k of DEMO_DIMENSIONS) {
          expect(Number.isFinite(d[k])).toBe(true);
          expect(d[k]).toBeGreaterThanOrEqual(0);
          expect(d[k]).toBeLessThanOrEqual(100);
        }
      }
    }
  }, 60_000);

  test('ordering: making all descriptions long never lowers content and changes no other dimension', () => {
    const items = [item({ description: '' }), item({ description: 'short' }), item()];
    const before = score(makeStore(items));
    const after = score(makeStore(items.map((i) => ({ ...i, description: LONG }))));
    expect(after.descriptions_and_photos).toBeGreaterThan(before.descriptions_and_photos);
    for (const k of DEMO_DIMENSIONS.filter((d) => d !== 'descriptions_and_photos')) expect(after[k]).toBe(before[k]);
  });

  test('ordering: a price cut helps a store above the nearby price, and hurts one already at it', () => {
    expect(priced(54, 54)).toBeGreaterThan(priced(60, 60));
    expect(priced(45, 45)).toBeLessThan(priced(50, 50));
  });

  test('overallScore is the mean of the five dimensions to 1 decimal', () => {
    const d = { menu_details: 80, descriptions_and_photos: 62.5, menu_prices: 70, menu_breadth: 50, menu_freshness: 60 };
    expect(overallScore(d)).toBe(64.5);
  });
});
