import { ownerOf, START_BRANDS, type Brand } from '../data/brands';
import type { Job } from '../data/jobs';

export const extrasLeft = (brands: readonly Brand[]): number => brands.length - new Set(brands.map(({ id }) => ownerOf(id))).size;

export const companyOf = ({ id, name }: Brand): string => START_BRANDS.find((brand) => brand.id === ownerOf(id))?.name ?? name;

export interface Store {
  brands: readonly Brand[];
  jobs: readonly Job[];
}

export function holderOf(id: string | undefined, { brands, jobs }: Store): Brand | undefined {
  const found = brands.find((brand) => brand.id === id);
  if (found) return found;
  const move = jobs.find(({ fromId, status }) => fromId !== undefined && fromId === id && status === 'Completed');
  return move && holderOf(move.toId, { brands, jobs });
}

export const misplacedIn = (store: Store): number =>
  START_BRANDS.reduce((sum, { id, products }) => {
    const holder = holderOf(id, store);
    return holder && ownerOf(holder.id) !== ownerOf(id) ? sum + products : sum;
  }, 0);

export interface Cost {
  owner: string;
  gone: string;
  products: number;
  kept: Brand;
}

export function costOfPile(pile: readonly Brand[], store: Store): Cost[] {
  const [kept] = pile;
  const home = ownerOf(kept!.id);
  const inPile = new Set(pile.map(({ id }) => id));
  const foreign = START_BRANDS.filter(({ id }) => ownerOf(id) !== home && inPile.has(holderOf(id, store)?.id ?? ''));
  return [...new Set(foreign.map(({ id }) => ownerOf(id)))].flatMap((owner) => {
    const own = foreign.filter(({ id }) => ownerOf(id) === owner);
    const products = own.reduce((sum, brand) => sum + brand.products, 0);
    return products > 0 ? [{ owner, gone: companyOf(own[0]!), products, kept: kept! }] : [];
  });
}
