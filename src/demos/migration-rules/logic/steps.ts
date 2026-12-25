import { READY_RULES } from '../data/data';
import { factsOf, moveThatHelps, movingUp, readyRules, ruleFix, ruleToSwitchOn } from './facts';
import type { GuideAction } from './guide';
import { excluding, misplacedBy } from './repair';
import { BLANK_DRAFT, draftPreview, type Action, type countsOf, type DemoState, type Draft } from './state';
import type { RuleBody } from './types';

export interface Step {
  readonly actions: readonly Action[];
  readonly write?: { readonly from: Draft; readonly target: RuleBody };
}

const NOTHING: Step = { actions: [] };
const OPEN: Action = { type: 'open-rules' };
const writing = (from: Draft, target: RuleBody): Step => ({ actions: [OPEN], write: { from, target } });

export function stepOf(id: GuideAction, state: DemoState, counts: ReturnType<typeof countsOf>): Step {
  const { draft } = state;
  switch (id) {
    case 'show-hidden':
      return { actions: [{ type: 'show-hidden', isOn: true }] };
    case 'write-rule':
      return writing(BLANK_DRAFT, READY_RULES.firstTry);
    case 'fill-in':
      return writing(draft ?? BLANK_DRAFT, READY_RULES.firstTry);
    case 'keep-out':
      return draft ? writing(draft, excluding(draft, misplacedBy(draft, draftPreview(state, draft).matched))) : NOTHING;
    case 'fix-rule': {
      const fix = ruleFix(state, counts.outcomes);
      return fix ? writing(fix.from, fix.target) : NOTHING;
    }
    case 'write-dipped':
      return writing(BLANK_DRAFT, READY_RULES.dipped);
    case 'move-up': {
      const move = moveThatHelps(state);
      return move ? { actions: [OPEN, ...movingUp(move)] } : NOTHING;
    }
    case 'add-ready':
      return { actions: [{ type: 'add-rules', rules: readyRules(state, counts.score.hidden).map(({ rule }) => rule) }] };
    case 'turn-on': {
      const off = ruleToSwitchOn(state, counts);
      return off ? { actions: [{ type: 'toggle-rule', id: off.id }] } : NOTHING;
    }
    case 'undo-edit': {
      const product = factsOf(state, counts).spoiledByHand;
      return product ? { actions: [{ type: 'undo-edit', id: product.id }] } : NOTHING;
    }
    case 'load-next':
      return { actions: [{ type: 'load-next' }] };
    case 'ban-bulk':
    case 'allow-bulk':
      return { actions: [{ type: 'ban-bulk', isOn: id === 'ban-bulk' }] };
    case 'hub':
    case 'back':
      return { actions: [{ type: 'view', view: id === 'hub' ? 'hub' : 'review' }] };
    case 'cut-source':
    case 'connect-source':
      return { actions: [{ type: 'source', isDown: id === 'cut-source' }] };
    case 'restart':
      return { actions: [{ type: 'restart' }] };
  }
}
