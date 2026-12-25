import { MENU, contextFor, productOf, shopperOf } from './data';
import { boardFor, type Board } from './engine/board';
import type { Context, Lane, Rules } from './engine/types';

export const SWITCHES = [
  { key: 'guardrails', label: 'Guardrails', note: 'Only types the shopper already knows', setting: 'useFamiliarity', on: true, off: false },
  { key: 'battery', label: 'Battery check', note: 'Cartridges that fit their battery first', setting: 'useHardwareFit', on: true, off: false },
  { key: 'brand', label: 'Brand taste', note: 'Pairs lean to brands they like', setting: 'useBrandFit', on: true, off: false },
  { key: 'edible', label: 'Edible line', note: 'No edible at 200 mg or more, unless they’ve had one', setting: 'edibleMgThreshold', on: 200, off: 600 },
  { key: 'rhythm', label: 'Steady rhythm', note: 'Restock only on a steady rhythm', setting: 'replenishmentMinRegularity', on: 0.5, off: 0.05 },
] as const;
export type SwitchKey = (typeof SWITCHES)[number]['key'];

const PART_OF: Partial<Record<SwitchKey, SwitchKey>> = { edible: 'guardrails' };

export function isHeldOff(off: readonly SwitchKey[], key: SwitchKey): boolean {
  const whole = PART_OF[key];
  return whole !== undefined && off.includes(whole);
}

export type Notice = { kind: 'done' | 'error'; text: string } | null;
export type Open = { kind: 'card'; lane: Lane } | { kind: 'product'; id: string } | null;

export interface AppState {
  shopperId: string;
  cart: readonly string[];
  off: readonly SwitchKey[];
  dismissed: readonly string[];
  refresh: Partial<Record<Lane, number>>;
  tab: 'board' | 'menu';
  open: Open;
  notice: Notice;
  changed: readonly Lane[];
}

export const DEMO_SHOPPERS = MENU.shoppers.map(({ id, name }) => ({ id, name }));

export function startFor(shopperId: string, off: readonly SwitchKey[] = []): AppState {
  return {
    shopperId,
    cart: shopperOf(shopperId).startCart ?? [],
    off,
    dismissed: [],
    refresh: {},
    tab: 'board',
    open: null,
    notice: null,
    changed: [],
  };
}

export const START = startFor('jordan');

export function rulesOf(off: readonly SwitchKey[]): Rules {
  return SWITCHES.reduce<Rules>(
    (rules, { key, setting, on, off: offValue }) => ({ ...rules, [setting]: off.includes(key) ? offValue : on }),
    MENU.rules,
  );
}

export function contextOf(state: AppState): Context {
  return contextFor({
    shopper: shopperOf(state.shopperId),
    cart: state.cart,
    rules: rulesOf(state.off),
    dismissed: new Set(state.dismissed),
  });
}

export const boardOf = (state: AppState): Board => boardFor(contextOf(state), state.refresh);

function changedLanes(before: AppState, after: AppState): Lane[] {
  const shown = (state: AppState) => new Map(boardOf(state).slots.map(({ lane, pick }) => [lane, pick.id]));
  const [a, b] = [shown(before), shown(after)];
  return MENU.rules.slotOrder.filter((lane) => a.get(lane) !== b.get(lane));
}

const withChanges = (before: AppState, after: AppState): AppState => ({ ...after, changed: changedLanes(before, after) });

export const pickShopper = (state: AppState, shopperId: string): AppState => startFor(shopperId, state.off);

export function toggleSwitch(state: AppState, key: SwitchKey): AppState {
  const off = state.off.includes(key) ? state.off.filter((other) => other !== key) : [...state.off, key];
  return withChanges(state, { ...state, off, refresh: {}, open: null, notice: null });
}

export function addToCart(state: AppState, id: string): AppState {
  const ctx = contextOf(state);
  const product = productOf(id);
  const who = ctx.shopper.name;
  const refuse = (text: string): AppState => ({ ...state, notice: { kind: 'error', text }, changed: [] });
  if (state.cart.includes(id)) return refuse(`${product.name} is already in the cart.`);
  if (product.stock === 0) return refuse(`Can’t add ${product.name}: it’s out of stock.`);
  if (product.medicalOnly && !ctx.shopper.medical) return refuse(`Can’t add ${product.name}: it’s for medical shoppers only.`);
  if (product.limitGrams > ctx.limitLeft) {
    return refuse(`Can’t add ${product.name}: it needs ${product.limitGrams} g, and ${who} has ${ctx.limitLeft} g left on the purchase limit.`);
  }
  const after = { ...state, cart: [...state.cart, id], refresh: {}, open: null };
  return withChanges(state, { ...after, notice: { kind: 'done', text: `Added ${product.name}. The board re-ranked for the new cart.` } });
}

export function removeFromCart(state: AppState, id: string): AppState {
  const after = { ...state, cart: state.cart.filter((other) => other !== id), refresh: {}, open: null };
  return withChanges(state, { ...after, notice: { kind: 'done', text: `Removed ${productOf(id).name}. The board re-ranked.` } });
}

export function dismiss(state: AppState, lane: Lane): AppState {
  const slot = boardOf(state).slots.find((other) => other.lane === lane);
  if (!slot) return state;
  const { [lane]: _, ...refresh } = state.refresh;
  const after = { ...state, dismissed: [...state.dismissed, slot.pick.id], refresh, open: null };
  return withChanges(state, { ...after, notice: { kind: 'done', text: `Dismissed ${productOf(slot.pick.id).name} for this sale.` } });
}

export function refreshCard(state: AppState, lane: Lane): AppState {
  const refresh = { ...state.refresh, [lane]: (state.refresh[lane] ?? 0) + 1 };
  return { ...state, refresh, open: null, notice: null, changed: [lane] };
}

export const openCard = (state: AppState, lane: Lane): AppState => ({ ...state, open: { kind: 'card', lane }, notice: null });
export const openProduct = (state: AppState, id: string): AppState => ({ ...state, open: { kind: 'product', id }, notice: null });
export const closeOpen = (state: AppState): AppState => ({ ...state, open: null });
export const showTab = (state: AppState, tab: AppState['tab']): AppState => ({ ...state, tab, open: null, notice: null });
