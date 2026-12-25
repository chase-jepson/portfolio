import type { Context, Product, Reason } from './types';

export function rankBy<T extends { id: string }>(items: readonly T[], keys: (item: T) => number[]): T[] {
  const withKeys = items.map((item) => ({ item, keys: keys(item) }));
  withKeys.sort((a, b) => {
    for (let i = 0; i < a.keys.length; i += 1) {
      if (a.keys[i] !== b.keys[i]) return a.keys[i]! - b.keys[i]!;
    }
    return a.item.id < b.item.id ? -1 : a.item.id > b.item.id ? 1 : 0;
  });
  return withKeys.map(({ item }) => item);
}

export function onePerFamily<T extends { id: string }>(ctx: Context, ranked: readonly T[]): T[] {
  const seen = new Set<string>();
  return ranked.filter(({ id }) => {
    const family = ctx.byId.get(id)!.familyId;
    if (seen.has(family)) return false;
    seen.add(family);
    return true;
  });
}

export function sift(
  products: readonly Product[],
  dropped: Map<string, Reason>,
  ...tests: ((product: Product) => Reason | null)[]
): Product[] {
  return products.filter((product) => {
    for (const test of tests) {
      const reason = test(product);
      if (reason) {
        dropped.set(product.id, reason);
        return false;
      }
    }
    return true;
  });
}

export const asFlag = (isTrue: boolean) => (isTrue ? 0 : 1);
