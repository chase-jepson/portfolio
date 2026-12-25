import { NO_BULK, PRODUCTS, READY_RULES } from '../data/data';
import { NO_EDITS, samePlace } from './engine';
import { excluding, isSameRule } from './repair';
import { isHiddenMistake, isRight, rightPlace } from './score';
import { outcomesOf, ruleLines, type Action, type countsOf, type DemoState, type Draft, type RuleLine } from './state';
import { tryOut } from './trial';
import type { Edit, OrgRule, Outcome, Product, RuleBody } from './types';

const hasPlaceEdit = (edit?: Edit) => edit?.category !== undefined || edit?.subCategory !== undefined;
const isTouched = (edit?: Edit) => Object.values(edit ?? {}).some((value) => value !== undefined);

export function factsOf(state: DemoState, { outcomes, score }: ReturnType<typeof countsOf>) {
  const byRules = new Map(outcomesOf({ ...state, edits: NO_EDITS }).map((outcome) => [outcome.product.id, outcome]));
  const isSorted = (id: string) => isRight(byRules.get(id)!);
  const spoiled = outcomes.filter((outcome) => isHiddenMistake(outcome) && isSorted(outcome.product.id));
  const isBackInBulk = (outcome: Outcome) => samePlace(outcome, NO_BULK.when) && byRules.get(outcome.product.id)!.history.some(({ by }) => by === 'state');
  const hasBanLine = state.bansBulk && state.exportNumber === 1 && state.rules.length > 0;
  return {
    isHidden: (id: string) => score.hidden.includes(id),
    isSorted,
    isTouched: (id: string) => isTouched(state.edits[id]),
    fixedByHand: outcomes.filter((outcome) => hasPlaceEdit(state.edits[outcome.product.id]) && isRight(outcome) && !isSorted(outcome.product.id)),
    spoiledByHand: (hasBanLine ? spoiled.find((outcome) => !isBackInBulk(outcome)) : spoiled[0])?.product,
    unwarned: [...byRules.values()].filter(isHiddenMistake).length,
    ruleOf: (id: string) => byRules.get(id)!.history.find(({ by }) => by === 'org')?.rule,
  };
}

export function ruleBehind(state: DemoState, outcomes: readonly Outcome[], id: string) {
  const outcome = outcomes.find(({ product }) => product.id === id);
  if (!outcome || !isHiddenMistake(outcome)) return undefined;
  if (hasPlaceEdit(state.edits[id])) return undefined;
  const step = outcome.history.at(-1);
  if (step?.by !== 'org' || !step.rule) return undefined;
  const right = rightPlace(outcome);
  return right && !samePlace(step, right) ? state.rules[step.rule - 1] : undefined;
}

export interface BrokenRule {
  readonly rule: OrgRule;
  readonly products: readonly Product[];
}

export function brokenRule(state: DemoState, outcomes: readonly Outcome[]): BrokenRule | undefined {
  const broken = outcomes.flatMap((outcome) => {
    const rule = ruleBehind(state, outcomes, outcome.product.id);
    const before = outcome.history.findLast(({ by }) => by !== 'org');
    return rule && before && samePlace(before, rightPlace(outcome)!) ? [{ rule, product: outcome.product }] : [];
  });
  const rule = broken[0]?.rule;
  return rule && { rule, products: broken.filter((item) => item.rule === rule).map(({ product }) => product) };
}

export interface Move {
  readonly line: RuleLine;
  readonly steps: number;
}

export const movingUp = ({ line, steps }: Move): Action[] => Array.from({ length: steps }, () => ({ type: 'move-rule', id: line.rule.id, by: -1 }));

export function moveThatHelps(state: DemoState, id?: string): Move | undefined {
  return ruleLines(state).flatMap((line): Move[] => {
    if (!line.blockedBy || (id && line.rule.id !== id)) return [];
    const move = { line, steps: line.number - line.blockedBy };
    return tryOut(state, movingUp(move)).isBetter ? [move] : [];
  })[0];
}

export interface RuleFix extends BrokenRule {
  readonly from: Draft;
  readonly target: RuleBody;
}

export function ruleFix(state: DemoState, outcomes: readonly Outcome[]): RuleFix | undefined {
  const broken = brokenRule(state, outcomes);
  if (!broken) return undefined;
  const { id, when, then } = broken.rule;
  const target = excluding({ when, then }, broken.products);
  return tryOut(state, [{ type: 'draft', draft: { id, ...target } }, { type: 'save-rule' }]).isBetter ? { ...broken, from: { id, when, then }, target } : undefined;
}

export function ruleToSwitchOn(state: DemoState, { outcomes }: ReturnType<typeof countsOf>) {
  for (const [index, rule] of state.rules.entries()) {
    if (rule.isOn) continue;
    const { after, isBetter } = tryOut(state, [{ type: 'toggle-rule', id: rule.id }]);
    if (!isBetter) continue;
    const [shown, ruled] = [outcomesOf(after), outcomesOf({ ...after, edits: NO_EDITS })];
    const row = outcomes.find((outcome, at) => isHiddenMistake(outcome) && isRight(shown[at]!) && isRight(ruled[at]!));
    if (row) return { id: rule.id, number: index + 1, product: row.product };
  }
  return undefined;
}

export const hasRule = ({ rules }: DemoState, body: Parameters<typeof isSameRule>[0]) => rules.some((rule) => isSameRule(rule, body));

export const readyRules = (state: DemoState, hidden: readonly string[]) =>
  [{ product: PRODUCTS[6]!, rule: READY_RULES.loose }, { product: PRODUCTS[8]!, rule: READY_RULES.liveResin }]
    .filter(({ product, rule }) => hidden.includes(product.id) && !hasRule(state, rule) && tryOut(state, [{ type: 'add-rules', rules: [rule] }]).isBetter);
