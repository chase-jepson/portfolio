import { selectCohort, milesBetween } from './cohort';
import { round1 } from './numbers';
import type { MarketFixture, MenuItem, Source } from '../fixture/types';

const SAMPLE_ROWS = 8;

const spread = <T>(rows: readonly T[], count: number): T[] =>
  rows.length <= count ? [...rows] : Array.from({ length: count }, (_, i) => rows[Math.floor((i * rows.length) / count)] as T);

export interface ScrapePayload {
  homeId: string;
  homeName: string;
  competitors: Array<{
    id: string;
    name: string;
    source: Source;
    miles: number;
    totalProducts: number;
    sampleRows: Array<Pick<MenuItem, 'name' | 'brand' | 'category' | 'price' | 'weight'>>;
  }>;
}

export function buildScrapePayload(m: MarketFixture, homeId: string): ScrapePayload {
  const home = m.stores.find((s) => s.id === homeId);
  if (!home) throw new Error(`Unknown store: ${homeId}`);
  return {
    homeId,
    homeName: home.name,
    competitors: selectCohort(m, homeId).map((s) => ({
      id: s.id,
      name: s.name,
      source: s.scrape.platform,
      miles: round1(milesBetween(s, home)),
      totalProducts: s.scrape.totalProducts,
      sampleRows: spread(s.scrape.items, SAMPLE_ROWS).map(({ name, brand, category, price, weight }) => ({
        name, brand, category, price, weight,
      })),
    })),
  };
}
