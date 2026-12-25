import type { Brand } from '../data/brands';
import { plural } from './store';
import { costOfPile, type Cost, type Store } from './owners';
import { correctPiles, isMixed, leftovers, LEVELS, pilesAt, type Pile } from './match';

export interface FinderState {
  level: number;
  pulled: ReadonlySet<string>;
  isPersonal: boolean;
}

export const FINDER_START: FinderState = { level: 0, pulled: new Set(), isPersonal: false };

export interface FinderView {
  piles: Pile[];
  mixed: Pile[];
  left: Brand[];
  text: string;
  next?: 'place' | 'run';
}

export const costOf = (piles: readonly Pile[], store: Store): Cost[] => piles.flatMap((pile) => costOfPile(pile, store));

const TOP_LEVEL = LEVELS.length - 1;

const withFirst = (piles: readonly Pile[], first: readonly Pile[]): Pile[] => [...first, ...piles.filter((pile) => !first.includes(pile))];

export function viewOf(brands: readonly Brand[], { level, pulled, isPersonal }: FinderState, isChecked: boolean): FinderView {
  const piles = isPersonal ? correctPiles(brands) : pilesAt(brands, level, pulled);
  const mixed = isChecked ? piles.filter(isMixed) : [];
  const count = plural(piles.length, 'brand');
  if (isPersonal) {
    const bySpelling = pilesAt(brands, level, pulled).length;
    const text = `${count}. The computer placed ${brands.length - bySpelling} names, a person ${bySpelling - piles.length}.`;
    return { piles, mixed, left: [], text, next: 'run' };
  }
  if (level === 0) return { piles, mixed, left: [], text: 'Move the slider to let the names differ more.' };
  if (!isChecked) return { piles, mixed, left: [], text: `Down to ${count}. That was quick.` };
  if (mixed.length > 0) {
    const which = mixed.length === 1 ? 'One pile mixes' : `${mixed.length} piles mix`;
    return { piles: withFirst(piles, mixed), mixed, left: [], text: `Wait. ${which} different companies. Pull out the odd name.` };
  }
  if (level < TOP_LEVEL) return { piles, mixed, left: [], text: `${count}, and no mix-ups. Go one step further.` };
  const left = leftovers(piles);
  if (left.length === 0) return { piles, mixed, left, text: `${count}, and nothing is left over.`, next: 'run' };
  const alone = piles.filter((pile) => left.includes(pile[0]!));
  return { piles: withFirst(piles, alone), mixed, left, text: `Spelling gets you to ${count}. A person places the last ${left.length}.`, next: 'place' };
}
