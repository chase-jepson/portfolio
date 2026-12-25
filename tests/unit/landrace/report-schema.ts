import { z } from 'astro/zod';

const num = z.number();
const optionalNum = z.number().optional();
const nullableNum = z.number().nullable();

const categoryStats = z
  .object({
    count: num,
    price_gap_pct: nullableNum,
    price_sku_count: num,
    avg_thc_pct: nullableNum,
    dose_unit: z.enum(['pct', 'mg']),
    brand_count: num,
    in_stock_pct: num,
    image_coverage_pct: num,
    size_coverage_pct: num,
    desc_coverage_pct: num,
  })
  .strict();

const topBrand = z
  .object({
    brand: z.string().min(1),
    count: num,
    top_category: z.string(),
    top_category_sku_count: num,
    top_category_share_pct: num,
  })
  .strict();

const leaderboardRow = z
  .object({
    dispensary_id: z.string(),
    name: z.string().min(1),
    city: z.string().min(1),
    state: z.string().length(2),
    miles: num,
    rank: num,
    overall_score: num,
    dimensions: z.record(z.string(), num),
    product_count: num,
    category_breakdown: z.record(z.string(), categoryStats),
    top_brands: z.array(topBrand),
    is_home: z.boolean(),
    chain_affiliation: z.enum(['independent', 'small_chain', 'regional_mso', 'national_mso']),
    chain_affiliation_label: z.string().min(1),
    trade_area_type: z.enum(['urban', 'suburban_arterial', 'corridor', 'tourism']),
  })
  .strict();

const dimension = z
  .object({
    key: z.string(),
    dimension: z.string(),
    label: z.string().min(1),
    score: num,
    home_score: num,
    cohort_median: num,
    top_performer: z.object({ name: z.string().min(1), score: num }).strict(),
    weight: num,
    evidence: z.record(z.string(), num),
    thin_note: z.string().min(1).optional(),
    cohort_stats: z
      .object({
        sample_size: num,
        mean: num,
        stdev: num,
        minimum: num,
        maximum: num,
        median: num,
        raws: z.array(num),
      })
      .strict(),
  })
  .strict();

const improvement = z
  .object({
    id: z.string(),
    dimension: z.string(),
    also_dimensions: z.array(z.string()).min(1).optional(),
    title: z.string().min(1),
    observation: z.string().min(1),
    action: z.string().min(1),
    moves_kpi: z.string().min(1),
    protects_kpi: z.string().min(1),
    proof_number: z.string().min(1).optional(),
    estimated_impact: num,
    impact_label: z.string().regex(/^\+\d+(\.\d)? score points$/),
    severity: z.enum(['high', 'medium', 'low']),
    tier: z.enum(['action', 'hygiene']),
    bucket: z.enum(['now', 'next', 'later']),
    csv_predicted_count: optionalNum,
  })
  .strict();

const insight = z
  .object({
    kind: z.string(),
    tone: z.enum(['positive', 'negative', 'neutral']),
    headline: z.string().min(1),
    detail: z.string().min(1),
  })
  .strict();

const homeSummary = z
  .object({
    product_count: num,
    category_breakdown: z.record(z.string(), categoryStats),
    top_brands: z.array(topBrand),
    brand_attribution_pct: num,
    brand_attributed_count: num,
  })
  .strict();

const cohortSummary = z
  .object({
    cohort_size: num,
    avg_product_count: num,
    median_product_count: num,
    max_product_count: num,
    category_avg: z.record(
      z.string(),
      z
        .object({
          avg_count: num,
          avg_thc_pct: nullableNum,
          avg_brand_count: num,
          dose_unit: z.enum(['pct', 'mg']),
        })
        .strict(),
    ),
    unique_brand_count: num,
    avg_brands_per_store: num,
    median_brand_count: num,
    freshness: z
      .object({ oldest_scraped_at: z.string(), newest_scraped_at: z.string(), cohort_size: num })
      .strict(),
  })
  .strict();

export const reportSchema = z
  .object({
    run_id: z.string(),
    run_status: z.literal('completed'),
    tier: z.literal('paid'),
    rubric_version: z.string(),
    created_at: z.string(),
    completed_at: z.string(),
    home_store: z
      .object({ id: z.string(), name: z.string().min(1), city: z.string().min(1), state: z.string().length(2) })
      .strict(),
    overall_score: num,
    cohort_median: num,
    rank: num,
    cohort_size: num,
    leaderboard: z.array(leaderboardRow),
    dimensions: z.array(dimension),
    improvements: z.array(improvement),
    home_summary: homeSummary,
    cohort_summary: cohortSummary,
    headline_insights: z.array(insight).length(3),
  })
  .strict();
