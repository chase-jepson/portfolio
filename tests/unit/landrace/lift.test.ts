import { describe, expect, test } from 'vitest';
import market from '../../../src/demos/landrace/fixture/market.json';
import { PICKABLE_IDS } from '../../../src/demos/landrace/fixture/generate';
import type { FixtureStore, MarketFixture, MenuItem } from '../../../src/demos/landrace/fixture/types';
import { contextOf, rankStores, scoreMarket } from '../../../src/demos/landrace/score/cohort';
import type { DemoDimension } from '../../../src/demos/landrace/score/constants';
import { buildImprovements } from '../../../src/demos/landrace/score/improvements';
import { median, storeMetrics } from '../../../src/demos/landrace/score/metrics';
import { scoreDimensions } from '../../../src/demos/landrace/score/score';
import { flowerAt, item, peers, scored, store } from './small-market';

const fixture = market as MarketFixture;
const DEMO_SHARE = 0.2;

const cardFor = (dimension: DemoDimension, home: FixtureStore, neighbors: FixtureStore[]) =>
  buildImprovements(scored(home, neighbors)).find((card) => card.dimension === dimension);
const many = (n: number, over: Partial<MenuItem>) => Array.from({ length: n }, () => item(over));

describe('a lift is the effect of the action the card names', () => {
  test('adding one category counts that category, not the whole breadth gap', () => {
    const wide = ['flower', 'edible', 'vape', 'tincture'].map((category) => item({ category }));
    const card = cardFor('menu_breadth', store('home', 0, [item()]), peers(wide));
    expect(card?.title).toContain('Add ');
    expect(card?.estimated_impact).toBe(2.5);
  });

  test('a lift stops at the nearby median', () => {
    const brands = (names: string[]) => names.map((brand) => item({ brand }));
    const four = brands(['a', 'b', 'c', 'd']);
    const neighbors = [
      store('p0', 1, four), store('p1', 2, four), store('p2', 3, [...four, item({ category: 'edible', brand: 'a' })]),
    ];
    const card = cardFor('menu_breadth', store('home', 0, brands(['a', 'b', 'c'])), neighbors);
    expect(card?.title).toBe('Add edibles: 1 of 3 nearby stores carries them');
    expect(card?.estimated_impact).toBe(2.5);
  });

  test('a wider brand mix reaches the nearby median', () => {
    const three = ['a', 'b', 'c'].map((brand) => item({ brand }));
    const card = cardFor('menu_breadth', store('home', 0, [item({ brand: 'a' })]), peers(three));
    expect(card?.title).toContain('Widen your brand mix');
    expect(card?.estimated_impact).toBe(6.7);
  });

  const priceCard = (home: MenuItem[], nearby: MenuItem[], nearbyScore: number) => {
    const { home: mine, cohort } = scored(store('home', 0, home), peers(nearby));
    const ahead = cohort.map((s) => ({ ...s, dims: { ...s.dims, menu_prices: nearbyScore } }));
    return buildImprovements({ home: mine, cohort: ahead }).find((c) => c.dimension === 'menu_prices');
  };
  const vapeAt = (price: number, n: number) => many(n, { category: 'vape', price });

  test('a price review counts the SKUs it names, and no others', () => {
    const nearby = [...flowerAt(40, 5), ...vapeAt(40, 5)];
    const card = priceCard([...flowerAt(52, 3), ...vapeAt(42, 2)], nearby, 100);
    expect(card?.title).toBe('Review 3 SKUs priced 10% or more above nearby stores');
    expect(card?.estimated_impact).toBe(14.4);
  });

  test('a price review moves each SKU to the price for its own size', () => {
    const packs = (ten: number, twenty: number) => [
      item({ category: 'edible', weight: '10 pk', price: ten }), item({ category: 'edible', weight: '20 pk', price: twenty }),
    ];
    expect(priceCard(packs(11, 24), packs(10, 20), 100)?.estimated_impact).toBe(12);
  });

  test('a review of high prices raises none, and a review of low prices cuts none', () => {
    const nearby = [...flowerAt(40, 4), ...vapeAt(40, 4)];
    expect(priceCard([...flowerAt(44, 3), ...vapeAt(34, 2)], nearby, 100)?.estimated_impact).toBe(4.8);
    expect(priceCard([...flowerAt(44, 2), ...vapeAt(34, 2)], nearby, 100)?.estimated_impact).toBe(4);
    const low = priceCard([...flowerAt(34, 3), ...vapeAt(44, 1)], nearby, 95);
    expect(low?.title).toContain('Review 3 SKUs with room to raise');
    expect(low?.estimated_impact).toBe(9);
  });

  test('prices close to nearby get no lift from a price review', () => {
    const card = priceCard(flowerAt(42), flowerAt(40), 95);
    expect(card?.title).toBe('Your prices sit close to nearby stores');
    expect(card).toMatchObject({ estimated_impact: 0, impact_label: '+0.0 score points', bucket: 'later' });
  });

  test('with less than half of the menu compared, there is no pricing card, whatever the few prices are', () => {
    const noSize = (n: number) => many(n, { weight: '' });
    for (const price of [40, 52, 28]) expect(priceCard([...flowerAt(price, 1), ...noSize(2)], flowerAt(40), 100)).toBeUndefined();
    expect(priceCard(flowerAt(null), flowerAt(40), 100)).toBeUndefined();
    expect(priceCard([...flowerAt(52, 1), ...noSize(1)], flowerAt(40), 100)?.title).toContain('Review 1 SKU');
  });

  test('refreshing old content counts the stale SKUs, up to the nearby median', () => {
    const aged = (stale: number, fresh: number) => [...many(stale, { contentAgeDays: 400 }), ...many(fresh, { contentAgeDays: 20 })];
    expect(cardFor('menu_freshness', store('home', 0, aged(3, 1)), peers(aged(0, 4)))?.estimated_impact).toBe(15);
    expect(cardFor('menu_freshness', store('home', 0, aged(3, 1)), peers(aged(1, 3)))?.estimated_impact).toBe(10);
  });

  describe('the description card and the freshness card share the stale SKUs', () => {
    const fresh = (n: number) => many(n, { contentAgeDays: 20 });
    const complete = (n: number) => many(n, { contentAgeDays: 400 });
    const noText = (n: number) => many(n, { contentAgeDays: 400, description: '' });
    const cardsFor = (home: MenuItem[], nearby: MenuItem[]) => buildImprovements(scored(store('home', 0, home), peers(nearby)));
    const lifts = (cards: ReturnType<typeof cardsFor>) => cards.map((c) => [c.dimension, c.estimated_impact, c.also_dimensions]);

    test('a stale SKU with no description counts on the card that writes it, and nowhere else', () => {
      const cards = cardsFor([...fresh(4), ...complete(2), ...noText(2)], fresh(8));
      expect(lifts(cards)).toEqual([['descriptions_and_photos', 7.5, ['menu_freshness']], ['menu_freshness', 5, undefined]]);
      expect(cards[1]?.title).toBe('Refresh stale descriptions and photos on 2 SKUs');
    });

    test('together they stop at the nearby median', () => {
      const cards = cardsFor([...fresh(4), ...complete(2), ...noText(2)], [...fresh(7), ...complete(1)]);
      expect(lifts(cards)).toEqual([['descriptions_and_photos', 7.5, ['menu_freshness']], ['menu_freshness', 2.5, undefined]]);
    });

    test('with nothing left to gain, or no complete SKU to refresh, there is no freshness card', () => {
      expect(lifts(cardsFor([...fresh(4), ...complete(2), ...noText(2)], [...fresh(6), ...complete(2)]))).toEqual([
        ['descriptions_and_photos', 7.5, ['menu_freshness']],
      ]);
      expect(lifts(cardsFor([...fresh(6), ...noText(2)], fresh(8)))).toEqual([['descriptions_and_photos', 7.5, ['menu_freshness']]]);
    });

    test('with descriptions already ahead, the freshness card still names complete SKUs only', () => {
      const cards = cardsFor([...fresh(5), ...complete(2), ...noText(1)], many(8, { contentAgeDays: 20, imageUrl: '' }));
      expect(lifts(cards)).toEqual([['menu_freshness', 5, undefined]]);
      expect(cards[0]?.observation).toContain('1 more stale SKU still needs a photo or a longer description.');
    });

    test('with descriptions ahead and only incomplete SKUs stale, no card asks to refresh 0 SKUs', () => {
      expect(lifts(cardsFor([...fresh(5), ...noText(3)], many(8, { contentAgeDays: 20, imageUrl: '' })))).toEqual([]);
    });

    test('a menu with no description and no photo has nothing to refresh, so writing them gets the credit', () => {
      const blank = item({ description: '', imageUrl: '', contentAgeDays: null });
      expect(lifts(cardsFor([blank], [item()]))).toEqual([['descriptions_and_photos', 40, ['menu_freshness']]]);
    });
  });

  test('an action that covers the whole dimension keeps the gap to the median', () => {
    const details = cardFor('menu_details', store('home', 0, [item({ thc: '' }), item()]), peers([item()]));
    expect(details?.estimated_impact).toBe(2);
    const content = cardFor('descriptions_and_photos', store('home', 0, [item({ imageUrl: '', description: '' }), item()]), peers([item()]));
    expect(content?.estimated_impact).toBe(10);
  });

  test('cards sort by that lift', () => {
    const wide = ['flower', 'edible', 'vape', 'tincture'].map((category) => item({ category }));
    const cards = buildImprovements(scored(store('home', 0, [item({ thc: '' })]), peers(wide)));
    expect(cards.map((c) => [c.dimension, c.estimated_impact])).toEqual([['menu_details', 4], ['menu_breadth', 2.5]]);
  });
});

