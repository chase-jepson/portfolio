import { DEMO_DIMENSIONS, DEMO_WEIGHT, type DemoDimension } from './constants';
import { usesStrainType } from './category-kinds';
import { contextOf, type ScoredStore } from './cohort';
import { median, staleContentRate } from './metrics';
import { mean, percent, round1, round2 } from './numbers';
import { THIN_PRICE_ADVICE, averageDistance, canJudgePrices, matchedSkus, thinPriceNote } from './pricing-gap';
import { DIMENSION_LABELS, type DimensionCohortStats, type DimensionResult } from '../report/lib/report';
import type { MenuItem } from '../fixture/types';

const filled = (value: string) => value.trim().length > 0;

function evidenceFor(
  dimension: DemoDimension,
  home: ScoredStore,
  cohort: readonly ScoredStore[],
): Record<string, number> {
  const items: readonly MenuItem[] = home.store.scrape.items;
  const total = items.length;
  const share = (part: (i: MenuItem) => boolean) => percent(items.filter(part).length, total);
  switch (dimension) {
    case 'menu_details': {
      const strainItems = items.filter((i) => usesStrainType(i.category));
      return {
        thc_filled_pct: share((i) => filled(i.thc)),
        weight_filled_pct: share((i) => filled(i.weight)),
        strain_type_filled_pct: percent(strainItems.filter((i) => filled(i.strainType)).length, strainItems.length),
        subcategory_filled_pct: share((i) => filled(i.subcategory)),
        price_filled_pct: share((i) => i.price !== null),
      };
    }
    case 'descriptions_and_photos':
      return {
        description_coverage_pct: round1(100 * home.metrics.descriptionRate),
        image_coverage_pct: round1(100 * home.metrics.imageRate),
      };
    case 'menu_prices': {
      const matched = matchedSkus(home.metrics, contextOf(cohort));
      const distance = averageDistance(matched);
      return {
        compared_sku_count: matched.length,
        left_out_sku_count: total - matched.length,
        ...(distance === null ? {} : { price_distance_pct: round1(distance) }),
      };
    }
    case 'menu_breadth':
      return {
        category_count: Object.keys(home.metrics.categories).length,
        brand_count: home.metrics.brandCount,
      };
    case 'menu_freshness':
      return {
        content_sku_count: home.metrics.contentSkuCount,
        stale_content_pct: round1(100 * staleContentRate(home.metrics)),
      };
  }
}

function distribution(raws: readonly number[]): DimensionCohortStats {
  const avg = mean(raws);
  const variance = mean(raws.map((r) => (r - avg) ** 2));
  return {
    sample_size: raws.length,
    mean: round1(avg),
    stdev: round2(Math.sqrt(variance)),
    minimum: Math.min(...raws),
    maximum: Math.max(...raws),
    median: round1(median([...raws]) ?? 0),
    raws: [...raws],
  };
}

function topCompetitor(cohort: readonly ScoredStore[], dimension: DemoDimension) {
  const ctx = contextOf(cohort);
  const isJudged = ({ metrics }: ScoredStore) =>
    dimension !== 'menu_prices' || canJudgePrices(matchedSkus(metrics, ctx).length, metrics.productCount);
  const best = cohort.filter(isJudged).sort(
    (a, b) => b.dims[dimension] - a.dims[dimension] || a.store.id.localeCompare(b.store.id),
  )[0];
  return best ? { name: best.store.name, score: best.dims[dimension] } : undefined;
}

export const competitorMedian = (cohort: readonly ScoredStore[], dimension: DemoDimension): number =>
  round1(median(cohort.map((s) => s.dims[dimension])) ?? 0);

export function buildDimensions(home: ScoredStore, cohort: readonly ScoredStore[]): DimensionResult[] {
  const thinNote = thinPriceNote(matchedSkus(home.metrics, contextOf(cohort)).length, home.metrics.productCount);
  return DEMO_DIMENSIONS.map((key) => ({
    key,
    dimension: key,
    label: DIMENSION_LABELS[key],
    score: home.dims[key],
    home_score: home.dims[key],
    cohort_median: competitorMedian(cohort, key),
    top_performer: topCompetitor(cohort, key),
    weight: DEMO_WEIGHT,
    evidence: evidenceFor(key, home, cohort),
    ...(key === 'menu_prices' && thinNote ? { thin_note: `${thinNote} ${THIN_PRICE_ADVICE}` } : {}),
    cohort_stats: distribution([home.dims[key], ...cohort.map((s) => s.dims[key])]),
  }));
}
