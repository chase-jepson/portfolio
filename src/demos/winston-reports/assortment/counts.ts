import { LISTINGS, NEARBY, UNKNOWN, YOU, isYou, type Listing, type Store } from '../market/menus';
import { byName, median, quantile, unique } from '../market/math';

export const COMPARED: readonly Listing[] = LISTINGS.filter(({ store }) => isYou(store) || store.menu === 'full');
export const CATEGORIES = unique(COMPARED.map(({ product }) => product.category)).toSorted(byName);

export interface Count {
  name: string;
  listings: readonly Listing[];
  yours: number;
  typical: number;
  carriers: number;
  stores: readonly Store[];
}

export const at = (listings: readonly Listing[], store: Store) => listings.filter((listing) => listing.store === store);

export function count(name: string, listings: readonly Listing[], stores: readonly Store[] = NEARBY): Count {
  const counts = stores.map((store) => at(listings, store).length);
  return { name, listings, yours: at(listings, YOU).length, typical: median(counts), carriers: counts.filter((items) => items > 0).length, stores };
}

export const inCategory = (category: string) => COMPARED.filter(({ product }) => product.category === category);
export const categoryCounts = (): Count[] => CATEGORIES.map((category) => count(category, inCategory(category)));

const unknownsAt = (category: string, store: Store) => at(inCategory(category), store).filter(({ product }) => product.type === UNKNOWN).length;
export const yourUnknowns = (category: string) => unknownsAt(category, YOU);

export function typeSupport(category: string) {
  const leftOut = NEARBY.map((store) => ({ store, unknown: unknownsAt(category, store) })).filter(({ unknown }) => unknown > 0);
  return { stores: NEARBY.filter((store) => !leftOut.some((one) => one.store === store)), leftOut };
}

export function typesOf(category: string): string[] {
  const types = unique(inCategory(category).map(({ product }) => product.type)).toSorted(byName);
  return [...types.filter((type) => type !== UNKNOWN), ...types.filter((type) => type === UNKNOWN)];
}

export const typeCounts = (category: string): Count[] =>
  typesOf(category).map((type) => {
    const listings = inCategory(category).filter(({ product }) => product.type === type);
    return count(type, listings, type === UNKNOWN ? NEARBY : typeSupport(category).stores);
  });

export interface Slice {
  category: string;
  type: string;
  size: string;
  pack: string;
}
export const NOT_STATED = 'unknown';
export const needsType = ({ category, type }: Slice) => category === 'Pre-rolls' && !type;

const amount = (size: string) => Number.parseFloat(size);
const ofType = ({ category, type }: Slice) => inCategory(category).filter(({ product }) => !type || product.type === type);

export function sizesOf(slice: Slice): { size: string; stores: number; yours: number }[] {
  const listings = ofType(slice);
  return unique(listings.map(({ product }) => product.size))
    .toSorted((a, b) => amount(a) - amount(b))
    .map((size) => {
      const sized = listings.filter(({ product }) => product.size === size);
      return { size, stores: count(size, sized).carriers, yours: at(sized, YOU).length };
    });
}

export const startSize = (slice: Slice) => sizesOf(slice).toSorted((a, b) => b.yours - a.yours)[0]!.size;
export const sliceOf = (category: string, type = ''): Slice => {
  const slice = { category, type, size: '', pack: '' };
  return needsType(slice) ? slice : { ...slice, size: startSize(slice) };
};

export const packsOf = (slice: Slice): (number | null)[] =>
  unique(ofType(slice).filter(({ product }) => product.size === slice.size).map(({ product }) => product.pack)).toSorted((a, b) => (a ?? 0) - (b ?? 0));

export function sliceListings(slice: Slice): Listing[] {
  return ofType(slice).filter(({ product }) => product.size === slice.size && (!slice.pack || String(product.pack ?? NOT_STATED) === slice.pack));
}

const STEP = 10;
export const rangeLabel = (from: number) => `$${from} to under $${from + STEP}`;

export function rangeCounts(slice: Slice): Count[] {
  if (needsType(slice)) return [];
  const listings = sliceListings(slice);
  const stores = slice.type ? typeSupport(slice.category).stores : NEARBY;
  const starts = unique(listings.map(({ price }) => Math.floor(price / STEP) * STEP)).toSorted((a, b) => a - b);
  return starts.map((from) => count(rangeLabel(from), listings.filter(({ price }) => price >= from && price < from + STEP), stores));
}

export function insight(category: string) {
  const row = count(category, inCategory(category));
  const counts = NEARBY.map((store) => at(row.listings, store).length);
  const shares = NEARBY.map((store) => at(row.listings, store).length / at(COMPARED, store).length);
  return {
    ...row,
    share: row.yours / at(COMPARED, YOU).length,
    typicalShare: median(shares),
    middle: [quantile(counts, 0.25), quantile(counts, 0.75)] as const,
  };
}
