import { describe, expect, test } from 'vitest';
import { DISCLAIMER } from '../../../src/demos/landrace/app/copy';
import { buildStoreCards, type StoreCard } from '../../../src/demos/landrace/app/store-cards';
import { PICKABLE_IDS } from '../../../src/demos/landrace/fixture/generate';
import market from '../../../src/demos/landrace/fixture/market.json';
import type { MarketFixture } from '../../../src/demos/landrace/fixture/types';
import { competitorsOf, dimensionGaps } from '../../../src/demos/landrace/report/lib/derive';
import {
  DIMENSION_ORDER, splitImprovementsByTier, type DimensionKey, type ReportPayload,
} from '../../../src/demos/landrace/report/lib/report';
import { buildReport } from '../../../src/demos/landrace/score/build-report';
import { scoreMarket } from '../../../src/demos/landrace/score/cohort';
import { REPORT_NOW } from '../../../src/demos/landrace/score/constants';
import { median } from '../../../src/demos/landrace/score/metrics';

const fixture = market as MarketFixture;
const cards = buildStoreCards(fixture);
const reports = new Map<string, ReportPayload>(PICKABLE_IDS.map((id) => [id, buildReport(fixture, id, new Date(REPORT_NOW))]));
const card = (id: string) => cards.find((c) => c.id === id) as StoreCard;
const report = (id: string) => reports.get(id) as ReportPayload;
const store = (id: string) => fixture.stores.find((s) => s.id === id)!;

const MENTIONS: Record<DimensionKey, RegExp> = {
  menu_details: /\bdetails?\b|potency/i,
  descriptions_and_photos: /description|photo|great content/i,
  menu_prices: /pric|cost|cheap|expensive|dear|afford|\$|% (more|less|above|below)/i,
  menu_breadth: /tincture|topical|\brange\b|kinds of product/i,
  menu_freshness: /fresh|stale|\bold|\baging\b|updated?\b|changed?\b|newer|yesterday|week|month/i,
};
const mentionedIn = (text: string) => DIMENSION_ORDER.filter((key) => MENTIONS[key].test(text));

const betterNearby = (id: string, key: DimensionKey) => {
  const { leaderboard } = report(id);
  const own = leaderboard.find((row) => row.is_home)?.dimensions?.[key] ?? 0;
  return competitorsOf(leaderboard).filter((row) => (row.dimensions?.[key] ?? 0) > own).length;
};
const gap = (id: string, key: DimensionKey) =>
  dimensionGaps(report(id).dimensions).find((d) => d.key === key)?.delta ?? 0;

const MAX_BETTER_FOR_A_STRENGTH = 2;
const isClearStrength = (id: string, key: DimensionKey) =>
  gap(id, key) > 0 && betterNearby(id, key) <= MAX_BETTER_FOR_A_STRENGTH;
describe('picker cards', () => {
  test('the note above them says how far the menus are cut', () => {
    const longest = Math.max(...fixture.stores.map((s) => s.scrape.items.length));
    expect(DISCLAIMER).toBe(
      `Invented dispensaries, with menus cut to ${longest} products or fewer. Simplified scoring.`,
    );
  });


  test('one card per pickable store, with facts that match its menu', () => {
    expect(cards.map((c) => c.id)).toEqual(PICKABLE_IDS);
    for (const c of cards) {
      const { name, city, chain, scrape } = store(c.id);
      expect(c).toMatchObject({ name, city, chain, productCount: scrape.items.length });
      const withPhoto = scrape.items.filter((item) => item.imageUrl !== '').length;
      expect(c.photoPct).toBe(Math.round((withPhoto / scrape.items.length) * 100));
      const ages = scrape.items.flatMap((item) => (item.contentAgeDays === null ? [] : [item.contentAgeDays]));
      expect(c.staleContentPct).toBe(Math.round((ages.filter((days) => days >= 183).length / ages.length) * 100));
    }
  });

  test('every store has its own headline and story', () => {
    expect(new Set(cards.map((c) => c.headline)).size).toBe(cards.length);
    expect(new Set(cards.map((c) => c.story)).size).toBe(cards.length);
  });
});

describe('each card keeps its promise', () => {
  test.each(PICKABLE_IDS)('%s: makes no price claim that rests on less than half of its menu', (id) => {
    const { headline, story } = card(id);
    if (!mentionedIn(`${headline} ${story}`).includes('menu_prices')) return;
    const prices = report(id).dimensions.find((d) => d.key === 'menu_prices')!;
    expect(prices.evidence.compared_sku_count).toBeGreaterThan(card(id).productCount / 2);
  });

  test('one store tells a pricing story', () => {
    expect(cards.filter((c) => mentionedIn(c.story).includes('menu_prices')).map((c) => c.id)).toEqual(['store-04']);
  });

  test.each(PICKABLE_IDS)("%s: the headline names nothing that the phone's cards leave out", (id) => {
    const gaps = dimensionGaps(report(id).dimensions);
    const onPhone = [gaps[0]?.key, gaps.at(-1)?.key, report(id).improvements[0]?.dimension];
    expect(mentionedIn(card(id).headline).filter((key) => !onPhone.includes(key))).toEqual([]);
  });

  test.each(PICKABLE_IDS)('%s: the headline names the biggest gap, which is also the first fix', (id) => {
    const first = report(id).improvements[0]?.dimension;
    const biggestGap = dimensionGaps(report(id).dimensions).at(-1)?.key;
    expect(first).toBe(biggestGap);
    expect(mentionedIn(card(id).headline)).toContain(first);
  });

  test.each(PICKABLE_IDS)('%s: every topic is in the action plan, or a clear strength', (id) => {
    const inPlan = splitImprovementsByTier(report(id).improvements).action.flatMap((i) => [i.dimension, ...(i.also_dimensions ?? [])]);
    const { headline, story } = card(id);
    const unsupported = mentionedIn(`${headline} ${story}`).filter(
      (key) => !inPlan.includes(key) && !isClearStrength(id, key),
    );
    expect(unsupported).toEqual([]);
  });
});

