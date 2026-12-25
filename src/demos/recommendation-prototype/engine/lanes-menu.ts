import { gate, guardrail } from './checks';
import { discountOf, isOnSale, stepsBetween, type Profile } from './profile';
import { asFlag, onePerFamily, rankBy, sift } from './rank';
import type { Context, LaneResult, Product, Reason, SimilarKey } from './types';

const UNKNOWN_STEPS = Number.MAX_SAFE_INTEGER;

export function needsBattery(ctx: Context, profile: Profile, product: Product): boolean {
  return (
    ctx.rules.useHardwareFit &&
    profile.platforms.size > 0 &&
    product.category === 'CARTRIDGE' &&
    product.vapePlatform !== 'DISPOSABLE' &&
    !profile.platforms.has(product.vapePlatform ?? '')
  );
}

export function onSale(ctx: Context, profile: Profile): LaneResult {
  const candidates = ctx.products.filter(({ salePrice }) => salePrice !== null);
  const dropped = new Map<string, Reason>();
  const kept = sift(
    candidates,
    dropped,
    (product) => (isOnSale(product) ? null : 'NOT_A_REAL_SALE'),
    (product) => gate(ctx, product, { skipLimit: true }),
    (product) => guardrail(ctx, profile, product, { skipClassification: true }),
  );
  const ranked = rankBy(kept, (product) => [asFlag(!needsBattery(ctx, profile, product)), -discountOf(product)]);
  return {
    lane: 'On Sale',
    picks: onePerFamily(ctx, ranked).map((product) => ({
      id: product.id,
      facts: { lane: 'On Sale', discount: discountOf(product), needsBattery: needsBattery(ctx, profile, product) },
    })),
    candidates: new Set(candidates.map(({ id }) => id)),
    dropped,
  };
}

function similarMatches(ctx: Context, product: Product, item: Product): Record<SimilarKey, boolean> {
  return {
    subcategory: product.subcategory === item.subcategory,
    classification: stepsBetween(ctx.rules.classificationOrder, product.classification, item.classification) === 0,
    size: product.size === item.size,
    onSale: isOnSale(product),
    brand: product.brand === item.brand,
  };
}

export function similar(ctx: Context, profile: Profile): LaneResult {
  const item = ctx.cart.length > 0 ? ctx.byId.get(ctx.cart.at(-1)!)! : null;
  const dropped = new Map<string, Reason>();
  if (!item || item.category === 'ACCESSORY') return { lane: 'Similar', picks: [], candidates: new Set(), dropped };

  const candidates = ctx.products.filter(({ category }) => category === item.category);
  const kept = sift(candidates, dropped, (product) => gate(ctx, product), (product) => guardrail(ctx, profile, product));
  const keyOf: Record<SimilarKey, (product: Product) => number> = {
    subcategory: (product) => asFlag(product.subcategory === item.subcategory),
    classification: (product) =>
      stepsBetween(ctx.rules.classificationOrder, product.classification, item.classification) ?? UNKNOWN_STEPS,
    size: (product) => asFlag(product.size === item.size),
    onSale: (product) => asFlag(isOnSale(product)),
    brand: (product) => asFlag(product.brand === item.brand),
  };
  const ranked = rankBy(kept, (product) => ctx.rules.similarOrder.map((key) => keyOf[key](product)));
  const shown = onePerFamily(ctx, ranked).map(
    (best) => ranked.find(({ familyId, size }) => familyId === best.familyId && size === item.size) ?? best,
  );
  return {
    lane: 'Similar',
    picks: shown.map((product) => {
      const matches = similarMatches(ctx, product, item);
      return {
        id: product.id,
        facts: { lane: 'Similar', cartItemId: item.id, matches: ctx.rules.similarOrder.filter((key) => matches[key]) },
      };
    }),
    candidates: new Set(candidates.map(({ id }) => id)),
    dropped,
  };
}

export function accessoryAttach(ctx: Context): LaneResult {
  const items = ctx.cart.map((id) => ctx.byId.get(id)!);
  const servedBy = (accessory: Product) =>
    items.filter((item) => {
      const rule = ctx.rules.accessories.find(({ fromCategory }) => fromCategory === item.category);
      if (!rule || !rule.accessoryTypes.includes(accessory.accessoryType ?? '')) return false;
      return !rule.samePlatformOnly || accessory.vapePlatform === item.vapePlatform;
    });
  const candidates = ctx.products.filter((product) => product.category === 'ACCESSORY' && servedBy(product).length > 0);
  const dropped = new Map<string, Reason>();
  const kept = sift(candidates, dropped, (product) => gate(ctx, product));
  const ranked = rankBy(kept, (product) => [-servedBy(product).length]);
  return {
    lane: 'Accessory Attach',
    picks: onePerFamily(ctx, ranked).map((product) => ({
      id: product.id,
      facts: { lane: 'Accessory Attach', forIds: servedBy(product).map(({ id }) => id) },
    })),
    candidates: new Set(candidates.map(({ id }) => id)),
    dropped,
  };
}
