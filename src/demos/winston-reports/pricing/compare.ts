import { LISTINGS, PRODUCTS, STORES, YOU, isYou, menuOf, type Listing, type Product, type Store } from '../market/menus';
import { median, sum } from '../market/math';

export const TAXED = STORES.find(({ id }) => id === 'inkwell')!;
export const ENOUGH = 8;
export const ENOUGH_FOR_SIZE = 7;
const ENOUGH_FOR_INDEX = 10;

export const round1 = (value: number) => Math.round(value * 10) / 10;
const roundDown1 = (value: number) => Math.round(value * 10 - 1e-9) / 10;
export const listingsFor = (isTaxedIn: boolean) => LISTINGS.filter(({ store }) => isTaxedIn || store !== TAXED);

export interface Match {
  product: Product;
  yours: Listing;
  others: readonly Listing[];
  market: number;
  gap: number;
  exact: number;
}

export function matches(isTaxedIn: boolean): Match[] {
  const listings = listingsFor(isTaxedIn);
  return PRODUCTS.flatMap((product) => {
    const all = listings.filter((listing) => listing.product === product);
    const yours = all.find(({ store }) => isYou(store));
    const others = all.filter(({ store }) => !isYou(store));
    if (!yours || others.length === 0) return [];
    const market = median(others.map(({ price }) => price));
    const exact = (yours.price / market - 1) * 100;
    return [{ product, yours, others, market, gap: round1(exact), exact }];
  });
}

const basket = (pairs: readonly (readonly [price: number, market: number])[]) => round1((100 * sum(pairs.map(([price]) => price))) / sum(pairs.map(([, market]) => market)));

export function indexOf(store: Store, isTaxedIn: boolean): number | null {
  const listings = listingsFor(isTaxedIn);
  const pairs = listings.filter((listing) => listing.store === store).flatMap(({ product, price }) => {
    const others = listings.filter((one) => one.product === product && one.store !== store);
    return others.length ? [[price, median(others.map((one) => one.price))] as const] : [];
  });
  return pairs.length < ENOUGH_FOR_INDEX ? null : basket(pairs);
}

export interface Tally {
  below: number;
  same: number;
  above: number;
}
const tally = (gaps: readonly number[]): Tally => ({ below: gaps.filter((gap) => gap < 0).length, same: gaps.filter((gap) => gap === 0).length, above: gaps.filter((gap) => gap > 0).length });

export interface StoreRow {
  store: Store;
  items: number;
  shared: number;
  index: number | null;
  middle: number;
  versusYou: Tally;
}

export function storeRows(isTaxedIn: boolean): StoreRow[] {
  const yours = new Map(menuOf(YOU).map(({ product, price }) => [product, price]));
  return STORES.map((store) => {
    const menu = menuOf(store);
    const shared = menu.filter(({ product }) => yours.has(product));
    const isLeftOut = store === TAXED && !isTaxedIn;
    return {
      store, items: menu.length, shared: shared.length, index: isLeftOut ? null : indexOf(store, isTaxedIn),
      middle: menu.length ? median(menu.map(({ price }) => price)) : 0,
      versusYou: tally(shared.map(({ product, price }) => price - yours.get(product)!)),
    };
  });
}

export function priceRank(rows: readonly StoreRow[]): { rank: number; of: number } {
  const placed = rows.filter(({ index }) => index !== null);
  const mine = placed.find(({ store }) => isYou(store))!.index!;
  return { rank: placed.filter(({ index }) => index! < mine).length + 1, of: placed.length };
}

export interface LineRow extends Tally {
  key: string;
  category: string;
  matched: number;
  yours: number;
  market: number;
  gap: number;
  typical: number;
  typicalOf: number;
  products: readonly Match[];
}
export const sizeOf = ({ size, pack }: Product) => (pack && pack > 1 ? `${pack} x ${size}` : size);
export const lineOf = (product: Product) => `${product.category} · ${sizeOf(product)}`;

function lineRow(key: string, category: string, products: readonly Match[]): LineRow {
  const differ = products.filter(({ yours, market }) => yours.price !== market);
  return {
    key, category, products, matched: products.length,
    yours: median(products.map(({ yours }) => yours.price)), market: median(products.map(({ market }) => market)),
    gap: round1(basket(products.map(({ yours, market }) => [yours.price, market])) - 100),
    typical: roundDown1(median(differ.map(({ exact }) => exact))), typicalOf: differ.length,
    ...tally(products.map(({ yours, market }) => yours.price - market)),
  };
}

