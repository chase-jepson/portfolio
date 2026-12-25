import { ARRIVALS, GLOBAL_RULES, PRODUCTS } from '../data/data';
import { evaluate, NO_EDITS, samePlace } from './engine';
import { isComplete } from './match';
import { blockedBy } from './never-fires';
import { previewRule } from './preview';
import { isSameRule } from './repair';
import { groupOf, scoreOf, type Group } from './score';
import type { Condition, Edit, Edits, OrgRule, Product, RuleBody } from './types';

export interface Draft extends RuleBody {
  readonly id?: string;
}

export type Tile = Exclude<Group, 'clean'> | 'valid';

export interface DemoState {
  readonly view: 'review' | 'hub';
  readonly exportNumber: 1 | 2;
  readonly isLoading: boolean;
  readonly rules: readonly OrgRule[];
  readonly nextId: number;
  readonly edits: Edits;
  readonly bansBulk: boolean;
  readonly showHidden: boolean;
  readonly isPanelOpen: boolean;
  readonly draft?: Draft;
  readonly tile?: Tile;
  readonly search: string;
  readonly openRow?: string;
  readonly lit: readonly string[];
  readonly hubTab: 'overview' | 'activity';
  readonly isSourceDown: boolean;
  readonly isWarned: boolean;
  readonly reply?: 'dashboard';
}

export const BLANK_CONDITION: Condition = { field: 'name', op: 'contains', value: '' };
export const BLANK_DRAFT: Draft = { when: [BLANK_CONDITION], then: { category: '', subCategory: '' } };

export const START: DemoState = {
  view: 'review', exportNumber: 1, isLoading: false, rules: [], nextId: 1, edits: NO_EDITS, bansBulk: false, showHidden: false,
  isPanelOpen: false, search: '', lit: [], hubTab: 'overview', isSourceDown: false, isWarned: false,
};

export type Action =
  | { type: 'show-hidden'; isOn: boolean }
  | { type: 'open-rules' | 'close-rules' | 'save-rule' | 'load-next' | 'loaded' | 'restart' | 'warn' | 'stop-warning' | 'dashboard' }
  | { type: 'draft'; draft?: Draft }
  | { type: 'toggle-rule' | 'remove-rule'; id: string }
  | { type: 'move-rule'; id: string; by: -1 | 1 }
  | { type: 'add-rules'; rules: readonly RuleBody[] }
  | { type: 'edit-row'; id: string; edit: Edit }
  | { type: 'undo-edit'; id: string }
  | { type: 'ban-bulk'; isOn: boolean }
  | { type: 'tile'; tile?: Tile }
  | { type: 'search'; search: string }
  | { type: 'open-row'; id?: string }
  | { type: 'view'; view: DemoState['view'] }
  | { type: 'hub-tab'; tab: DemoState['hubTab'] }
  | { type: 'source'; isDown: boolean };

const FILE_ROWS = [...PRODUCTS.slice(0, 2), PRODUCTS[5]!, ...PRODUCTS.slice(2, 5), ...PRODUCTS.slice(6)];
export const productsOf = ({ exportNumber }: Pick<DemoState, 'exportNumber'>): readonly Product[] => (exportNumber === 2 ? [...ARRIVALS, ...FILE_ROWS] : FILE_ROWS);

export function outcomesOf(state: DemoState) {
  const { rules, bansBulk, edits } = state;
  return productsOf(state).map((product) => evaluate(product, { globalRules: GLOBAL_RULES, orgRules: rules, bansBulk, edits }));
}

export const canSave = ({ when, then }: Draft) => when.length > 0 && when.every(isComplete) && then.category !== '' && then.subCategory !== '';

function withLit(before: DemoState, change: Partial<DemoState>): DemoState {
  const after = { ...before, ...change };
  const places = outcomesOf(before);
  return { ...after, lit: outcomesOf(after).filter((outcome, index) => !samePlace(outcome, places[index]!)).map(({ product }) => product.id) };
}

function saveRule(state: DemoState): DemoState {
  const { draft, rules, nextId } = state;
  if (!draft || !canSave(draft)) return state;
  const body = { when: draft.when, then: draft.then };
  if (draft.id) return withLit(state, { draft: undefined, rules: rules.map((rule) => (rule.id === draft.id ? { ...rule, ...body } : rule)) });
  return withLit(state, { draft: undefined, nextId: nextId + 1, rules: [...rules, { id: `org-${nextId}`, isOn: true, ...body }] });
}

function moveRule(state: DemoState, id: string, by: -1 | 1): DemoState {
  const from = state.rules.findIndex((rule) => rule.id === id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= state.rules.length) return state;
  return withLit(state, { rules: state.rules.toSpliced(from, 1).toSpliced(to, 0, state.rules[from]!) });
}

