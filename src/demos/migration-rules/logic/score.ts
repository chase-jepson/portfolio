import type { Outcome } from './types';

export type Group = 'error' | 'warning' | 'skipped' | 'clean';

export function groupOf({ product, flags }: Outcome): Group {
  if (!product.start) return 'skipped';
  if (flags.some(({ kind }) => kind === 'error')) return 'error';
  return flags.some(({ kind }) => kind === 'warning') ? 'warning' : 'clean';
}

export const rightPlace = ({ product, bansBulk }: Pick<Outcome, 'product' | 'bansBulk'>) => (bansBulk ? (product.correctIfNoBulk ?? product.correct) : product.correct);

export function isRight(outcome: Outcome): boolean {
  const right = rightPlace(outcome);
  if (!right) return true;
  const { category, subCategory, amount, unit, price } = outcome;
  const priceIsRight = outcome.product.correct?.price === undefined || outcome.product.correct.price === price;
  return right.category === category && right.subCategory === subCategory && right.amount === amount && right.unit === unit && priceIsRight;
}

export const isHiddenMistake = (outcome: Outcome) => groupOf(outcome) === 'clean' && !isRight(outcome);

export interface Score {
  readonly error: readonly string[];
  readonly warning: readonly string[];
  readonly skipped: readonly string[];
  readonly hidden: readonly string[];
  readonly right: number;
}

export function scoreOf(outcomes: readonly Outcome[]): Score {
  const idsOf = (list: readonly Outcome[]) => list.map(({ product }) => product.id);
  const inGroup = (group: Group) => outcomes.filter((outcome) => groupOf(outcome) === group);
  const hidden = outcomes.filter(isHiddenMistake);
  return {
    error: idsOf(inGroup('error')),
    warning: idsOf(inGroup('warning')),
    skipped: idsOf(inGroup('skipped')),
    hidden: idsOf(hidden),
    right: inGroup('clean').length - hidden.length,
  };
}
