import { decide, samePlace } from './engine';
import { matches } from './match';
import type { GlobalRule, OrgRule, Product } from './types';

export const MAX_SAMPLES = 3;
export const samplesOf = (matched: readonly Product[]) => matched.slice(0, MAX_SAMPLES);

export interface Preview {
  readonly matched: readonly Product[];
  readonly changed: readonly Product[];
}

export function previewRule(rule: OrgRule, others: readonly OrgRule[], index: number, products: readonly Product[], globalRules: readonly GlobalRule[]): Preview {
  const withRule = others.toSpliced(index, 0, { ...rule, isOn: true });
  const matched = products.filter((product) =>
    withRule.findIndex((candidate) => candidate.isOn && matches(product, candidate.when)) === index);
  const changed = rule.then.category === '' ? [] : matched.filter((product) => product.start && !samePlace(rule.then, decide(product, globalRules, others).at(-1)!));
  return { matched, changed };
}
