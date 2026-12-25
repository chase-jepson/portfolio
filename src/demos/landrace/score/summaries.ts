import { categoryBreakdown, topBrands } from './category-stats';
import { contextOf, type ScoredStore } from './cohort';
import { median } from './metrics';
import { mean, percent, round1 } from './numbers';
import { CATEGORIES } from '../fixture/types';
import type { CategoryDoseUnit, CohortSummary, HomeSummary } from '../report/lib/report';

const average = (values: ReadonlyArray<number | null | undefined>): number | null => {
  const real = values.filter((v): v is number => typeof v === 'number');
  return real.length === 0 ? null : mean(real);
};

export function buildCohortSummary(cohort: readonly ScoredStore[]): CohortSummary {
  const counts = cohort.map((s) => s.metrics.productCount);
  const ctx = contextOf(cohort);
  const breakdowns = cohort.map((s) => categoryBreakdown(s, ctx));
  const scrapedAt = cohort.map((s) => s.store.scrape.scrapedAt).sort();
  const category_avg: NonNullable<CohortSummary['category_avg']> = {};
  for (const category of CATEGORIES) {
    const carriers = breakdowns.flatMap((b) => (b[category] ? [b[category]] : []));
    if (carriers.length === 0) continue;
    const avgThc = average(carriers.map((c) => c.avg_thc_pct));
    category_avg[category] = {
      avg_count: round1(carriers.reduce((sum, c) => sum + c.count, 0) / cohort.length),
      avg_thc_pct: avgThc === null ? null : round1(avgThc),
      avg_brand_count: round1(mean(carriers.map((c) => c.brand_count))),
      dose_unit: carriers[0]?.dose_unit as CategoryDoseUnit,
    };
  }
  const brands = new Set(cohort.flatMap((s) => s.store.scrape.items.map((i) => i.brand.trim()).filter((b) => b !== '')));
  return {
    cohort_size: cohort.length,
    avg_product_count: round1(mean(counts)),
    median_product_count: median(counts) ?? 0,
    max_product_count: Math.max(0, ...counts),
    category_avg,
    unique_brand_count: brands.size,
    avg_brands_per_store: round1(mean(cohort.map((s) => s.metrics.brandCount))),
    median_brand_count: median(cohort.map((s) => s.metrics.brandCount)) ?? 0,
    freshness: {
      oldest_scraped_at: scrapedAt[0],
      newest_scraped_at: scrapedAt[scrapedAt.length - 1],
      cohort_size: cohort.length,
    },
  };
}

export function buildHomeSummary(home: ScoredStore, cohort: readonly ScoredStore[]): HomeSummary {
  const items = home.store.scrape.items;
  const attributed = items.filter((i) => i.brand.trim() !== '').length;
  return {
    product_count: items.length,
    category_breakdown: categoryBreakdown(home, contextOf(cohort)),
    top_brands: topBrands(items),
    brand_attribution_pct: percent(attributed, items.length),
    brand_attributed_count: attributed,
  };
}
