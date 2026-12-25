import type { Receipt } from './cart';
import { ITEMS, STORES, otherStore, type ItemId } from './data';
import { shopperOf } from './shoppers';
import { receiptNow, type State } from './state';
import { money } from './words';

export interface Row {
  key: string;
  name: string;
  detail: string;
  amount: string;
  isStruck?: boolean;
  isNotCharged?: boolean;
}

export interface Printed {
  items: Row[];
  discounts: Row[];
  blanks: number;
  sums: Row[];
  total: string | null;
  foot: string;
}

const DASH = '–';

function detailOf(id: ItemId, quantity: number, each: number): string {
  const { size, isByWeight } = ITEMS[id];
  if (isByWeight) return `${quantity} g at $${each / 100}`;
  return quantity > 1 ? `${size} × ${quantity}` : size;
}

const isMissing = (id: ItemId, state: State, { block }: Receipt) =>
  (block === 'medical-only' && ITEMS[id].isMedicalOnly === true) ||
  ((block === 'sealed-packs-only' || block === 'no-medical-program') && ITEMS[id].notSoldAt === state.store);

const hasSums = ({ block }: Receipt) => !block || block === 'under-minimum';

function itemRows(state: State, receipt: Receipt): Row[] {
  const { sale } = shopperOf(state.who);
  return sale.cart.map(([id]) => {
    const line = receipt.lines.find(({ item }) => item === id);
    const row = { key: `item-${id}`, name: ITEMS[id].name };
    if (!line) return { ...row, detail: 'put back', amount: DASH, isStruck: true };
    if (isMissing(id, state, receipt)) return { ...row, detail: 'not for sale', amount: DASH, isStruck: true };
    const priced = { ...row, detail: detailOf(id, line.quantity, line.each), amount: money(line.amount) };
    return hasSums(receipt) ? priced : { ...priced, isNotCharged: true };
  });
}

const discountRows = (receipt: Receipt): Row[] =>
  hasSums(receipt)
    ? receipt.discounts.map(({ id, name, on, amount }) => ({
        key: `discount-${id}`,
        name,
        detail: on ? `on ${on}` : '',
        amount: `−${money(amount)}`,
      }))
    : [];

function footOf(state: State): string {
  if (!state.hasCompared) {
    return receiptNow(state).block ? 'Nothing charged.' : `Thank you, ${shopperOf(state.who).name.split(' ')[0]}.`;
  }
  const other = otherStore(state.store);
  const { block, total } = receiptNow(state, other);
  return `At ${STORES[other].name}: ${block ? 'no sale' : `$${money(total)}`}`;
}

export function printed(state: State): Printed {
  const receipt = receiptNow(state);
  const { taxIsInPrice } = STORES[state.store];
  const discounts = discountRows(receipt);
  const most = Math.max(...[false, true].map((isTwisted) => receiptNow({ ...state, isTwisted }, shopperOf(state.who).store).discounts.length));
  const tax = taxIsInPrice ? `incl. ${money(receipt.tax)}` : `+${money(receipt.tax)}`;
  return {
    items: itemRows(state, receipt),
    discounts,
    blanks: Math.max(0, most - discounts.length),
    sums: [
      { key: 'subtotal', name: 'Subtotal', detail: '', amount: hasSums(receipt) ? money(receipt.after) : DASH },
      {
        key: 'tax',
        name: 'Tax',
        detail: taxIsInPrice ? 'already in the price' : 'added at checkout',
        amount: receipt.block ? DASH : tax,
      },
    ],
    total: receipt.block ? null : money(receipt.total),
    foot: footOf(state),
  };
}

export const day = ({ who, isTwisted }: State) =>
  who === 'friday' && isTwisted ? 'Sat, Jan 16, 2027' : 'Fri, Jan 15, 2027';

export function profile({ who, isTwisted }: State): string {
  const { profile: usual, twist } = shopperOf(who);
  return (isTwisted && twist?.profile) || usual;
}

const texts = (state: State): Map<string, string> => {
  const { items, discounts, sums } = printed(state);
  const rows = [...items, ...discounts, ...sums].map(({ key, detail, amount }) => [key, `${detail} ${amount}`] as const);
  return new Map([...rows.filter(([, text]) => !text.endsWith(DASH)), ['day', day(state)], ['profile', profile(state)]]);
};

export function marks(state: State, previous?: State): Set<string> {
  if (!previous || previous.who !== state.who) return new Set();
  const before = texts(previous);
  return new Set([...texts(state)].filter(([key, text]) => before.get(key) !== text).map(([key]) => key));
}

