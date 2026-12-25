import { CATALOG } from '../data/catalog';
import type { Price, Product, Sku } from '../logic/catalog';
import { showPrice, toCents } from '../logic/money';
import { say, type Message } from './toast';

export const FILTERS = ['category', 'subcategory', 'brand', 'classification', 'status'] as const;
export type FilterName = (typeof FILTERS)[number];

export interface OctoberRow {
  readonly id: string;
  readonly product: string;
  readonly size: string;
  readonly brand: string;
  readonly category: string;
  readonly subcategory: string;
  readonly classification: string;
  readonly status: string;
  readonly price: Price;
}

export interface October {
  readonly filters: Readonly<Record<FilterName, string>>;
  readonly search: string;
  readonly page: number;
  readonly checked: ReadonlySet<string>;
  readonly method: 'flat' | 'tier';
  readonly price: string;
  readonly tier: string;
  readonly applied: Readonly<Record<string, Price>>;
  readonly last?: { readonly count: number; readonly price: string };
  readonly toast?: Message;
}

export type OctoberAction =
  | { type: 'filter'; name: FilterName; value: string }
  | { type: 'reset-filters' }
  | { type: 'search'; value: string }
  | { type: 'page'; page: number }
  | { type: 'check'; ids: readonly string[]; isOn: boolean }
  | { type: 'method'; method: October['method'] }
  | { type: 'price'; value: string }
  | { type: 'tier'; value: string }
  | { type: 'apply' }
  | { type: 'show-me' }
  | { type: 'dismiss' };

export const PAGE_SIZE = 8;
const SHOWN = { checked: 2, price: '20' };
const NO_FILTERS = { category: '', subcategory: '', brand: '', classification: '', status: '' };

export const OCTOBER: October = { filters: { ...NO_FILTERS, status: 'Active' }, search: '', page: 1, checked: new Set(), method: 'flat', price: '', tier: '', applied: {} };

const toRow = (product: Product, sku: Sku): OctoberRow => ({
  id: sku.id,
  product: sku.kind === 'regular' ? product.name : `${product.name} - ${sku.kind === 'promo' ? 'Promo' : 'Sample'}`,
  size: sku.uom === 'each' ? '' : `${sku.amount} ${sku.uom}`,
  brand: product.brand,
  category: product.category,
  subcategory: product.subcategory,
  classification: product.classification,
  status: sku.status === 'active' ? 'Active' : 'Inactive',
  price: product.tier && sku.kind === 'regular' ? product.tier : sku.base,
});

const ROWS = CATALOG.products
  .flatMap((product) => product.skus.map((sku, turn) => ({ turn, row: toRow(product, sku) })))
  .toSorted((a, b) => a.turn - b.turn)
  .map(({ row }) => row);

export const optionsOf = (name: FilterName) => [...new Set(ROWS.map((row) => row[name]))].filter(Boolean).toSorted();
export const TIERS = CATALOG.tiers.filter(({ isActive }) => isActive).map(({ name }) => name);

export function octoberRows({ filters, search, applied }: October): OctoberRow[] {
  const words = search.trim().toLowerCase();
  return ROWS.filter((row) => FILTERS.every((name) => !filters[name] || row[name] === filters[name]) && `${row.product} ${row.brand}`.toLowerCase().includes(words)).map((row) =>
    row.id in applied ? { ...row, price: applied[row.id]! } : row,
  );
}

const problemWith = ({ checked, method, price, tier }: October) => {
  if (checked.size === 0) return 'Please select at least one product';
  if (method === 'flat' && toCents(price) === undefined) return 'Please enter a price';
  return method === 'tier' && !tier ? 'Please select a price tier' : undefined;
};

function apply(state: October): October {
  const problem = problemWith(state);
  if (problem) return { ...state, toast: say(state.toast, problem, true) };
  const value = state.method === 'flat' ? toCents(state.price)! : state.tier;
  const mine = Object.fromEntries([...state.checked].map((id) => [id, value]));
  return { ...state, applied: { ...state.applied, ...mine }, last: { count: state.checked.size, price: showPrice(value) }, toast: undefined };
}

export function october(state: October, action: OctoberAction): October {
  switch (action.type) {
    case 'filter':
      return { ...state, page: 1, filters: { ...state.filters, [action.name]: action.value } };
    case 'reset-filters':
      return { ...state, page: 1, filters: NO_FILTERS };
    case 'search':
      return { ...state, page: 1, search: action.value };
    case 'page':
      return { ...state, page: action.page };
    case 'check': {
      const others = [...state.checked].filter((id) => !action.ids.includes(id));
      return { ...state, checked: new Set(action.isOn ? [...others, ...action.ids] : others) };
    }
    case 'method':
      return { ...state, method: action.method };
    case 'price':
      return { ...state, price: action.value };
    case 'tier':
      return { ...state, tier: action.value };
    case 'apply':
      return apply(state);
    case 'show-me': {
      const clean = { ...OCTOBER, applied: state.applied, toast: state.toast };
      const ids = octoberRows(clean).slice(0, SHOWN.checked).map(({ id }) => id);
      return apply({ ...clean, checked: new Set(ids), price: SHOWN.price });
    }
    case 'dismiss':
      return { ...state, toast: undefined };
  }
}
