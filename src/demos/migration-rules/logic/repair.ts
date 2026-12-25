import { PRODUCTS, READY_RULES } from '../data/data';
import type { Condition, Placement, Product, RuleBody } from './types';

export const TRAP_ID = PRODUCTS[5]!.id;
const SKIPS_TRAP = READY_RULES.twigs.when.at(-1)!;

export const misplacedBy = ({ then }: { then: Placement }, products: readonly Product[]) =>
  products.filter(({ correct }) => correct && correct.category !== then.category);

export function excluding<Rule extends RuleBody>(rule: Rule, products: readonly Product[]): Rule {
  const words = products.map(({ id, name }) => (id === TRAP_ID ? SKIPS_TRAP.value : name));
  const keepsOut: Condition = { ...SKIPS_TRAP, value: words.join(', ') };
  const isOpenPreroll = rule.then.category === READY_RULES.twigs.then.category && !rule.then.subCategory;
  return { ...rule, when: [...rule.when, keepsOut], then: isOpenPreroll ? READY_RULES.twigs.then : rule.then };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
export const isSameRule = (a: RuleBody, b: RuleBody) =>
  same([a.then.category, a.then.subCategory], [b.then.category, b.then.subCategory]) &&
  same(a.when.map(({ field, op, value }) => [field, op, value]), b.when.map(({ field, op, value }) => [field, op, value]));
