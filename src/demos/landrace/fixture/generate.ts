import { buildBrandPool, buildItems, withContentAges } from './items';
import { PICKABLE_PROFILES, randomProfile, type QualityProfile } from './profiles';
import { floatBetween, mulberry32, pick, shuffle, weightedPick, type Rng } from './prng';
import {
  CATEGORIES, type Chain, type FixtureStore, type MarketFixture, type Source, type TradeArea,
} from './types';
import { CITIES, LONG_BRAND_NAME, LONG_STORE_NAME, STORE_FORMS, STORE_STEMS } from './words';

export { CATEGORIES };

export const LANDRACE_SEED = 20261220;
export const SCRAPED_AT = '2026-12-01T17:00:00.000Z';
export const STORE_COUNT = 15;
export const PICKABLE_IDS = ['store-01', 'store-02', 'store-03', 'store-04', 'store-05'] as const;
export const LONG_NAME_STORE = 'store-03';
export const EMPTY_CATEGORY_STORE = 'store-09';
export const MARKET_STATE = 'OR';

const SOURCES: readonly Source[] = ['source-a', 'source-b', 'source-c'];
const CHAIN_ODDS: readonly { value: Chain; weight: number }[] = [
  { value: 'independent', weight: 50 },
  { value: 'small_chain', weight: 25 },
  { value: 'regional_mso', weight: 15 },
  { value: 'national_mso', weight: 10 },
];
const POSITION_JITTER_MILES = 0.2;
const BRAND_POOL_SIZE = 16;
const THE_FORMS = ['Dispensary', 'Cannabis Market', 'Apothecary', 'Leaf House'] as const;

const CITY_AREAS: readonly (readonly TradeArea[])[] = [
  ['urban'],
  ['corridor'],
  ['suburban_arterial'],
  ['urban', 'tourism'],
  ['corridor'],
];

interface Site {
  city: number;
  x: number;
  y: number;
}

const SITES: readonly Site[] = [
  { city: 0, x: 10, y: 10 },
  { city: 1, x: 21.5, y: 4 },
  { city: 2, x: 15.5, y: 13.5 },
  { city: 3, x: 8.2, y: 7 },
  { city: 4, x: 3, y: 16 },
  { city: 0, x: 10.4, y: 10.6 },
  { city: 4, x: 5.6, y: 17.6 },
  { city: 0, x: 9, y: 10.9 },
  { city: 0, x: 10.8, y: 9.2 },
  { city: 0, x: 11.6, y: 11 },
  { city: 1, x: 18.4, y: 6.6 },
  { city: 3, x: 7.4, y: 7.6 },
  { city: 3, x: 9.1, y: 7.6 },
  { city: 2, x: 13.8, y: 14.6 },
  { city: 2, x: 16.8, y: 11.6 },
];

const CONTENT_STREAM = 100;

const oneDecimal = (n: number) => Math.round(n * 10) / 10;
const storeRng = (seed: number, stream: number): Rng => mulberry32(Math.imul(seed ^ stream, 0x9e3779b1) >>> 0);

function storeNames(rng: Rng): string[] {
  const stems = shuffle(rng, STORE_STEMS);
  const forms = shuffle(rng, [...STORE_FORMS, ...STORE_FORMS]);
  return Array.from({ length: STORE_COUNT }, (_, i) => {
    const stem = stems[i] as string;
    const form = forms[i] as string;
    const second = stems[(i + 7) % stems.length] as string;
    const style = i % 5;
    if (style === 1) return `${stem} & ${second}`;
    if (style === 3) return `The ${stem} ${pick(rng, THE_FORMS)}`;
    return `${stem} ${form}`;
  });
}

function storeProfile(id: string, rng: Rng): QualityProfile {
  const drawn = randomProfile(rng);
  const pinned = PICKABLE_PROFILES[id];
  if (pinned) return pinned;
  if (id !== EMPTY_CATEGORY_STORE) return drawn;
  return { ...drawn, categories: drawn.categories.filter((c) => c !== 'edible') };
}

function buildStore(seed: number, index: number, name: string, cities: readonly string[], master: Rng): FixtureStore {
  const id = `store-${String(index + 1).padStart(2, '0')}`;
  const source = SOURCES[index % SOURCES.length] as Source;
  const site = SITES[index] as Site;
  const jitterX = floatBetween(master, -POSITION_JITTER_MILES, POSITION_JITTER_MILES);
  const jitterY = floatBetween(master, -POSITION_JITTER_MILES, POSITION_JITTER_MILES);
  const chain = weightedPick(master, CHAIN_ODDS);
  const tradeArea = pick(master, CITY_AREAS[site.city] as readonly TradeArea[]);
  const profile = storeProfile(id, master);
  const itemRng = storeRng(seed, index + 1);
  const brandPool = buildBrandPool(itemRng, profile.categories, BRAND_POOL_SIZE);
  const undated = buildItems(itemRng, {
    storeNumber: index + 1,
    storeId: id,
    source,
    profile,
    brandPool,
    featuredBrand: id === LONG_NAME_STORE ? LONG_BRAND_NAME : undefined,
  });
  const items = withContentAges(storeRng(seed, index + 1 + CONTENT_STREAM), undated, profile.staleContentRate);
  return {
    id,
    name: id === LONG_NAME_STORE ? LONG_STORE_NAME : name,
    city: cities[site.city] as string,
    state: MARKET_STATE,
    x: oneDecimal(site.x + jitterX),
    y: oneDecimal(site.y + jitterY),
    chain,
    tradeArea,
    pickable: (PICKABLE_IDS as readonly string[]).includes(id),
    scrape: {
      platform: source,
      slug: id,
      scrapedAt: SCRAPED_AT,
      totalProducts: items.length,
      items,
    },
  };
}

export function generateMarket(seed: number): MarketFixture {
  const master = mulberry32(seed);
  const names = storeNames(master);
  const cities = shuffle(master, CITIES);
  const stores = names.map((name, index) =>
    buildStore(seed, index, name, cities, master),
  );
  return { generator: 'landrace-demo', version: 1, seed, scrapedAt: SCRAPED_AT, stores };
}

export function serializeMarket(market: MarketFixture): string {
  return `${JSON.stringify(market, null, 2)}\n`;
}
