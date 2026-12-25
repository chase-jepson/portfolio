import type { Block, Receipt } from './cart';
import { STORES, type StoreId } from './data';
import type { ShopperId } from './shoppers';
import { receiptNow, type Action, type State } from './state';

export interface Note {
  head: string;
  line: string;
}

export const money = (cents: number) => (cents / 100).toFixed(2);
const perGram = (cents: number) => `$${cents / 100} a gram`;

const STORY: Record<ShopperId, Note> = {
  friday: {
    head: 'The bargain hunter',
    line: 'Miles buys smalls, the small buds that cost less, on Fridays. Switch the state, and watch the total.',
  },
  rewards: {
    head: 'The wellness regular',
    line: 'Vivian comes in every few weeks for balm and capsules, and always asks about her points.',
  },
  weight: {
    head: 'The old hand',
    line: 'Leonard “Lenny” Steele likes to smell the flower before he buys it. Drag the scale.',
  },
  delivery: {
    head: 'The connoisseur',
    line: 'Preston checks the batch date and orders the good jar for delivery.',
  },
  social: {
    head: 'The social one',
    line: 'Chelsea is new here. She’s buying for a game night, and she doesn’t smoke.',
  },
  medical: { head: 'The patient', line: 'At Lookout Road, Vivian brings her medical card and a coupon from the Saturday market.' },
  match: {
    head: 'One person, two profiles',
    line: 'Michael shops here in person. His new online account hasn’t been linked to his store profile yet.',
  },
  staff: { head: 'The colleague', line: 'Roxy works the counter at Lookout Road and shops after work.' },
};

function pairWins(state: State): string {
  const { saves, instead } = receiptNow(state).pair!;
  return `Two packs make a pair and save $${money(saves)}. ${instead!.name} would save $${money(instead!.saves)}, so the pair wins.`;
}

const TWISTS: Partial<Record<ShopperId, { on: string; off: string | ((state: State) => string) }>> = {
  friday: {
    on: 'Flower Friday only runs on Fridays, so the smalls go back to full price.',
    off: 'It’s Friday again. Flower Friday takes 20% off the smalls, and nothing else in the cart.',
  },
  rewards: {
    on: 'On a small cart, $10 off beats 10% off. The reward replaces the discount and uses 100 of her 140 points.',
    off: 'Vivian is in the senior group, so Thank You 10% comes back by itself.',
  },
  social: {
    on: 'With no pair, Welcome 15% covers the whole cart.',
    off: pairWins,
  },
  match: {
    on: 'He isn’t new. The first-visit discount goes away, and Thank You 10% takes over.',
    off: 'The new account has no visits, so he gets a first-visit discount he isn’t due.',
  },
  staff: {
    on: 'Flower Friday still covers the jar. The tote goes back to full price.',
    off: 'Team 25% beats Flower Friday on the jar, and it covers the tote too.',
  },
};

export const BLOCKS: Record<Block, Note & { stamp: string; still?: string }> = {
  'sealed-packs-only': {
    stamp: 'Not sold here',
    head: 'Not on the menu',
    line: 'Marisol only allows sealed packs, so the store has no open jar.',
  },
  'no-medical-program': {
    stamp: 'Not sold here',
    head: 'Not on the menu',
    line: 'Marisol has no medical program, so the store doesn’t stock the softgels.',
    still: 'With a card or without one, the store doesn’t stock the softgels. Marisol has no medical program.',
  },
  'medical-only': {
    stamp: 'Medical only',
    head: 'Off the menu',
    line: 'The 1,000 mg softgels are hidden from shoppers without a medical card.',
  },
  'no-delivery': {
    stamp: 'No delivery',
    head: 'It can’t go out',
    line: 'Elkmoor doesn’t allow delivery, so this order has to stay in Marisol.',
    still: 'One item or two, Elkmoor doesn’t allow delivery.',
  },
  'under-minimum': {
    stamp: 'Under $50',
    head: 'Checkout stays locked',
    line: 'The jar is $40 after the discount, and delivery needs $50.',
  },
};

const LIFTED: Record<Block, Note> = {
  'sealed-packs-only': { head: 'Back in the jar', line: 'Elkmoor also allows flower sold by weight.' },
  'no-medical-program': { head: 'Back on the menu', line: 'Elkmoor has a medical program, and her card opens the softgels.' },
  'medical-only': { head: 'Back on the menu', line: 'Her medical card opens the 1,000 mg softgels.' },
  'no-delivery': { head: 'Out for delivery', line: 'Marisol allows delivery, and his cart is over the $50 minimum.' },
  'under-minimum': { head: 'Checkout opens', line: 'With the rosin, his cart is $100 after the discount. Delivery needs $50.' },
};

function difference(before: number, after: number): string {
  if (after === before) return 'The same total';
  return `$${money(Math.abs(after - before))} ${after > before ? 'more' : 'less'}`;
}

function sameCart({ discounts }: Receipt, store: StoreId): string {
  const reductions = discounts.length > 1 ? 'same discounts' : discounts[0]?.id === 'reward' ? 'same reward' : 'same discount';
  const same = discounts.length > 0 ? `Same items, same prices, ${reductions}.` : 'Same items, same prices.';
  const { state, taxIsInPrice } = STORES[store];
  return `${same} ${taxIsInPrice ? `In ${state}, the tax is already in the price.` : `${state} adds the tax at checkout.`}`;
}

function weighed(state: State): Note {
  const { grams } = state;
  const now = receiptNow(state);
  const each = now.lines.find(({ item }) => item === 'haze')!.each;
  const totalAt = (g: number) => receiptNow({ ...state, grams: g }).total;
  const lines: Record<number, string> = {
    6: `The seventh gram would add only $${money(totalAt(7) - totalAt(6))}.`,
    7: `The seventh gram added only $${money(totalAt(7) - totalAt(6))}, because all seven now cost less.`,
    13: `One more gram and the total goes down.`,
    14: `14 g costs $${money(totalAt(13) - totalAt(14))} less than 13 g. All of it gets the lower price.`,
  };
  return { head: perGram(each), line: lines[grams] ?? 'The price per gram drops at 3.5, 7 and 14 g.' };
}

export function noteFor(state: State, previous?: State, action?: Action['do']): Note {
  const { who, store, isTwisted } = state;
  if (!previous || !action || action === 'pick') return STORY[who];
  const [was, now] = [receiptNow(previous), receiptNow(state)];
  if (now.block) {
    const { head, line, still } = BLOCKS[now.block];
    return { head, line: action === 'twist' && was.block === now.block ? (still ?? line) : line };
  }
  if (was.block) return LIFTED[was.block];
  if (action === 'weigh') return weighed(state);
  const head = difference(was.total, now.total);
  if (action === 'switch') return { head, line: sameCart(now, store) };
  const line = TWISTS[who]![isTwisted ? 'on' : 'off'];
  return { head, line: typeof line === 'string' ? line : line(state) };
}
