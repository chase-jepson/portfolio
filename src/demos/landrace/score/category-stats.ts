import { isPercentDose } from './category-kinds';
import type { ScoredStore } from './cohort';
import { hasImage, hasLongDescription, type CohortContext } from './metrics';
import { mean, percent, round1 } from './numbers';
import { categoryGaps, matchedSkus, type CategoryGap } from './pricing-gap';
import { CATEGORIES, type MenuItem } from '../fixture/types';
import type { CategoryDoseUnit, CategoryStats, TopBrandEntry } from '../report/lib/report';

export const TOP_BRAND_LIMIT = 5;

export const doseUnit = (category: string): CategoryDoseUnit =>
  isPercentDose(category) ? 'pct' : 'mg';

const isFilled = (value: string) => value.trim().length > 0;

const THC_PERCENT = /^(\d+(?:\.\d+)?)%$/;

export function itemsByCategory(items: readonly MenuItem[]): Array<[string, MenuItem[]]> {
  return CATEGORIES.map((c): [string, MenuItem[]] => [c, items.filter((i) => i.category === c)]).filter(
    ([, list]) => list.length > 0,
  );
}

const brandsOf = (items: readonly MenuItem[]) => items.map((i) => i.brand.trim()).filter(isFilled);

function categoryStats(category: string, items: readonly MenuItem[], gap: CategoryGap | undefined): CategoryStats {
  const thc = items.flatMap((i) => {
    const match = THC_PERCENT.exec(i.thc);
    return match ? [Number(match[1])] : [];
  });
  const unit = doseUnit(category);
  return {
    count: items.length,
    price_gap_pct: gap ? Math.round(gap.percentAbove) + 0 : null,
    price_sku_count: gap?.skus ?? 0,
    avg_thc_pct: unit === 'pct' && thc.length > 0 ? round1(mean(thc)) : null,
    dose_unit: unit,
    brand_count: new Set(brandsOf(items)).size,
    in_stock_pct: 100,
    image_coverage_pct: percent(items.filter(hasImage).length, items.length),
    size_coverage_pct: percent(items.filter((i) => isFilled(i.weight)).length, items.length),
    desc_coverage_pct: percent(items.filter(hasLongDescription).length, items.length),
  };
}

export function categoryBreakdown({ store, metrics }: ScoredStore, ctx: CohortContext): Record<string, CategoryStats> {
  const gaps = new Map(categoryGaps(matchedSkus(metrics, ctx)).map((gap) => [gap.category, gap]));
  return Object.fromEntries(itemsByCategory(store.scrape.items).map(([c, list]) => [c, categoryStats(c, list, gaps.get(c))]));
}

export function topBrands(items: readonly MenuItem[], limit = TOP_BRAND_LIMIT): TopBrandEntry[] {
  const totals = new Map<string, number>();
  for (const brand of brandsOf(items)) totals.set(brand, (totals.get(brand) ?? 0) + 1);
  const categoryTotals = new Map(itemsByCategory(items).map(([c, list]) => [c, list.length] as const));
  return [...totals.entries()]
    .sort(([a, na], [b, nb]) => nb - na || a.localeCompare(b))
    .slice(0, limit)
    .map(([brand, total]) => {
      const mine = itemsByCategory(items.filter((i) => i.brand.trim() === brand));
      const [topCategory, topList] = mine.reduce((best, cur) => (cur[1].length > best[1].length ? cur : best));
      return {
        brand,
        count: total,
        top_category: topCategory,
        top_category_sku_count: topList.length,
        top_category_share_pct: percent(topList.length, categoryTotals.get(topCategory) ?? 0),
      };
    });
}
