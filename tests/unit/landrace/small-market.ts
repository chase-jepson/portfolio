import market from '../../../src/demos/landrace/fixture/market.json';
import type { FixtureStore, MarketFixture, MenuItem } from '../../../src/demos/landrace/fixture/types';
import { scoreMarket } from '../../../src/demos/landrace/score/cohort';

const LONG = 'A description that is comfortably longer than forty characters.';

export function item(over: Partial<MenuItem> = {}): MenuItem {
  return {
    id: 'i', name: 'n', brand: 'b', category: 'flower', subcategory: 'sub', strainType: 'Hybrid',
    thc: '20%', cbd: '', price: 40, weight: '3.5g', description: LONG, imageUrl: 'x', contentAgeDays: 1, externalId: 'e',
    source: 'source-a', ...over,
  };
}

export function store(id: string, x: number, items: MenuItem[]): FixtureStore {
  return {
    id, name: id, city: 'c', state: 'OR', x, y: 0, chain: 'independent', tradeArea: 'urban',
    pickable: false,
    scrape: { platform: 'source-a', slug: id, scrapedAt: '', totalProducts: items.length, items },
  };
}

export function scored(home: FixtureStore, neighbors: FixtureStore[]) {
  const m: MarketFixture = { ...(market as MarketFixture), stores: [home, ...neighbors] };
  return scoreMarket(m, home.id);
}

export const flowerAt = (price: number | null, n = 2) => Array.from({ length: n }, () => item({ price }));
export const peers = (items: MenuItem[], n = 3) => Array.from({ length: n }, (_, i) => store(`p${i}`, i + 1, items));
