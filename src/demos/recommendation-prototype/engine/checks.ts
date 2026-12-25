import { methodOf, stepsBetween, type Profile } from './profile';
import type { Context, Product, Reason } from './types';

export function gate(ctx: Context, product: Product, { skipLimit = false } = {}): Reason | null {
  if (product.sample) return 'SAMPLE';
  if (ctx.cart.includes(product.id)) return 'IN_CART';
  if (ctx.dismissed.has(product.id)) return 'DISMISSED';
  if (product.stock === 0) return 'OUT_OF_STOCK';
  if (product.hiddenFromMenu) return 'HIDDEN';
  if (product.medicalOnly && !ctx.shopper.medical) return 'MEDICAL_ONLY';
  if (!skipLimit && product.limitGrams > ctx.limitLeft) return 'OVER_LIMIT';
  return null;
}

export function strongestKnown(profile: Profile, product: Product): number | null {
  const comparable = profile.known.filter(
    (known) => known.category === product.category && known.infused === product.infused && known.thcPercent !== null,
  );
  return comparable.length === 0 ? null : Math.max(...comparable.map(({ thcPercent }) => thcPercent!));
}

function strength(ctx: Context, profile: Profile, product: Product): Reason | null {
  const { edibleMgThreshold, percentHeadroom } = ctx.rules;
  if (product.category === 'EXTRACT') return null;
  if (product.category === 'EDIBLE') {
    if (product.thcMg === null || product.thcMg < edibleMgThreshold) return null;
    const isKnownLevel = profile.known.some(({ category, thcMg }) => category === 'EDIBLE' && thcMg !== null && thcMg >= product.thcMg!);
    return isKnownLevel ? null : 'TOO_STRONG';
  }
  if (product.thcPercent === null) return null;
  const strongest = strongestKnown(profile, product);
  if (strongest === null) return 'NO_STRENGTH_TO_COMPARE';
  return product.thcPercent > strongest + percentHeadroom ? 'TOO_STRONG' : null;
}

export function closestKnownSteps(ctx: Context, profile: Profile, product: Product): number | null {
  if (product.classification === null) return null;
  const steps = [...profile.classifications].map((known) => stepsBetween(ctx.rules.classificationOrder, known, product.classification)!);
  return steps.length === 0 ? Infinity : Math.min(...steps);
}

export function guardrail(ctx: Context, profile: Profile, product: Product, { skipClassification = false } = {}): Reason | null {
  if (!ctx.rules.useFamiliarity) return null;
  if (product.infused && !profile.hasInfusedPurchase) return 'NEW_TO_INFUSED';
  const method = methodOf(product.category, ctx.rules.methodGroups);
  if (method !== null && !profile.methods.has(method)) return 'NEW_METHOD';
  if (!skipClassification) {
    const steps = closestKnownSteps(ctx, profile, product);
    if (steps === null) return 'UNKNOWN_CLASSIFICATION';
    if (steps > ctx.rules.maxClassificationSteps) return 'CLASSIFICATION_TOO_FAR';
  }
  return strength(ctx, profile, product);
}
