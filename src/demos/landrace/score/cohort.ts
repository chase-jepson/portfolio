import { COHORT_SIZE } from './constants';
import { cohortContext, storeMetrics, type CohortContext, type StoreMetrics } from './metrics';
import { overallScore, scoreDimensions } from './score';
import type { DemoDimension } from './constants';
import type { FixtureStore, MarketFixture } from '../fixture/types';

export type ScoredStore = {
  store: FixtureStore;
  metrics: StoreMetrics;
  dims: Record<DemoDimension, number>;
  overall: number;
};

export interface RankedStore {
  entry: ScoredStore;
  rank: number;
}

export const milesBetween = (a: FixtureStore, b: FixtureStore) => Math.hypot(a.x - b.x, a.y - b.y);

export function selectCohort(m: MarketFixture, homeId: string): FixtureStore[] {
  const home = m.stores.find((s) => s.id === homeId);
  if (!home) throw new Error(`Unknown store: ${homeId}`);
  return m.stores
    .filter((s) => s.id !== homeId)
    .sort((a, b) => milesBetween(a, home) - milesBetween(b, home) || a.id.localeCompare(b.id))
    .slice(0, COHORT_SIZE);
}

export const contextOf = (cohort: readonly ScoredStore[]): CohortContext =>
  cohortContext(cohort.map((s) => s.metrics));

export const displayScore = (overall: number) => Math.round(overall);

export function scoreMarket(m: MarketFixture, homeId: string): { home: ScoredStore; cohort: ScoredStore[] } {
  const homeStore = m.stores.find((s) => s.id === homeId);
  if (!homeStore) throw new Error(`Unknown store: ${homeId}`);
  const competitors = selectCohort(m, homeId);
  const competitorMetrics = competitors.map(storeMetrics);
  const ctx = cohortContext(competitorMetrics);
  const score = (store: FixtureStore, metrics: StoreMetrics): ScoredStore => {
    const dims = scoreDimensions(metrics, ctx);
    return { store, metrics, dims, overall: overallScore(dims) };
  };
  return {
    home: score(homeStore, storeMetrics(homeStore)),
    cohort: competitors.map((s, i) => score(s, competitorMetrics[i] as StoreMetrics)),
  };
}

export function rankStores(stores: readonly ScoredStore[]): RankedStore[] {
  const shown = (s: ScoredStore) => displayScore(s.overall);
  return [...stores]
    .sort((a, b) => shown(b) - shown(a) || a.store.id.localeCompare(b.store.id))
    .map((entry) => ({ entry, rank: 1 + stores.filter((o) => shown(o) > shown(entry)).length }));
}
