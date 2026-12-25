export type Price = number | string | null;

export interface Sku {
  readonly id: string;
  readonly name: string;
  readonly size: string;
  readonly amount: string;
  readonly uom: string;
  readonly status: 'active' | 'inactive';
  readonly kind: 'regular' | 'promo' | 'sample';
  readonly base: number | null;
  readonly stores: Readonly<Record<string, number | string>>;
}

export interface Product {
  readonly id: string;
  readonly name: string;
  readonly brand: string;
  readonly category: string;
  readonly subcategory: string;
  readonly classification: string;
  readonly tier: string | null;
  readonly isSoldByWeight?: boolean;
  readonly skus: readonly Sku[];
}

export interface Tier {
  readonly name: string;
  readonly isActive: boolean;
  readonly isBulk?: boolean;
}

export interface Catalog {
  readonly stores: readonly string[];
  readonly tiers: readonly Tier[];
  readonly products: readonly Product[];
}

export interface Target {
  readonly productId: string;
  readonly skuId?: string;
  readonly store?: string;
}

export interface PriceSet extends Target {
  readonly value: Price;
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export const findProduct = ({ products }: Catalog, id: string) => products.find((product) => same(product.id, id));

export function findSku({ products }: Catalog, id: string): { product: Product; sku: Sku } | undefined {
  for (const product of products) {
    const sku = product.skus.find((each) => same(each.id, id));
    if (sku) return { product, sku };
  }
  return undefined;
}

export const findTier = ({ tiers }: Catalog, name: string) => tiers.find((tier) => same(tier.name, name));

export function priceOf(catalog: Catalog, { productId, skuId, store }: Target): Price {
  const product = findProduct(catalog, productId);
  if (!skuId) return product?.tier ?? null;
  const sku = product?.skus.find(({ id }) => id === skuId);
  return (store ? sku?.stores[store] : sku?.base) ?? null;
}

function setOnSku(sku: Sku, { store, value }: PriceSet): Sku {
  if (!store) return { ...sku, base: value as number | null };
  const { [store]: _, ...others } = sku.stores;
  return { ...sku, stores: value === null ? others : { ...others, [store]: value } };
}

export function setPrices(catalog: Catalog, sets: readonly PriceSet[]): Catalog {
  const products = catalog.products.map((product) => {
    const mine = sets.filter(({ productId }) => productId === product.id);
    if (mine.length === 0) return product;
    const tier = mine.findLast(({ skuId }) => !skuId);
    return {
      ...product,
      tier: tier ? (tier.value as string | null) : product.tier,
      skus: product.skus.map((sku) => mine.filter(({ skuId }) => skuId === sku.id).reduce(setOnSku, sku)),
    };
  });
  return { ...catalog, products };
}

export const setTierActive = (catalog: Catalog, name: string, isActive: boolean): Catalog => ({
  ...catalog,
  tiers: catalog.tiers.map((tier) => (tier.name === name ? { ...tier, isActive } : tier)),
});
