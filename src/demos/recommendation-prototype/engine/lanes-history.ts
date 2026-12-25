import { gate, guardrail } from './checks';
import { discountOf, priceNow, recency, type Profile } from './profile';
import { asFlag, onePerFamily, rankBy, sift } from './rank';
import type { Context, LaneResult, Product, Reason } from './types';

const boughtProducts = (ctx: Context, profile: Profile) => [...profile.visits.keys()].map((id) => ctx.byId.get(id)!);

export function buyAgain(ctx: Context, profile: Profile): LaneResult {
  const bought = boughtProducts(ctx, profile);
  const families = new Set(bought.map(({ familyId }) => familyId));
  const otherSizes = ctx.products.filter(({ id, familyId }) => families.has(familyId) && !profile.visits.has(id));
  const dropped = new Map<string, Reason>();
  const kept = [
    ...sift(bought, dropped, (product) => gate(ctx, product)),
    ...sift(otherSizes, dropped, (product) => gate(ctx, product), (product) => guardrail(ctx, profile, product)),
  ];
  const visitsOf = (product: Product) =>
    profile.visits.get(product.id) ??
    bought.filter(({ familyId }) => familyId === product.familyId).flatMap(({ id }) => profile.visits.get(id)!);
  const ranked = rankBy(kept, (product) => [
    asFlag(profile.visits.has(product.id)),
    -recency(visitsOf(product), ctx.rules.recencyHalfLifeDays),
    -discountOf(product),
    priceNow(product),
  ]);
  return {
    lane: 'Buy Again',
    picks: onePerFamily(ctx, ranked).map((product) => {
      const visits = visitsOf(product);
      const isOtherSize = !profile.visits.has(product.id);
      return { id: product.id, facts: { lane: 'Buy Again', visits: visits.length, lastDaysAgo: Math.min(...visits), isOtherSize } };
    }),
    candidates: new Set([...bought, ...otherSizes].map(({ id }) => id)),
    dropped,
  };
}

const median = (values: readonly number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
};

export function rhythmOf(visits: readonly number[]) {
  const gaps = visits.slice(1).map((ago, i) => visits[i]! - ago);
  const mean = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
  const spread = Math.sqrt(gaps.reduce((sum, gap) => sum + (gap - mean) ** 2, 0) / gaps.length);
  const medianGap = median(gaps);
  const lastDaysAgo = visits.at(-1)!;
  return { gaps, medianGap, lastDaysAgo, daysOverdue: lastDaysAgo - medianGap, regularity: Math.max(0, 1 - spread / mean) };
}

export function replenishment(ctx: Context, profile: Profile): LaneResult {
  const { replenishmentMinVisits, replenishmentMinRegularity } = ctx.rules;
  const bought = boughtProducts(ctx, profile);
  const dropped = new Map<string, Reason>();
  const visitsOf = (product: Product) => profile.visits.get(product.id)!;
  const kept = sift(
    bought,
    dropped,
    (product) => gate(ctx, product),
    (product) => guardrail(ctx, profile, product),
    (product) => (visitsOf(product).length < replenishmentMinVisits ? 'TOO_FEW_VISITS' : null),
    (product) => (rhythmOf(visitsOf(product)).regularity < replenishmentMinRegularity ? 'IRREGULAR' : null),
    (product) => (rhythmOf(visitsOf(product)).daysOverdue < 0 ? 'NOT_DUE' : null),
  );
  const ranked = rankBy(kept, (product) => {
    const { daysOverdue, regularity } = rhythmOf(visitsOf(product));
    return [-daysOverdue, -regularity];
  });
  return {
    lane: 'Replenishment Due',
    picks: onePerFamily(ctx, ranked).map((product) => {
      const { medianGap, lastDaysAgo, daysOverdue, regularity } = rhythmOf(visitsOf(product));
      const visits = visitsOf(product).length;
      return { id: product.id, facts: { lane: 'Replenishment Due', visits, medianGap, lastDaysAgo, daysOverdue, regularity } };
    }),
    candidates: new Set(bought.map(({ id }) => id)),
    dropped,
  };
}
