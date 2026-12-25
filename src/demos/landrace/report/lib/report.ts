export type RunStatus =
  | 'pending'
  | 'scraping'
  | 'scoring'
  | 'completed'
  | 'failed'
  | 'refunded';

export type DimensionKey =
  | 'menu_details'
  | 'descriptions_and_photos'
  | 'menu_prices'
  | 'menu_breadth'
  | 'menu_freshness';

export type ChainAffiliation =
  | 'independent'
  | 'small_chain'
  | 'regional_mso'
  | 'national_mso';

export interface LeaderboardRow {
  dispensary_id?: string;
  name: string;
  city?: string;
  state?: string;
  miles?: number;
  rank?: number;
  overall_score?: number;
  dimensions?: Partial<Record<DimensionKey, number>>;
  product_count?: number;
  category_breakdown?: Record<string, CategoryStats>;
  top_brands?: TopBrandEntry[];
  is_home?: boolean;
  chain_affiliation?: ChainAffiliation;
  chain_affiliation_label?: string;
  trade_area_type?:
    | 'urban'
    | 'suburban_arterial'
    | 'corridor'
    | 'tourism';
}

export interface TopBrandEntry {
  brand: string;
  count: number;
  top_category?: string;
  top_category_sku_count?: number;
  top_category_share_pct?: number;
}

export type CategoryDoseUnit = 'pct' | 'mg';

export interface CategoryStats {
  count: number;
  price_gap_pct: number | null;
  price_sku_count: number;
  avg_thc_pct: number | null;
  dose_unit?: CategoryDoseUnit;
  brand_count: number;
  in_stock_pct: number;
  image_coverage_pct: number;
  size_coverage_pct: number;
  desc_coverage_pct: number;
}

export interface HomeSummary {
  product_count?: number;
  category_breakdown?: Record<string, CategoryStats>;
  top_brands?: TopBrandEntry[];
  brand_attribution_pct?: number;
  brand_attributed_count?: number;
}

export interface CohortSummary {
  cohort_size?: number;
  avg_product_count?: number;
  median_product_count?: number;
  max_product_count?: number;
  category_avg?: Record<
    string,
    {
      avg_count: number;
      avg_thc_pct: number | null;
      avg_brand_count?: number | null;
      dose_unit?: CategoryDoseUnit;
    }
  >;
  unique_brand_count?: number;
  avg_brands_per_store?: number;
  median_brand_count?: number;
  freshness?: {
    oldest_scraped_at?: string;
    newest_scraped_at?: string;
    cohort_size?: number;
  };
}

export interface DimensionCohortStats {
  sample_size: number;
  mean: number;
  stdev: number;
  minimum: number;
  maximum: number;
  median: number;
  raws: number[];
}

export interface DimensionResult {
  dimension?: DimensionKey | string;
  key?: DimensionKey;
  label?: string;
  score?: number;
  home_score?: number;
  cohort_median?: number;
  top_performer?: { name: string; score: number };
  weight: number;
  evidence: Record<string, unknown>;
  thin_note?: string;
  cohort_stats?: DimensionCohortStats | null;
}

export type ImprovementTier = 'action' | 'hygiene';

export interface ImprovementEntry {
  id?: string;
  dimension?: DimensionKey | string;
  also_dimensions?: DimensionKey[];
  title?: string;
  observation?: string;
  action?: string;
  estimated_impact?: number;
  impact_label?: string;
  severity?: 'high' | 'medium' | 'low';
  tier?: ImprovementTier;
  moves_kpi?: string;
  protects_kpi?: string;
  proof_number?: string;
  bucket?: 'now' | 'next' | 'later';
  csv_predicted_count?: number;
}

export interface HeadlineInsight {
  kind: string;
  tone: 'positive' | 'negative' | 'neutral';
  headline: string;
  detail: string;
}

export interface ReportPayload {
  run_id: string;
  run_status: RunStatus;
  tier: 'free' | 'paid';
  rubric_version: string;
  created_at: string;
  completed_at: string | null;
  home_store: {
    id: string;
    name: string;
    city: string;
    state: string;
  };
  overall_score: number;
  cohort_median?: number;
  rank?: number;
  cohort_size?: number;
  leaderboard: LeaderboardRow[];
  dimensions: DimensionResult[];
  improvements: ImprovementEntry[];
  home_summary?: HomeSummary;
  cohort_summary?: CohortSummary;
  headline_insights?: HeadlineInsight[];
  scrape_status?: 'empty_menu';
  home_product_count?: number;
}

export const DIMENSION_LABELS: Record<DimensionKey, string> = {
  menu_details: 'Menu details',
  descriptions_and_photos: 'Descriptions and photos',
  menu_prices: 'Pricing',
  menu_breadth: 'Catalog breadth',
  menu_freshness: 'Content freshness',
};

export const DIMENSION_ORDER: DimensionKey[] = [
  'menu_details',
  'descriptions_and_photos',
  'menu_prices',
  'menu_breadth',
  'menu_freshness',
];

export function formatScore(value: number): string {
  return Math.round(value).toString();
}

export function rankLabel(rank: number): string {
  return `#${rank}`;
}

export function dimLabel(key: DimensionKey): string {
  return DIMENSION_LABELS[key];
}

export function splitImprovementsByTier(
  improvements: ImprovementEntry[],
): { action: ImprovementEntry[]; hygiene: ImprovementEntry[] } {
  const action: ImprovementEntry[] = [];
  const hygiene: ImprovementEntry[] = [];
  for (const entry of improvements) {
    if (entry.tier === 'hygiene') {
      hygiene.push(entry);
    } else {
      action.push(entry);
    }
  }
  return { action, hygiene };
}

export function splitImprovementsByBucket(
  improvements: ImprovementEntry[],
): {
  now: ImprovementEntry[];
  next: ImprovementEntry[];
  later: ImprovementEntry[];
} {
  const now: ImprovementEntry[] = [];
  const next: ImprovementEntry[] = [];
  const later: ImprovementEntry[] = [];
  for (const entry of improvements) {
    if (entry.bucket === 'now') {
      now.push(entry);
    } else if (entry.bucket === 'later') {
      later.push(entry);
    } else if (entry.bucket === 'next') {
      next.push(entry);
    } else if (entry.tier === 'hygiene') {
      later.push(entry);
    } else {
      next.push(entry);
    }
  }
  return { now, next, later };
}