const CARDS: Record<string, [DemoDimension, number, string, string][]> = {
  'store-01': [['menu_breadth', 1.4, 'medium', 'now'], ['menu_prices', 0.8, 'low', 'later']],
  'store-02': [
    ['descriptions_and_photos', 11.6, 'high', 'now'], ['menu_details', 5.2, 'high', 'now'],
    ['menu_breadth', 1.4, 'medium', 'now'],
  ],
  'store-03': [
    ['descriptions_and_photos', 2.9, 'medium', 'now'], ['menu_details', 1.1, 'medium', 'now'],
    ['menu_prices', 1, 'medium', 'now'], ['menu_breadth', 0.7, 'low', 'later'],
  ],
  'store-04': [['menu_prices', 5.1, 'high', 'now'], ['menu_freshness', 1.5, 'medium', 'now']],
  'store-05': [
    ['menu_freshness', 8.6, 'high', 'now'], ['menu_details', 2.7, 'medium', 'now'],
    ['menu_prices', 2.1, 'medium', 'now'],
  ],
};
const TODAYS_RANKS: Record<string, number> = { 'store-01': 2, 'store-02': 11, 'store-03': 7, 'store-04': 5, 'store-05': 8 };

describe('the five picks', () => {
  test.each(PICKABLE_IDS)('%s: cards, lifts, impact, and lanes', (id) => {
    const cards = buildImprovements(scoreMarket(fixture, id));
    expect(cards.map((c) => [c.dimension, c.estimated_impact, c.severity, c.bucket])).toEqual(CARDS[id]);
  });

  test.each(PICKABLE_IDS)('%s: no lift passes the gap to the nearby median, and labels have one decimal', (id) => {
    const { home, cohort } = scoreMarket(fixture, id);
    for (const card of buildImprovements({ home, cohort })) {
      const gaps = [card.dimension as DemoDimension, ...(card.also_dimensions ?? [])].map(
        (key) => (median(cohort.map((s) => s.dims[key])) as number) - home.dims[key],
      );
      const gap = gaps.reduce((sum, points) => sum + points, 0);
      expect(Math.min(...gaps)).toBeGreaterThan(0);
      expect(card.estimated_impact).toBeGreaterThan(0);
      expect(card.estimated_impact as number).toBeLessThanOrEqual(gap * DEMO_SHARE + 0.05);
      expect(card.impact_label).toBe(`+${(card.estimated_impact as number).toFixed(1)} score points`);
    }
  });

  test.each(PICKABLE_IDS)('%s: all lifts together stay inside the gaps to the nearby medians', (id) => {
    const { home, cohort } = scoreMarket(fixture, id);
    const cards = buildImprovements({ home, cohort });
    const covered = new Set(cards.flatMap((c) => [c.dimension as DemoDimension, ...(c.also_dimensions ?? [])]));
    const room = [...covered].reduce((sum, key) => sum + (median(cohort.map((s) => s.dims[key])) as number) - home.dims[key], 0);
    const total = cards.reduce((sum, c) => sum + (c.estimated_impact as number), 0);
    expect(total).toBeLessThanOrEqual(room * DEMO_SHARE + 0.05 * cards.length);
  });

  test.each(PICKABLE_IDS)('%s: descriptions alone reach the lift of the card that names them', (id) => {
    const { home, cohort } = scoreMarket(fixture, id);
    const card = buildImprovements({ home, cohort }).find((c) => c.title?.startsWith('Write descriptions'));
    if (!card) return;
    const written = home.store.scrape.items.map((i) =>
      i.description.trim().length >= 40 ? i : { ...i, description: 'A new description, long enough to count as one.', contentAgeDays: 0 },
    );
    const after = scoreDimensions(storeMetrics({ ...home.store, scrape: { ...home.store.scrape, items: written } }), contextOf(cohort));
    const gain = (['descriptions_and_photos', ...(card.also_dimensions ?? [])] as DemoDimension[]).reduce((sum, key) => {
      const gap = (median(cohort.map((s) => s.dims[key])) as number) - home.dims[key];
      return sum + Math.min(after[key] - home.dims[key], gap);
    }, 0);
    expect(gain * DEMO_SHARE).toBeGreaterThanOrEqual((card.estimated_impact as number) - 0.05);
  });

  test("today's ranks stay as they are", () => {
    for (const id of PICKABLE_IDS) {
      const { home, cohort } = scoreMarket(fixture, id);
      expect(rankStores([home, ...cohort]).find((r) => r.entry.store.id === id)?.rank).toBe(TODAYS_RANKS[id]);
    }
  });
});
