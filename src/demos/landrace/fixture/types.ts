export const CATEGORIES = [
  'flower',
  'preroll',
  'vape',
  'concentrate',
  'edible',
  'tincture',
  'topical',
] as const;

export type Category = (typeof CATEGORIES)[number];

export type Source = 'source-a' | 'source-b' | 'source-c';

export const SOURCE_LABELS: Record<Source, string> = {
  'source-a': 'Menu source A',
  'source-b': 'Menu source B',
  'source-c': 'Menu source C',
};

export type Chain = 'independent' | 'small_chain' | 'regional_mso' | 'national_mso';

export type TradeArea = 'urban' | 'suburban_arterial' | 'corridor' | 'tourism';

export interface MenuItem {
  id: string;
  name: string;
  brand: string;
  category: string;
  subcategory: string;
  strainType: string;
  thc: string;
  cbd: string;
  price: number | null;
  weight: string;
  description: string;
  imageUrl: string;
  contentAgeDays: number | null;
  externalId: string;
  source: Source;
}

export interface ScrapeResult {
  platform: Source;
  slug: string;
  scrapedAt: string;
  totalProducts: number;
  items: MenuItem[];
}

export interface FixtureStore {
  id: string;
  name: string;
  city: string;
  state: string;
  x: number;
  y: number;
  chain: Chain;
  tradeArea: TradeArea;
  pickable: boolean;
  scrape: ScrapeResult;
}

export interface MarketFixture {
  generator: 'landrace-demo';
  version: 1;
  seed: number;
  scrapedAt: string;
  stores: FixtureStore[];
}
