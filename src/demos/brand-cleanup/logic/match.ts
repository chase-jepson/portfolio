import { ownerOf as ownerOfId, type Brand } from '../data/brands';

export const LEVELS = [
  { name: 'Exact match', meaning: 'The names must be identical.' },
  { name: 'Ignore capitals', meaning: 'LANTERNFIG is Lanternfig.' },
  { name: 'Ignore spaces and symbols', meaning: 'Moss-Otter is Moss Otter.' },
  { name: 'Allow one typo', meaning: 'One letter added, missing, swapped or changed.' },
] as const;

const bare = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const KEYS: readonly ((name: string) => string)[] = [(name) => name, (name) => name.toLowerCase(), bare, bare];
const TYPO_LEVEL = 3;

export function isOneTypoAway(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let start = 0;
  while (start < a.length && a[start] === b[start]) start += 1;
  const [restA, restB] = [a.slice(start), b.slice(start)];
  const isChanged = restA.slice(1) === restB.slice(1);
  const isAdded = restA === restB.slice(1) || restA.slice(1) === restB;
  const isSwapped = restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2);
  return isChanged || isAdded || isSwapped;
}

export type Pile = readonly Brand[];

const ownerOf = ({ id }: Brand) => ownerOfId(id);

const words = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

const claimOf = (brand: Brand) => (brand.isCurated ? 2 : Number(ownerOf(brand) === brand.id));

export const keeperOf = (pile: Pile): Brand => pile.toSorted((a, b) => claimOf(b) - claimOf(a) || b.products - a.products)[0]!;

function inOrder(piles: readonly Pile[]): Pile[] {
  return piles
    .map((pile) => {
      const keeper = keeperOf(pile);
      const others = pile.filter((brand) => brand !== keeper).toSorted((a, b) => words.compare(a.name, b.name));
      return [keeper, ...others];
    })
    .toSorted((a, b) => words.compare(a[0]!.name, b[0]!.name));
}

export function pilesAt(brands: readonly Brand[], level: number, pulled: ReadonlySet<string> = new Set()): Pile[] {
  const keyOf = KEYS[level]!;
  const isMatch = (a: Brand, b: Brand) =>
    level === TYPO_LEVEL ? isOneTypoAway(keyOf(a.name), keyOf(b.name)) : keyOf(a.name) === keyOf(b.name);
  const piles = brands
    .filter(({ id }) => !pulled.has(id))
    .reduce<Pile[]>((found, brand) => {
      const joined = found.filter((pile) => pile.some((other) => isMatch(brand, other)));
      const others = found.filter((pile) => !joined.includes(pile));
      return [...others, [...joined.flat(), brand]];
    }, []);
  const alone = brands.filter(({ id }) => pulled.has(id)).map((brand) => [brand]);
  return inOrder([...piles, ...alone]);
}


export function correctPiles(brands: readonly Brand[]): Pile[] {
  const owners = [...new Set(brands.map(ownerOf))];
  return inOrder(owners.map((owner) => brands.filter((brand) => ownerOf(brand) === owner)));
}

export const isMixed = (pile: Pile): boolean => new Set(pile.map(ownerOf)).size > 1;

export function leftovers(piles: readonly Pile[]): Brand[] {
  const homes = new Set(correctPiles(piles.flat()).map(([keeper]) => keeper!.id));
  return piles.filter((pile) => !pile.some(({ id }) => homes.has(id))).flat();
}

export interface Plan {
  moves: readonly (readonly [from: string, to: string])[];
  empty: readonly string[];
}

export function planFor(piles: readonly Pile[]): Plan {
  const extras = piles.flatMap(([keeper, ...others]) => others.map((brand) => ({ brand, to: keeper!.id })));
  return {
    moves: extras.filter(({ brand }) => brand.products > 0).map(({ brand, to }) => [brand.id, to] as const),
    empty: extras.filter(({ brand }) => brand.products === 0).map(({ brand }) => brand.id),
  };
}
