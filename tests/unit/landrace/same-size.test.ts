import { describe, expect, test } from 'vitest';
import type { MenuItem } from '../../../src/demos/landrace/fixture/types';
import { cohortContext, storeMetrics } from '../../../src/demos/landrace/score/metrics';
import { categoryGaps, matchedSkus } from '../../../src/demos/landrace/score/pricing-gap';
import { item, peers, scored, store } from './small-market';

const gummies = (weight: string, price: number | null, over: Partial<MenuItem> = {}) =>
  item({ category: 'edible', subcategory: 'Gummies', weight, price, ...over });
const gapsFor = (home: MenuItem[], neighbors: MenuItem[][]) => {
  const ctx = cohortContext(neighbors.map((items, i) => storeMetrics(store(`p${i}`, i + 1, items))));
  return matchedSkus(storeMetrics(store('home', 0, home)), ctx).map((s) => [s.size, s.nearby.medianCents, s.percentAbove]);
};
const threeSell = (...items: MenuItem[]) => [items, items, items];

describe('a price is compared with the same type and size only', () => {
  test('20-packs are compared with nearby 20-packs, however many 10-packs there are', () => {
    const neighbors = threeSell(gummies('10 pk', 10), gummies('10 pk', 10), gummies('10 pk', 10), gummies('20 pk', 20));
    expect(gapsFor([gummies('20 pk', 21)], neighbors)).toEqual([['20 pk', 2000, 5]]);
    const { home } = scored(store('home', 0, [gummies('20 pk', 21)]), peers(neighbors[0]!));
    expect(home.dims.menu_prices).toBe(80);
  });

  test('the type must match too: smalls are not whole flower', () => {
    const whole = item({ subcategory: 'Whole Flower', price: 22 });
    expect(gapsFor([item({ subcategory: 'Smalls', price: 16 })], threeSell(whole))).toEqual([]);
  });

  test('the category must match too', () => {
    const vape = item({ category: 'vape', subcategory: 'Single', weight: '1g', price: 30 });
    expect(gapsFor([item({ category: 'preroll', subcategory: 'Single', weight: '1g', price: 6 })], threeSell(vape))).toEqual([]);
  });

  test('a SKU with no price, no type, or no size is left out', () => {
    const home = [
      gummies('20 pk', null), gummies('', 20), gummies(' ', 20), gummies('20 pk', 20, { subcategory: '' }), gummies('20 pk', 22),
    ];
    expect(gapsFor(home, threeSell(gummies('20 pk', 20)))).toEqual([['20 pk', 2000, 10]]);
  });

  test('3 nearby stores must sell it: 3 SKUs in 2 stores are not enough', () => {
    const one = [gummies('20 pk', 20)];
    expect(gapsFor([gummies('20 pk', 22)], [[...one, ...one], one])).toEqual([]);
    expect(gapsFor([gummies('20 pk', 22)], [one, one, one])).toHaveLength(1);
  });

  test('a nearby SKU with no size does not count as a match', () => {
    const one = [gummies('20 pk', 20)];
    expect(gapsFor([gummies('20 pk', 22)], [one, one, [gummies('', 20)]])).toEqual([]);
  });

  test('the nearby price is the median of every matching nearby SKU', () => {
    const prices = [[18, 18, 18], [30], [40]].map((list) => list.map((price) => gummies('20 pk', price)));
    expect(gapsFor([gummies('20 pk', 18)], prices)).toEqual([['20 pk', 1800, 0]]);
  });

  test("a category's gap says how many SKUs it rests on", () => {
    const home = [gummies('20 pk', 22), gummies('20 pk', 24), gummies('10 pk', 10), gummies('', 50)];
    const ctx = cohortContext(threeSell(gummies('20 pk', 20)).map((items) => storeMetrics(store('p', 1, items))));
    expect(categoryGaps(matchedSkus(storeMetrics(store('home', 0, home)), ctx))).toEqual([
      { category: 'edible', skus: 2, percentAbove: 15 },
    ]);
  });
});