function group(products: readonly Match[], keyOf: (product: Product) => string): LineRow[] {
  const keys = [...new Set(products.map(({ product }) => keyOf(product)))].toSorted((a, b) => a.localeCompare(b, 'en'));
  return keys.map((key) => {
    const own = products.filter(({ product }) => keyOf(product) === key);
    return lineRow(key, own[0]!.product.category, own);
  });
}
export const categoryLines = (isTaxedIn: boolean) => group(matches(isTaxedIn), ({ category }) => category);
export const sizeLines = (isTaxedIn: boolean) => group(matches(isTaxedIn), lineOf);
export const isSplit = ({ gap, typical }: LineRow) => gap * typical < 0;

const itemsYouSell = (category: string) => menuOf(YOU).filter(({ product }) => product.category === category).length;
export const mostMatched = (rows: readonly LineRow[]) =>
  rows.toSorted((a, b) => b.matched - a.matched || itemsYouSell(b.category) - itemsYouSell(a.category) || a.key.localeCompare(b.key, 'en'));

export interface SizeRow {
  category: string;
  size: string;
  items: number;
  yours: number;
  market: number;
  range: readonly [number, number];
  stores: number;
  gap: number;
}
export function fullSizes(isTaxedIn: boolean, of: Store = YOU): SizeRow[] {
  const listings = listingsFor(isTaxedIn);
  const keys = [...new Set(menuOf(of).map(({ product }) => lineOf(product)))].toSorted((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  return keys.flatMap((key) => {
    const sized = listings.filter(({ product }) => lineOf(product) === key);
    const own = sized.filter(({ store }) => store === of).map(({ price }) => price);
    const middles = STORES.filter((store) => store !== of).flatMap((store) => {
      const prices = sized.filter((listing) => listing.store === store).map(({ price }) => price);
      return prices.length ? [median(prices)] : [];
    });
    if (middles.length === 0) return [];
    const [yours, market] = [median(own), median(middles)];
    const { category } = sized[0]!.product;
    return [{ category, size: key.slice(category.length + 3), items: own.length, yours, market, range: [Math.min(...middles), Math.max(...middles)] as const, stores: middles.length, gap: round1((yours / market - 1) * 100) }];
  });
}

export interface FullRow extends Tally {
  category: string;
  items: number;
  sizes: readonly SizeRow[];
  stores: number;
  gap: number;
}
export const weighted = (sizes: readonly SizeRow[]) => round1(sum(sizes.map(({ gap, items }) => gap * items)) / sum(sizes.map(({ items }) => items)));
export function fullCategories(sizes: readonly SizeRow[]): FullRow[] {
  return [...new Set(sizes.map(({ category }) => category))].map((category) => {
    const own = sizes.filter((size) => size.category === category);
    return { category, items: sum(own.map(({ items }) => items)), sizes: own, stores: Math.max(...own.map(({ stores }) => stores)), gap: weighted(own), ...tally(own.map(({ gap }) => gap)) };
  });
}
export function fullRank(isTaxedIn: boolean): { rank: number; of: number } {
  const stores = STORES.filter((store) => store.menu !== 'none' && (isTaxedIn || store !== TAXED));
  const indexes = stores.map((store) => ({ store, gap: weighted(fullSizes(isTaxedIn, store)) }));
  const mine = indexes.find(({ store }) => isYou(store))!.gap;
  return { rank: indexes.filter(({ gap }) => gap < mine).length + 1, of: stores.length };
}

export function cutOf({ deal }: Listing): number {
  if (!deal || deal.startsWith('UP TO')) return 0;
  return Number(/(\d+)% OFF/.exec(deal)?.[1] ?? 0);
}
export const markdowns = () =>
  STORES.filter(({ menu }) => menu === 'full').map((store) => {
    const menu = menuOf(store);
    const cuts = menu.map(cutOf).filter((cut) => cut > 0);
    return { store, items: menu.length, down: cuts.length, share: cuts.length / menu.length, depth: cuts.length ? sum(cuts) / cuts.length : 0 };
  });
