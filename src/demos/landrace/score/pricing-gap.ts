import { CATEGORIES } from '../fixture/types';
import { mean } from './numbers';
import { median, sizeKey, type CohortContext, type ComparableSku, type NearbyPrice, type StoreMetrics } from './metrics';

export const REVIEW_PERCENT = 10;

export interface MatchedSku extends ComparableSku {
  nearby: NearbyPrice;
  percentAbove: number;
}

export interface CategoryGap {
  category: string;
  skus: number;
  percentAbove: number;
}

export function matchedSkus(m: StoreMetrics, ctx: CohortContext): MatchedSku[] {
  return m.comparableSkus.flatMap((sku) => {
    const nearby = ctx.nearbyPrices[sizeKey(sku)];
    if (!nearby || nearby.medianCents <= 0) return [];
    return [{ ...sku, nearby, percentAbove: (100 * (sku.priceCents - nearby.medianCents)) / nearby.medianCents }];
  });
}

export const thinPriceNote = (compared: number, total: number): string | null =>
  compared * 2 < total ? `Too few SKUs to judge pricing: ${compared} of ${total}.` : null;

export const canJudgePrices = (compared: number, total: number): boolean =>
  compared > 0 && thinPriceNote(compared, total) === null;

export const THIN_PRICE_ADVICE = 'Add types and sizes to compare more.';

export const needsReview = (sku: MatchedSku) => sku.percentAbove >= REVIEW_PERCENT;
export const hasRoomToRaise = (sku: MatchedSku) => sku.percentAbove <= -REVIEW_PERCENT;

export function categoryGaps(matched: readonly MatchedSku[]): CategoryGap[] {
  return CATEGORIES.flatMap((category) => {
    const gaps = matched.filter((sku) => sku.category === category).map((sku) => sku.percentAbove);
    const percentAbove = median(gaps);
    return percentAbove === null ? [] : [{ category, skus: gaps.length, percentAbove }];
  });
}

export const averageDistance = (matched: readonly MatchedSku[]): number | null =>
  matched.length === 0 ? null : mean(matched.map((sku) => Math.abs(sku.percentAbove)));
