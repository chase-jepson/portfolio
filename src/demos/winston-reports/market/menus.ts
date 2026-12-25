import raw from './market.json';

export interface Store {
  id: string;
  name: string;
  miles: number;
  read: string | null;
  menu: 'full' | 'partial' | 'none';
  hue: number | null;
  map: readonly [number, number];
  across?: number;
}

export interface Product {
  id: string;
  brand: string;
  name: string;
  category: string;
  type: string;
  size: string;
  pack: number | null;
}

export interface Listing {
  store: Store;
  product: Product;
  regular: number;
  deal: string | null;
  price: number;
}

type RawProduct = [string, string, string, string, string, string, number | null];
type RawListing = [string, string, number, string | null, number];

export const STORES = raw.stores as unknown as readonly Store[];
export const YOU = STORES[0]!;
export const TOWN = 'Port Alder';
export const CAPTURED = 'Mar 13, 2026';

export const PRODUCTS: readonly Product[] = (raw.catalog as unknown as RawProduct[]).map(
  ([id, brand, name, category, type, size, pack]) => ({ id, brand, name, category, type, size, pack }),
);

const storeOf = new Map(STORES.map((store) => [store.id, store]));
const productOf = new Map(PRODUCTS.map((product) => [product.id, product]));

export const LISTINGS: readonly Listing[] = (raw.listings as unknown as RawListing[]).map(([store, product, regular, deal, price]) => ({
  store: storeOf.get(store)!,
  product: productOf.get(product)!,
  regular,
  deal,
  price,
}));

export const isYou = (store: Store) => store === YOU;
export const NEARBY: readonly Store[] = STORES.filter((store) => !isYou(store) && store.menu === 'full');
export const menuOf = (store: Store) => LISTINGS.filter((listing) => listing.store === store);
export const UNKNOWN = 'Unknown';

export function readTime(store: Store): string | null {
  if (!store.read) return null;
  const [hour, minute] = store.read.split(':');
  return `Mar 13, ${Number(hour)}:${minute} AM`;
}
