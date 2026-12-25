import { PICKABLE_IDS } from '../fixture/generate';
import type { Chain, MarketFixture } from '../fixture/types';
import { staleContentRate, storeMetrics } from '../score/metrics';

export interface StoreCard {
  id: string;
  name: string;
  city: string;
  chain: Chain;
  productCount: number;
  photoPct: number;
  staleContentPct: number;
  headline: string;
  story: string;
}

const STORIES: Record<string, Pick<StoreCard, 'headline' | 'story'>> = {
  'store-01': {
    headline: 'Well-kept menu, no tinctures',
    story:
      'No neighbor scores higher on product details or content freshness. But 6 of 10 sell tinctures and it does not, and 9 of 10 carry more brands.',
  },
  'store-02': {
    headline: 'Small menu, few descriptions',
    story:
      '29 of 33 products have no description, or a very short one, and 26 have no photo. 31 also miss a detail, such as size or potency.',
  },
  'store-03': {
    headline: 'Biggest of the five, thin descriptions',
    story:
      'It has the most products of these five stores. But 35 of 58 have no description, or a very short one, and half have no photo.',
  },
  'store-04': {
    headline: 'Great content, high prices',
    story:
      'No neighbor scores higher on descriptions and photos. But 22 of 52 products sell at least 10% above nearby prices, and 21 have stale content.',
  },
  'store-05': {
    headline: 'The stalest content nearby',
    story:
      '36 of 46 products have stale content, with no change in 6 months or more. And 36 of 46 miss a detail, such as potency or strain type.',
  },
};

export function buildStoreCards(market: MarketFixture): StoreCard[] {
  return PICKABLE_IDS.map((id) => {
    const store = market.stores.find((s) => s.id === id);
    const text = STORIES[id];
    if (!store || !text) throw new Error(`No picker card for ${id}`);
    const metrics = storeMetrics(store);
    const { productCount, imageRate } = metrics;
    return {
      id,
      name: store.name,
      city: store.city,
      chain: store.chain,
      productCount,
      photoPct: Math.round(imageRate * 100),
      staleContentPct: Math.round(staleContentRate(metrics) * 100),
      ...text,
    };
  });
}