describe('every story matches its report', () => {
  test('store-01', () => {
    expect(card('store-01')).toMatchObject({
      headline: 'Well-kept menu, no tinctures',
      story:
        'No neighbor scores higher on product details or content freshness. But 6 of 10 sell tinctures and it does not, and 9 of 10 carry more brands.',
    });
    for (const key of ['menu_details', 'menu_freshness'] as const) {
      expect(betterNearby('store-01', key), key).toBe(0);
    }
    const [first] = report('store-01').improvements;
    expect(first?.title).toBe('Add tinctures: 6 of 10 nearby stores carry them');
    expect(first?.observation).toContain('You carry 12 brands. The nearby median is 14.');
    const { home, cohort } = scoreMarket(fixture, 'store-01');
    expect(cohort.filter((s) => s.metrics.brandCount > home.metrics.brandCount)).toHaveLength(9);
  });

  test('store-02', () => {
    expect(card('store-02')).toMatchObject({
      headline: 'Small menu, few descriptions',
      story:
        '29 of 33 products have no description, or a very short one, and 26 have no photo. 31 also miss a detail, such as size or potency.',
    });
    const nearbySizes = competitorsOf(report('store-02').leaderboard).map((row) => row.product_count ?? 0);
    expect(nearbySizes.filter((n) => n <= card('store-02').productCount).length).toBeLessThanOrEqual(1);
    expect(card('store-02').productCount).toBeLessThan((median(nearbySizes) ?? 0) * 0.75);
    const [first, second] = report('store-02').improvements;
    expect(first?.observation).toContain('29 of 33 SKUs have no description of 40+ characters. 26 have no image.');
    expect(second).toMatchObject({ tier: 'action', title: 'Fill in missing details on 31 SKUs' });
  });

  test('store-03', () => {
    expect(card('store-03')).toMatchObject({
      headline: 'Biggest of the five, thin descriptions',
      story:
        'It has the most products of these five stores. But 35 of 58 have no description, or a very short one, and half have no photo.',
    });
    expect(Math.max(...cards.map((c) => c.productCount))).toBe(card('store-03').productCount);
    const sizes = competitorsOf(report('store-03').leaderboard).map((row) => row.product_count ?? 0);
    expect(sizes.filter((n) => n > card('store-03').productCount).length).toBeLessThanOrEqual(2);
    const [first] = report('store-03').improvements;
    expect(first?.observation).toContain('35 of 58 SKUs have no description of 40+ characters. 29 have no image.');
    expect(29 / 58).toBe(0.5);
  });

  test('store-04', () => {
    expect(card('store-04')).toMatchObject({
      headline: 'Great content, high prices',
      story:
        'No neighbor scores higher on descriptions and photos. But 22 of 52 products sell at least 10% above nearby prices, and 21 have stale content.',
    });
    expect(betterNearby('store-04', 'descriptions_and_photos')).toBe(0);
    const [first, second] = report('store-04').improvements;
    expect(first?.title).toBe('Review 22 SKUs priced 10% or more above nearby stores');
    expect(second).toMatchObject({ tier: 'action', title: 'Refresh stale descriptions and photos on 17 SKUs' });
    expect(second?.observation).toContain('4 more stale SKUs still need a photo or a longer description.');
    expect(17 + 4).toBe(21);
    expect(card('store-04').productCount).toBe(52);
  });

  test('store-05', () => {
    expect(card('store-05')).toMatchObject({
      headline: 'The stalest content nearby',
      story:
        '36 of 46 products have stale content, with no change in 6 months or more. And 36 of 46 miss a detail, such as potency or strain type.',
    });
    const [first, second] = report('store-05').improvements;
    expect(first?.title).toBe('Refresh stale descriptions and photos on 22 SKUs');
    expect(first?.observation).toContain('On 22 of the 23 SKUs with a photo and a description of 40+ characters, neither one has changed in 6 months or more.');
    expect(first?.observation).toContain('14 more stale SKUs still need a photo or a longer description.');
    expect(22 + 14).toBe(36);
    expect(betterNearby('store-05', 'menu_freshness')).toBe(10);
    expect(second).toMatchObject({ tier: 'action', title: 'Fill in missing details on 36 SKUs' });
  });
});
