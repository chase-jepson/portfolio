export interface ToyProduct { id: string }
export interface StockRow { id: string; units: number }
export interface PriceRow { id: string; regular: number; now: number }
export interface ToyMenu { products: ToyProduct[]; stock: StockRow[]; prices: PriceRow[] }

function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

export function makeMenu(size: number, seed = 7): ToyMenu {
  const next = random(seed);
  const products = Array.from({ length: size }, (_, i) => ({ id: `p${String(i).padStart(5, '0')}` }));
  const stock = products.map(({ id }) => ({ id, units: next() < 0.2 ? 0 : 1 + Math.floor(next() * 20) }));
  const prices = products.map(({ id }) => {
    const regular = 10 + Math.floor(next() * 50);
    return { id, regular, now: next() < 0.5 ? Math.round(regular * (0.6 + next() * 0.35)) : regular };
  });
  return { products, stock, prices };
}

const discount = (row: PriceRow) => (row.regular - row.now) / row.regular;
const byDiscount = (a: { id: string; off: number }, b: { id: string; off: number }) =>
  b.off - a.off || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export function slowLane({ products, stock, prices }: ToyMenu): string[] {
  const kept = products.filter(({ id }) => {
    const inStock = stock.filter((row) => row.id === id)[0];
    const price = prices.filter((row) => row.id === id)[0];
    return inStock !== undefined && inStock.units > 0 && price !== undefined && price.now < price.regular;
  });
  return kept
    .map(({ id }) => ({ id, off: discount(prices.filter((row) => row.id === id)[0]!) }))
    .sort(byDiscount)
    .map(({ id }) => id);
}

export function fastLane({ products, stock, prices }: ToyMenu): string[] {
  const stockById = new Map(stock.map((row) => [row.id, row]));
  const priceById = new Map(prices.map((row) => [row.id, row]));
  return products
    .filter(({ id }) => (stockById.get(id)?.units ?? 0) > 0 && priceById.has(id) && priceById.get(id)!.now < priceById.get(id)!.regular)
    .map(({ id }) => ({ id, off: discount(priceById.get(id)!) }))
    .sort(byDiscount)
    .map(({ id }) => id);
}

export const isSameAnswer = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((id, i) => id === b[i]);

export interface RaceResult { size: number; slowMs: number; fastMs: number; results: number; isSame: boolean }

export function race(size: number, clock: () => number = () => performance.now()): RaceResult {
  const menu = makeMenu(size);
  const fastStart = clock();
  const fast = fastLane(menu);
  const fastMs = clock() - fastStart;
  const slowStart = clock();
  const slow = slowLane(menu);
  const slowMs = clock() - slowStart;
  return { size, slowMs, fastMs, results: fast.length, isSame: isSameAnswer(slow, fast) };
}

export const RACE_SIZES = { min: 1000, max: 10_000, step: 1000, start: 5000 } as const;
