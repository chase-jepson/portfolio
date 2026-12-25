import { contextOf } from './cohort';
import { DEMO_DIMENSIONS, DEMO_WEIGHT, type DemoDimension } from './constants';
import { median, type CohortContext, type StoreMetrics } from './metrics';
import { round1 } from './numbers';
import { exactDimensions } from './score';
import { CARD_COPY, type CopyInput } from './improvement-copy';
import { canJudgePrices, matchedSkus } from './pricing-gap';
import type { ImprovementEntry } from '../report/lib/report';

const HIGH_IMPACT = 4;
const ACTION_MIN_IMPACT = 1;
const NOW_LIMIT = 3;

const severityOf = (lift: number): ImprovementEntry['severity'] =>
  lift >= HIGH_IMPACT ? 'high' : lift >= ACTION_MIN_IMPACT ? 'medium' : 'low';

function canAdvise(dimension: DemoDimension, metrics: StoreMetrics, ctx: CohortContext): boolean {
  if (dimension === 'menu_freshness') return metrics.staleCompleteSkus > 0;
  if (dimension !== 'menu_prices') return true;
  return canJudgePrices(matchedSkus(metrics, ctx).length, metrics.productCount);
}

type Points = Record<DemoDimension, number>;
const pointsOf = (points: (dimension: DemoDimension) => number) =>
  Object.fromEntries(DEMO_DIMENSIONS.map((d) => [d, points(d)])) as Points;

interface Plan {
  gaps: Points;
  cards: ImprovementEntry[];
}

export function buildImprovements(input: CopyInput): ImprovementEntry[] {
  const { home, cohort } = input;
  const ctx = contextOf(cohort);
  const today = exactDimensions(home.metrics, ctx);
  const start: Plan = {
    gaps: pointsOf((d) => Math.max(0, (median(cohort.map((s) => s.dims[d])) ?? 0) - home.dims[d])),
    cards: [],
  };
  const { cards } = DEMO_DIMENSIONS.reduce<Plan>((plan, dimension) => {
    if (plan.gaps[dimension] <= 0 || !canAdvise(dimension, home.metrics, ctx)) return plan;
    const { after, ...copy } = CARD_COPY[dimension](input);
    const done = exactDimensions({ ...home.metrics, ...after }, ctx);
    const gains = pointsOf((d) => Math.min(Math.max(0, done[d] - today[d]), plan.gaps[d]));
    const estimated_impact = round1(DEMO_DIMENSIONS.reduce((sum, d) => sum + gains[d], 0) * DEMO_WEIGHT);
    const also_dimensions = DEMO_DIMENSIONS.filter((d) => d !== dimension && gains[d] > 0);
    const card: ImprovementEntry = {
      id: `imp-${dimension}`,
      dimension,
      ...(also_dimensions.length > 0 ? { also_dimensions } : {}),
      ...copy,
      estimated_impact,
      impact_label: `+${estimated_impact.toFixed(1)} score points`,
      severity: severityOf(estimated_impact),
      tier: estimated_impact >= ACTION_MIN_IMPACT ? 'action' : 'hygiene',
    };
    return { gaps: pointsOf((d) => plan.gaps[d] - gains[d]), cards: [...plan.cards, card] };
  }, start);
  const sorted = [...cards].sort((a, b) => (b.estimated_impact ?? 0) - (a.estimated_impact ?? 0));
  let actions = 0;
  return sorted.map((card) => {
    if (card.tier === 'hygiene') return { ...card, bucket: 'later' };
    actions += 1;
    return { ...card, bucket: actions <= NOW_LIMIT ? 'now' : 'next' };
  });
}
