import { NO_EDITS } from './engine';
import { isHiddenMistake, isRight } from './score';
import { outcomesOf, reduce, type Action, type DemoState } from './state';
import type { Outcome } from './types';

const sizesOf = (outcomes: readonly Outcome[]) => [outcomes.filter(isHiddenMistake).length, outcomes.filter((outcome) => !isRight(outcome)).length];

export const tallyOf = (state: DemoState) => [...sizesOf(outcomesOf(state)), ...sizesOf(outcomesOf({ ...state, edits: NO_EDITS }))];

export interface Trial {
  readonly after: DemoState;
  readonly isWorse: boolean;
  readonly isBetter: boolean;
  readonly broken: number;
}

export function tryOut(state: DemoState, actions: readonly Action[]): Trial {
  const after = actions.reduce(reduce, state);
  const [before, then] = [tallyOf(state), tallyOf(after)];
  const isWorse = then.some((count, index) => count > before[index]!);
  const places = outcomesOf(after);
  const broken = outcomesOf(state).filter((outcome, index) => isRight(outcome) && !isRight(places[index]!)).length;
  return { after, isWorse, isBetter: !isWorse && then.some((count, index) => count < before[index]!), broken };
}
