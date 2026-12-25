import type { GlobalRule, Placement, Product, RuleBody } from '../logic/types';
import products from './products.json';
import rules from './rules.json';

export const PRODUCTS = products.products as readonly Product[];
export const ARRIVALS = products.arrivals as readonly Product[];

export const GLOBAL_RULES = rules.global as readonly GlobalRule[];
export const NO_BULK: { when: Placement; then: Placement; note: string } = rules.noBulk;

const body = ({ when, then }: { when: readonly unknown[]; then: Placement }) => ({ when, then }) as RuleBody;

export const READY_RULES = {
  firstTry: body(rules.firstTry),
  twigs: body(rules.twigs),
  dipped: body(rules.dipped),
  loose: body(rules.loose),
  liveResin: body(rules.liveResin),
};

export const CATEGORIES: Readonly<Record<string, readonly string[]>> = {
  Beverage: ['Drink'],
  Cartridge: ['All-In-One', 'Other'],
  Edible: ['Chew', 'Gummy', 'Other'],
  Extract: ['Diamonds', 'Live Resin', 'Other'],
  Flower: ['Bulk Flower', 'Pre-Pack'],
  Merch: ['Accessory'],
  Preroll: ['Flower', 'Infused'],
  Tincture: ['Tincture'],
  Topical: ['Balm'],
};
