import { DEMO_DIMENSIONS } from './constants';
import { categoryBreakdown, topBrands } from './category-stats';
import { contextOf, milesBetween, rankStores, scoreMarket, type RankedStore } from './cohort';
import { buildDimensions } from './dimension-results';
import { buildImprovements } from './improvements';
import { buildInsights } from './insights';
import { median, type CohortContext } from './metrics';
import { round1 } from './numbers';
import { buildCohortSummary, buildHomeSummary } from './summaries';
import type { Chain, FixtureStore, MarketFixture } from '../fixture/types';
import type { LeaderboardRow, ReportPayload } from '../report/lib/report';

const CHAIN_LABELS: Record<Chain, string> = {
  independent: 'Independent',
  small_chain: 'Small chain',
  regional_mso: 'Regional MSO',
  national_mso: 'National MSO',
};
const RUBRIC_VERSION = 'demo-1';

function leaderboardRow(r: RankedStore, home: FixtureStore, ctx: CohortContext): LeaderboardRow {
  const { store, dims, overall } = r.entry;
  const items = store.scrape.items;
  return {
    dispensary_id: store.id,
    name: store.name,
    city: store.city,
    state: store.state,
    miles: store.id === home.id ? 0 : round1(milesBetween(store, home)),
    rank: r.rank,
    overall_score: overall,
    dimensions: Object.fromEntries(DEMO_DIMENSIONS.map((k) => [k, dims[k]])),
    product_count: items.length,
    category_breakdown: categoryBreakdown(r.entry, ctx),
    top_brands: topBrands(items),
    is_home: store.id === home.id,
    chain_affiliation: store.chain,
    chain_affiliation_label: CHAIN_LABELS[store.chain],
    trade_area_type: store.tradeArea,
  };
}

export function buildReport(m: MarketFixture, homeId: string, now: Date): ReportPayload {
  const { home, cohort } = scoreMarket(m, homeId);
  const ranked = rankStores([home, ...cohort]);
  const homeRank = ranked.find((r) => r.entry.store.id === homeId) as RankedStore;
  const ctx = contextOf(cohort);
  const improvements = buildImprovements({ home, cohort });
  const cohortSummary = buildCohortSummary(cohort);
  const stamp = now.toISOString();
  const isEmpty = home.metrics.productCount === 0;
  return {
    run_id: `demo-${homeId}`,
    run_status: 'completed',
    tier: 'paid',
    rubric_version: RUBRIC_VERSION,
    created_at: stamp,
    completed_at: stamp,
    home_store: { id: home.store.id, name: home.store.name, city: home.store.city, state: home.store.state },
    overall_score: home.overall,
    cohort_median: round1(median(cohort.map((s) => s.overall)) ?? 0),
    rank: homeRank.rank,
    cohort_size: cohort.length,
    leaderboard: ranked.map((r) => leaderboardRow(r, home.store, ctx)),
    dimensions: buildDimensions(home, cohort),
    improvements,
    home_summary: buildHomeSummary(home, cohort),
    cohort_summary: cohortSummary,
    headline_insights: buildInsights(home, cohort, ranked),
    ...(isEmpty ? { scrape_status: 'empty_menu' as const, home_product_count: 0 } : {}),
  };
}

