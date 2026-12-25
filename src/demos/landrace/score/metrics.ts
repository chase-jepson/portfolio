import { usesStrainType } from './category-kinds';
import { DESCRIPTION_MIN_CHARS, STALE_CONTENT_DAYS } from './constants';
import type { FixtureStore, MenuItem } from '../fixture/types';

const MIN_NEARBY_STORES = 3;

export interface ComparableSku {
  category: string;
  type: string;
  size: string;
  priceCents: number;
}

export interface NearbyPrice {
  medianCents: number;
  stores: number;
}

export interface StoreMetrics {
  productCount: number;
  metadataFillRate: number;
  descriptionRate: number;
  imageRate: number;
  brandCount: number;
  contentSkuCount: number;
  staleCompleteSkus: number;
  staleIncompleteSkus: number;
  categories: Record<string, number>;
  comparableSkus: readonly ComparableSku[];
}

export interface CohortContext {
  nearbyPrices: Record<string, NearbyPrice>;
  maxCategoryCount: number;
  medianBrandCount: number;
}

const METADATA_FIELDS = ['thc', 'weight', 'strainType', 'subcategory', 'price'] as const;
type MetadataField = (typeof METADATA_FIELDS)[number];

const itemsWhereFieldApplies = (items: readonly MenuItem[], field: MetadataField) =>
  field === 'strainType' ? items.filter((i) => usesStrainType(i.category)) : items;

export function median(xs: number[]): number | null {
  if (xs.length === 0) return null;
  const sorted = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const upper = sorted[mid] as number;
  return sorted.length % 2 === 1 ? upper : ((sorted[mid - 1] as number) + upper) / 2;
}

const isFilled = (value: string) => value.trim().length > 0;
const hasField = (item: MenuItem, field: MetadataField) =>
  field === 'price' ? item.price !== null : isFilled(item[field]);
const share = (count: number, total: number) => (total === 0 ? 0 : count / total);

export const sizeKey = ({ category, type, size }: ComparableSku) => `${category}|${type}|${size}`;

function comparableSkus(items: readonly MenuItem[]): ComparableSku[] {
  return items.flatMap(({ category, subcategory, weight, price }) =>
    price === null || !isFilled(subcategory) || !isFilled(weight)
      ? []
      : [{ category, type: subcategory.trim(), size: weight.trim(), priceCents: Math.round(price * 100) }],
  );
}

function categoryCounts(items: readonly MenuItem[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const { category } of items) counts[category] = (counts[category] ?? 0) + 1;
  return counts;
}

export const hasLongDescription = (item: MenuItem) => item.description.trim().length >= DESCRIPTION_MIN_CHARS;
export const hasImage = (item: MenuItem) => isFilled(item.imageUrl);
export const isComplete = (item: MenuItem) => hasLongDescription(item) && hasImage(item);

export const hasContent = (item: MenuItem) => item.contentAgeDays !== null;
export const isStale = (item: MenuItem) => (item.contentAgeDays ?? 0) >= STALE_CONTENT_DAYS;

export const staleContentRate = (m: StoreMetrics) =>
  share(m.staleCompleteSkus + m.staleIncompleteSkus, m.contentSkuCount);

export function storeMetrics(s: FixtureStore): StoreMetrics {
  const items = s.scrape.items;
  const total = items.length;
  const fieldRates = METADATA_FIELDS.flatMap((f) => {
    const applicable = itemsWhereFieldApplies(items, f);
    return applicable.length === 0 ? [] : [share(applicable.filter((i) => hasField(i, f)).length, applicable.length)];
  });
  const withContent = items.filter(hasContent);
  const stale = withContent.filter(isStale);
  return {
    productCount: total,
    metadataFillRate: share(fieldRates.reduce((a, b) => a + b, 0), fieldRates.length),
    descriptionRate: share(items.filter(hasLongDescription).length, total),
    imageRate: share(items.filter(hasImage).length, total),
    brandCount: new Set(items.map((i) => i.brand.trim()).filter((b) => b !== '')).size,
    contentSkuCount: withContent.length,
    staleCompleteSkus: stale.filter(isComplete).length,
    staleIncompleteSkus: stale.filter((i) => !isComplete(i)).length,
    categories: categoryCounts(items),
    comparableSkus: comparableSkus(items),
  };
}

function nearbyPrices(stores: readonly StoreMetrics[]): Record<string, NearbyPrice> {
  const found = new Map<string, { prices: number[]; stores: Set<StoreMetrics> }>();
  for (const store of stores) {
    for (const sku of store.comparableSkus) {
      const seen = found.get(sizeKey(sku));
      found.set(sizeKey(sku), {
        prices: [...(seen?.prices ?? []), sku.priceCents],
        stores: new Set([...(seen?.stores ?? []), store]),
      });
    }
  }
  return Object.fromEntries(
    [...found]
      .filter(([, { stores: sellers }]) => sellers.size >= MIN_NEARBY_STORES)
      .map(([key, { prices, stores: sellers }]) => [key, { medianCents: median(prices) as number, stores: sellers.size }]),
  );
}

export function cohortContext(all: StoreMetrics[]): CohortContext {
  return {
    nearbyPrices: nearbyPrices(all),
    maxCategoryCount: Math.max(0, ...all.map((m) => Object.keys(m.categories).length)),
    medianBrandCount: median(all.map((m) => m.brandCount)) ?? 0,
  };
}
