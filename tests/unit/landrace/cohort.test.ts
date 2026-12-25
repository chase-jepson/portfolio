import { describe, expect, test } from 'vitest';
import market from '../../../src/demos/landrace/fixture/market.json';
import { PICKABLE_IDS } from '../../../src/demos/landrace/fixture/generate';
import type { FixtureStore, MarketFixture, MenuItem } from '../../../src/demos/landrace/fixture/types';
import { COHORT_SIZE } from '../../../src/demos/landrace/score/constants';
import {
  displayScore, milesBetween, rankStores, scoreMarket, selectCohort, type ScoredStore,
} from '../../../src/demos/landrace/score/cohort';
import { storeMetrics } from '../../../src/demos/landrace/score/metrics';

const fixture = market as MarketFixture;

function emptyStore(id: string, x: number, y: number): FixtureStore {
  return {
    id, name: id, city: 'c', state: 'OR', x, y, chain: 'independent', tradeArea: 'urban',
    pickable: false,
    scrape: { platform: 'source-a', slug: id, scrapedAt: '', totalProducts: 0, items: [] as MenuItem[] },
  };
}

function scored(id: string, overall: number): ScoredStore {
  const store = emptyStore(id, 0, 0);
  return { store, metrics: storeMetrics(store), dims: {} as ScoredStore['dims'], overall };
}

describe('selectCohort', () => {
  test.each(PICKABLE_IDS)('%s: ten stores, not the home, nearest first', (id) => {
    const home = fixture.stores.find((s) => s.id === id) as FixtureStore;
    const cohort = selectCohort(fixture, id);
    expect(cohort).toHaveLength(COHORT_SIZE);
    expect(cohort.map((s) => s.id)).not.toContain(id);
    const miles = cohort.map((s) => milesBetween(s, home));
    expect(miles).toEqual([...miles].sort((a, b) => a - b));
    const farthest = Math.max(...miles);
    const outside = fixture.stores.filter((s) => s.id !== id && !cohort.includes(s));
    for (const s of outside) expect(milesBetween(s, home)).toBeGreaterThanOrEqual(farthest);
  });

  test('equal distances: the lower store id comes first', () => {
    const stores = [emptyStore('home', 0, 0), emptyStore('b', 3, 4), emptyStore('a', 4, 3), emptyStore('c', 0, 5)];
    const cohort = selectCohort({ ...fixture, stores }, 'home');
    expect(cohort.map((s) => s.id)).toEqual(['a', 'b', 'c']);
  });

  test('an unknown home id throws', () => {
    expect(() => selectCohort(fixture, 'nope')).toThrow('Unknown store: nope');
    expect(() => scoreMarket(fixture, 'nope')).toThrow('Unknown store: nope');
  });
});

describe('rankStores', () => {
  test('ranks by the displayed score, best first', () => {
    const ranked = rankStores([scored('a', 40), scored('b', 90), scored('c', 65)]);
    expect(ranked.map((r) => [r.entry.store.id, r.rank])).toEqual([['b', 1], ['c', 2], ['a', 3]]);
  });

  test('equal displayed scores share the better rank and sort by store id', () => {
    const ranked = rankStores([scored('z', 70), scored('a', 70.4), scored('m', 69.6), scored('top', 95), scored('low', 10)]);
    expect(ranked.map((r) => [r.entry.store.id, r.rank])).toEqual([
      ['top', 1], ['a', 2], ['m', 2], ['z', 2], ['low', 5],
    ]);
  });

  test('scores of 70.4 and 69.6 both display as 70', () => {
    expect(displayScore(70.4)).toBe(70);
    expect(displayScore(69.6)).toBe(70);
  });
});
