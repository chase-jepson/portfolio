import { DEMO_DIMENSIONS, PRICE_POINTS_PER_PERCENT, type DemoDimension } from './constants';
import { staleContentRate, type CohortContext, type StoreMetrics } from './metrics';
import { round1 } from './numbers';
import { averageDistance, matchedSkus } from './pricing-gap';

const NEUTRAL_PRICING = 50;
const ratioOf = (value: number, max: number) => (max <= 0 ? 0 : Math.min(1, value / max));

const metadata = (m: StoreMetrics) => 100 * m.metadataFillRate;

const content = (m: StoreMetrics) => 100 * (0.5 * m.descriptionRate + 0.5 * m.imageRate);

function pricing(m: StoreMetrics, ctx: CohortContext): number {
  const distance = averageDistance(matchedSkus(m, ctx));
  return distance === null ? NEUTRAL_PRICING : Math.max(0, 100 - PRICE_POINTS_PER_PERCENT * distance);
}

function breadth(m: StoreMetrics, ctx: CohortContext): number {
  const categoryShare = ratioOf(Object.keys(m.categories).length, ctx.maxCategoryCount);
  const brandShare = ratioOf(m.brandCount, ctx.medianBrandCount);
  return 100 * (0.5 * categoryShare + 0.5 * brandShare);
}

const freshness = (m: StoreMetrics) => (m.contentSkuCount === 0 ? 0 : 100 * (1 - staleContentRate(m)));

export function exactDimensions(m: StoreMetrics, ctx: CohortContext): Record<DemoDimension, number> {
  const isEmpty = m.productCount === 0;
  return {
    menu_details: isEmpty ? 0 : metadata(m),
    descriptions_and_photos: isEmpty ? 0 : content(m),
    menu_prices: isEmpty ? 0 : pricing(m, ctx),
    menu_breadth: isEmpty ? 0 : breadth(m, ctx),
    menu_freshness: isEmpty ? 0 : freshness(m),
  };
}

export function scoreDimensions(m: StoreMetrics, ctx: CohortContext): Record<DemoDimension, number> {
  const exact = exactDimensions(m, ctx);
  return Object.fromEntries(DEMO_DIMENSIONS.map((d) => [d, round1(exact[d])])) as Record<DemoDimension, number>;
}

export function overallScore(d: Record<DemoDimension, number>): number {
  const sum = DEMO_DIMENSIONS.reduce((acc, k) => acc + d[k], 0);
  return round1(sum / DEMO_DIMENSIONS.length);
}
