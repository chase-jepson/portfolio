import { NO_BULK } from '../data/data';
import { matches } from './match';
import type { Edit, Edits, Flag, GlobalRule, HistoryStep, OrgRule, Outcome, Placement, Product } from './types';

export const NO_EDITS: Edits = {};

export interface RunOptions {
  readonly globalRules: readonly GlobalRule[];
  readonly orgRules: readonly OrgRule[];
  readonly bansBulk: boolean;
  readonly edits: Edits;
}

export const samePlace = (a: Placement, b: Placement) => a.category === b.category && a.subCategory === b.subCategory;

export function decide(product: Product, globalRules: readonly GlobalRule[], orgRules: readonly OrgRule[]): HistoryStep[] {
  const { category, subCategory } = product.start!;
  const globalAt = globalRules.findIndex((rule) => matches(product, rule.when));
  const orgAt = orgRules.findIndex((rule) => rule.isOn && matches(product, rule.when));
  return [
    { by: 'file', category, subCategory },
    ...(globalAt < 0 ? [] : [{ by: 'global', rule: globalAt + 1, when: globalRules[globalAt]!.when, ...globalRules[globalAt]!.then } as const]),
    ...(orgAt < 0 ? [] : [{ by: 'org', rule: orgAt + 1, when: orgRules[orgAt]!.when, ...orgRules[orgAt]!.then } as const]),
  ];
}

const isPositive = (value: number | null | undefined) => typeof value === 'number' && value > 0;

function isSettled({ kind, field }: Flag, edit: Edit): boolean {
  const typed = field === 'amount' ? edit.amount : field === 'price' ? edit.price : undefined;
  if (kind === 'error') return isPositive(typed);
  return kind === 'warning' && (edit.isConfirmed === true || isPositive(typed));
}

const unitOf = (category: string, unit: string) => (category === 'Merch' ? 'each' : unit);

export function evaluate(product: Product, { globalRules, orgRules, bansBulk, edits }: RunOptions): Outcome {
  if (!product.start) {
    return { product, category: '', subCategory: '', amount: null, unit: '', price: product.price, flags: product.flags, history: [], bansBulk };
  }
  const edit = edits[product.id] ?? {};
  const decided = decide(product, globalRules, orgRules);
  const isBanned = bansBulk && samePlace(decided.at(-1)!, NO_BULK.when);
  const byRules: HistoryStep[] = isBanned ? [...decided, { by: 'state', ...NO_BULK.then }] : decided;
  const { category: ruled, subCategory: ruledSub } = byRules.at(-1)!;
  const placed = { category: edit.category ?? ruled, subCategory: edit.subCategory ?? ruledSub };
  const isMoved = !samePlace(placed, { category: ruled, subCategory: ruledSub });
  const isOverruled = isBanned && !isMoved && decided.at(-1)!.by === 'org';

  return {
    product,
    ...placed,
    amount: edit.amount === undefined ? product.start.amount : edit.amount,
    unit: unitOf(placed.category, product.start.unit),
    price: edit.price === undefined ? product.price : edit.price,
    flags: [
      ...product.flags.filter((flag) => !isSettled(flag, edit)),
      ...(isOverruled ? [{ kind: 'note', field: 'category', message: NO_BULK.note } as const] : []),
    ],
    history: isMoved ? [...byRules, { by: 'person', ...placed }] : byRules,
    bansBulk,
  };
}
