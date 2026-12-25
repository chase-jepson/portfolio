import {
  COUPON,
  GUMMY_PAIR,
  ITEMS,
  JAR_STEPS,
  PERCENT_DISCOUNTS,
  REWARD,
  STORES,
  type Group,
  type Item,
  type ItemId,
  type PercentDiscount,
  type Store,
  type StoreId,
  type TaxKind,
  type Weekday,
} from './data';

export type CartLine = readonly [item: ItemId, quantity: number];

export interface SaleOf {
  cart: readonly CartLine[];
  order: 'in store' | 'pickup' | 'delivery';
  weekday: Weekday;
  groups: readonly Group[];
  visits: number;
  isMedical: boolean;
  hasReward?: boolean;
  hasCoupon?: boolean;
}

export type Block = 'sealed-packs-only' | 'no-medical-program' | 'medical-only' | 'no-delivery' | 'under-minimum';

export interface Line {
  item: ItemId;
  quantity: number;
  each: number;
  amount: number;
}

export interface Discount {
  id: string;
  name: string;
  amount: number;
  on: string;
}

export interface Receipt {
  lines: Line[];
  before: number;
  discounts: Discount[];
  after: number;
  tax: number;
  total: number;
  block: Block | null;
  pair: PairOdds | null;
}

export interface PairOdds {
  saves: number;
  instead: { name: string; saves: number } | null;
}

interface Saving {
  id: string;
  name: string;
  line: Line;
  amount: number;
}

const sum = (numbers: number[]) => numbers.reduce((total, n) => total + n, 0);
const priceEach = (item: Item, quantity: number) =>
  item.isByWeight ? JAR_STEPS.findLast(({ from }) => quantity >= from)!.perGram : item.price;

const covers = (discount: PercentDiscount, item: Item, sale: SaleOf) =>
  (!discount.groups || discount.groups.some((group) => sale.groups.includes(group))) &&
  (!discount.isFirstVisit || sale.visits === 0) &&
  (!discount.weekday || discount.weekday === sale.weekday) &&
  (!discount.isOnlySealedFlower || item.isSealedFlower === true);

function bestPercent(line: Line, sale: SaleOf): Saving[] {
  const [best] = PERCENT_DISCOUNTS.filter((discount) => covers(discount, ITEMS[line.item], sale)).toSorted(
    (a, b) => b.percent - a.percent,
  );
  return best ? [{ id: best.id, name: best.name, line, amount: Math.round((line.amount * best.percent) / 100) }] : [];
}

function pairOdds(lines: Line[], sale: SaleOf): (PairOdds & { packs: Line[] }) | null {
  const packs = lines.filter(({ item, quantity }) => ITEMS[item].isGummyPack && quantity === 1);
  if (packs.length !== 2) return null;
  const byPercent = packs.flatMap((line) => bestPercent(line, sale));
  return {
    packs,
    saves: sum(packs.map(({ amount }) => amount)) - GUMMY_PAIR.price,
    instead: byPercent[0] ? { name: byPercent[0].name, saves: sum(byPercent.map(({ amount }) => amount)) } : null,
  };
}

function gummyPair(lines: Line[], sale: SaleOf): Saving[] {
  const odds = pairOdds(lines, sale);
  if (!odds || odds.saves <= (odds.instead?.saves ?? 0)) return [];
  return odds.packs.map((line) => ({ id: GUMMY_PAIR.id, name: GUMMY_PAIR.name, line, amount: odds.saves / 2 }));
}

function automaticSavings(lines: Line[], sale: SaleOf): Saving[] {
  const pair = gummyPair(lines, sale);
  const paired = new Set(pair.map(({ line }) => line));
  return [...pair, ...lines.filter((line) => !paired.has(line)).flatMap((line) => bestPercent(line, sale))];
}

const saved = (savings: Saving[], line: Line) => sum(savings.filter((s) => s.line === line).map((s) => s.amount));

function allSavings(lines: Line[], sale: SaleOf): Saving[] {
  const [dearest] = lines.toSorted((a, b) => b.amount - a.amount);
  if (sale.hasReward) return [{ ...REWARD, line: dearest! }];
  const automatic = automaticSavings(lines, sale);
  const left = sum(lines.map((line) => line.amount - saved(automatic, line)));
  return sale.hasCoupon && left >= COUPON.minimum ? [...automatic, { ...COUPON, line: dearest! }] : automatic;
}

const FOR_SOME_ITEMS = new Set([
  GUMMY_PAIR.id,
  ...PERCENT_DISCOUNTS.filter(({ isOnlySealedFlower }) => isOnlySealedFlower).map(({ id }) => id),
]);

function discountLines(savings: Saving[], lines: Line[]): Discount[] {
  return [...new Set(savings.map(({ id }) => id))].map((id) => {
    const own = savings.filter((saving) => saving.id === id);
    const isWholeCart = id === REWARD.id || (own.length === lines.length && !FOR_SOME_ITEMS.has(id));
    return {
      id,
      name: own[0]!.name,
      amount: sum(own.map(({ amount }) => amount)),
      on: isWholeCart ? '' : [...new Set(own.map(({ line }) => ITEMS[line.item].short))].join(', '),
    };
  });
}

function taxOf(lines: Line[], savings: Saving[], store: Store): number {
  const kinds: TaxKind[] = ['cannabis', 'merch'];
  return sum(
    kinds.map((kind) => {
      const paid = sum(lines.filter(({ item }) => ITEMS[item].tax === kind).map((line) => line.amount - saved(savings, line)));
      const percent = store.taxPercent[kind];
      return Math.round((paid * percent) / (store.taxIsInPrice ? 100 + percent : 100));
    }),
  );
}

function blockOf(sale: SaleOf, store: Store, after: number): Block | null {
  const inCart = sale.cart.map(([item]) => ITEMS[item]);
  const missing = inCart.filter(({ notSoldAt }) => notSoldAt === store.id);
  if (sale.order === 'delivery' && !store.allowsDelivery) return 'no-delivery';
  if (missing.some(({ isByWeight }) => isByWeight)) return 'sealed-packs-only';
  if (missing.some(({ isMedicalOnly }) => isMedicalOnly)) return 'no-medical-program';
  if (!sale.isMedical && inCart.some(({ isMedicalOnly }) => isMedicalOnly)) return 'medical-only';
  if (sale.order === 'delivery' && after < store.deliveryMinimum) return 'under-minimum';
  return null;
}

export function ringUp(sale: SaleOf, storeId: StoreId): Receipt {
  const store = STORES[storeId];
  const lines = sale.cart.map(([item, quantity]) => {
    const each = priceEach(ITEMS[item], quantity);
    return { item, quantity, each, amount: Math.round(each * quantity) };
  });
  const savings = allSavings(lines, sale);
  const before = sum(lines.map(({ amount }) => amount));
  const after = before - sum(savings.map(({ amount }) => amount));
  const tax = taxOf(lines, savings, store);
  const odds = pairOdds(lines, sale);
  return {
    lines,
    before,
    discounts: discountLines(savings, lines),
    after,
    tax,
    total: store.taxIsInPrice ? after : after + tax,
    block: blockOf(sale, store, after),
    pair: odds && { saves: odds.saves, instead: odds.instead },
  };
}