export function reduce(state: DemoState, action: Action): DemoState {
  switch (action.type) {
    case 'show-hidden':
      return { ...state, showHidden: action.isOn };
    case 'open-rules':
      return { ...state, isPanelOpen: true, openRow: undefined };
    case 'close-rules':
      return { ...state, isPanelOpen: false, draft: undefined };
    case 'draft':
      return { ...state, draft: action.draft };
    case 'save-rule':
      return saveRule(state);
    case 'toggle-rule':
      return withLit(state, { rules: state.rules.map((rule) => (rule.id === action.id ? { ...rule, isOn: !rule.isOn } : rule)) });
    case 'remove-rule':
      return withLit(state, { rules: state.rules.filter(({ id }) => id !== action.id), draft: state.draft?.id === action.id ? undefined : state.draft });
    case 'move-rule':
      return moveRule(state, action.id, action.by);
    case 'add-rules': {
      const added = action.rules.filter((body) => !state.rules.some((rule) => isSameRule(rule, body))).map(({ when, then }, index) => ({ id: `org-${state.nextId + index}`, isOn: true, when, then }));
      return withLit(state, { rules: [...state.rules, ...added], nextId: state.nextId + added.length, draft: undefined });
    }
    case 'edit-row':
      return { ...state, lit: [], edits: { ...state.edits, [action.id]: { ...state.edits[action.id], ...action.edit } } };
    case 'undo-edit':
      return { ...state, lit: [action.id], edits: Object.fromEntries(Object.entries(state.edits).filter(([id]) => id !== action.id)) };
    case 'ban-bulk':
      return withLit(state, { bansBulk: action.isOn });
    case 'tile':
      return { ...state, tile: action.tile, lit: [], openRow: undefined };
    case 'search':
      return { ...state, search: action.search };
    case 'open-row':
      return { ...state, openRow: action.id };
    case 'view':
      return { ...state, view: action.view, isPanelOpen: false, draft: undefined, hubTab: 'overview', isWarned: false, reply: undefined };
    case 'load-next':
      return { ...state, isLoading: true, exportNumber: 2, edits: NO_EDITS, isPanelOpen: false, draft: undefined, tile: undefined, search: '', openRow: undefined, lit: [] };
    case 'loaded':
      return { ...state, isLoading: false, lit: ARRIVALS.map(({ id }) => id) };
    case 'hub-tab':
      return { ...state, hubTab: action.tab, reply: undefined };
    case 'source':
      return { ...state, isSourceDown: action.isDown, hubTab: 'overview', reply: undefined };
    case 'warn':
      return { ...state, isWarned: true, reply: undefined };
    case 'stop-warning':
      return { ...state, isWarned: false };
    case 'dashboard':
      return { ...state, reply: 'dashboard' };
    case 'restart':
      return START;
  }
}

export interface RuleLine {
  readonly rule: OrgRule;
  readonly number: number;
  readonly rows: number;
  readonly blockedBy?: number;
}

export function ruleLines({ rules, exportNumber }: DemoState): RuleLine[] {
  const products = productsOf({ exportNumber });
  return rules.map((rule, index) => {
    const others = rules.toSpliced(index, 1);
    return {
      rule,
      number: index + 1,
      rows: rule.isOn ? previewRule(rule, others, index, products, GLOBAL_RULES).matched.length : 0,
      blockedBy: rule.isOn ? blockedBy(rule, rules.slice(0, index)) : undefined,
    };
  });
}

export interface DraftPreview {
  readonly matched: readonly Product[];
  readonly changed: readonly Product[];
  readonly isReady: boolean;
  readonly hasPlace: boolean;
  readonly blockedBy?: number;
}

export function draftPreview({ rules, exportNumber }: DemoState, draft: Draft): DraftPreview {
  const when = draft.when.filter(isComplete);
  const at = rules.findIndex(({ id }) => id === draft.id);
  const index = at < 0 ? rules.length : at;
  const others = at < 0 ? rules : rules.toSpliced(at, 1);
  const { matched, changed } = previewRule({ id: 'draft', isOn: true, when, then: draft.then }, others, index, productsOf({ exportNumber }), GLOBAL_RULES);
  return { matched, changed, isReady: when.length > 0, hasPlace: draft.then.category !== '', blockedBy: blockedBy({ when }, others.slice(0, index)) };
}

export function countsOf(state: DemoState) {
  const outcomes = outcomesOf(state);
  return { outcomes, score: scoreOf(outcomes) };
}

export function shownRows({ tile, search }: DemoState, outcomes: ReturnType<typeof outcomesOf>) {
  const word = search.trim().toLowerCase();
  return outcomes.filter((outcome) => {
    const group = groupOf(outcome);
    if (tile === 'valid' ? group === 'error' || group === 'skipped' : tile && group !== tile) return false;
    const { name, brand, sourceCategory } = outcome.product;
    return !word || [name, brand, sourceCategory, outcome.category, outcome.subCategory].some((text) => text.toLowerCase().includes(word));
  });
}
