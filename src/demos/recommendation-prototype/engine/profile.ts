import type { Classification, Context, HistoryLine, Product } from './types';

const DAY_MS = 86_400_000;

export const daysAgo = (date: string, today: string) => (Date.parse(today) - Date.parse(date)) / DAY_MS;

export interface Profile {
  kept: { line: HistoryLine; product: Product; daysAgo: number }[];
  visits: ReadonlyMap<string, number[]>;
  known: Product[];
  hasInfusedPurchase: boolean;
  methods: ReadonlySet<string>;
  classifications: ReadonlySet<Classification>;
  platforms: ReadonlySet<string>;
}

export function methodOf(category: string, methodGroups: Record<string, string[]>): string | null {
  return Object.keys(methodGroups).find((group) => methodGroups[group]!.includes(category)) ?? null;
}

const isKept = (line: HistoryLine, product: Product) =>
  line.quantity - line.returned > 0 && product.category !== 'NON-INV' && !product.sample;

function visitsOf(kept: Profile['kept'], windowDays: number): Map<string, number[]> {
  const visits = new Map<string, Set<number>>();
  for (const { line, daysAgo: days } of kept) {
    if (days > windowDays) continue;
    visits.set(line.productId, (visits.get(line.productId) ?? new Set()).add(days));
  }
  return new Map([...visits].map(([id, days]) => [id, [...days].sort((a, b) => b - a)]));
}

export function profileOf(ctx: Context): Profile {
  const { rules, today, shopper, byId, cart } = ctx;
  const kept = shopper.history
    .map((line) => ({ line, product: byId.get(line.productId)!, daysAgo: daysAgo(line.date, today) }))
    .filter(({ line, product }) => isKept(line, product));
  const recent = kept.filter(({ daysAgo: days }) => days <= rules.familiarDays).map(({ product }) => product);
  const known = [...new Set([...recent, ...cart.map((id) => byId.get(id)!)])];
  const owned = kept
    .map(({ product }) => product)
    .filter(({ category, vapePlatform }) => vapePlatform && vapePlatform !== 'DISPOSABLE' && (category === 'CARTRIDGE' || category === 'ACCESSORY'));
  return {
    kept,
    visits: visitsOf(kept, rules.buyAgainDays),
    known,
    hasInfusedPurchase: recent.some(({ infused }) => infused),
    methods: new Set(known.map(({ category }) => methodOf(category, rules.methodGroups)).filter((group) => group !== null)),
    classifications: new Set(known.map(({ classification }) => classification).filter((c) => c !== null)),
    platforms: new Set(owned.map(({ vapePlatform }) => vapePlatform!)),
  };
}

export const recency = (days: readonly number[], halfLifeDays: number) =>
  days.reduce((sum, ago) => sum + 0.5 ** (ago / halfLifeDays), 0);

export function brandScore(ctx: Context, profile: Profile, brand: string): number {
  if (!ctx.rules.useBrandFit) return 0;
  const lines = profile.kept.filter(({ product, daysAgo: days }) => product.brand === brand && days <= ctx.rules.buyAgainDays);
  return recency(lines.map(({ daysAgo: days }) => days), ctx.rules.recencyHalfLifeDays);
}

export const isOnSale = ({ salePrice, price }: Product) => salePrice !== null && salePrice < price;
export const priceNow = (product: Product) => (isOnSale(product) ? product.salePrice! : product.price);
export const discountOf = (product: Product) => (isOnSale(product) ? (product.price - product.salePrice!) / product.price : 0);

export function stepsBetween(order: readonly Classification[], a: Classification | null, b: Classification | null): number | null {
  if (a === null || b === null) return null;
  return Math.abs(order.indexOf(a) - order.indexOf(b));
}
