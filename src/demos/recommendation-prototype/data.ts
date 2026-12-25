import menu from './data/menu.json';
import type { Context, Menu, Product, Rules, Shopper } from './engine/types';

export const MENU = menu as Menu;

const BY_ID: ReadonlyMap<string, Product> = new Map(MENU.products.map((product) => [product.id, product]));

export function productOf(id: string): Product {
  const product = BY_ID.get(id);
  if (!product) throw new Error(`no product ${id}`);
  return product;
}

export const shopperOf = (id: string): Shopper => MENU.shoppers.find((shopper) => shopper.id === id)!;

export const withRule = <K extends keyof Rules>(rules: Rules, key: K, value: Rules[K] | boolean | number): Rules => ({
  ...rules,
  [key]: value,
});

const gramsOf = (cart: readonly string[]) => cart.reduce((sum, id) => sum + productOf(id).limitGrams, 0);

interface ContextInput {
  shopper: Shopper;
  cart: readonly string[];
  rules?: Rules;
  dismissed?: ReadonlySet<string>;
}

export function contextFor({ shopper, cart, rules = MENU.rules, dismissed = new Set() }: ContextInput): Context {
  const start = shopper.startCart ?? cart;
  return {
    today: MENU.today,
    rules,
    products: MENU.products,
    byId: BY_ID,
    shopper,
    cart,
    limitLeft: shopper.limitGramsLeft + gramsOf(start) - gramsOf(cart),
    dismissed,
  };
}
