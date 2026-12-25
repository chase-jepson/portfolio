import { matches } from '../../migration-rules/logic/match';
import type { Condition, Product as FullProduct } from '../../migration-rules/logic/types';

export interface Product { id: string; name: string; sourceCategory: string; right: Category }
export type Category = 'Flower' | 'Preroll';

const buds = (id: string, name: string, right: Category): Product => ({ id, name, sourceCategory: 'Buds', right });

export const FIRST_FILE: readonly Product[] = [
  buds('a1', 'Velvet Canoe Twig 1g', 'Preroll'),
  buds('a2', 'Grape Zeppelin Twig 1g', 'Preroll'),
  buds('a3', 'Lemonade Stand 3.5g Jar', 'Flower'),
  buds('a4', 'Copper Otter Twigs 5pk 0.5g', 'Preroll'),
  buds('a5', 'Twiggy Lane 3.5g Jar', 'Flower'),
  buds('a6', 'Static Plum Twig 0.75g', 'Preroll'),
];
export const NEXT_FILE: readonly Product[] = [
  buds('b1', 'Banana Comet Twig 1g', 'Preroll'),
  buds('b2', 'Twiggy Lane 7g Jar', 'Flower'),
  buds('b3', 'Slow Comet Twigs 3pk 0.5g', 'Preroll'),
  buds('b4', 'Night Ferry 3.5g Jar', 'Flower'),
];

export const DRAFT: readonly Condition[] = [
  { field: 'sourceCategory', op: 'equals', value: 'Buds' },
  { field: 'name', op: 'contains', value: 'twig' },
];
export const EXCEPTION: Condition = { field: 'name', op: 'notContains', value: 'twiggy' };
export const TRAP_ID = 'a5';

const asFull = ({ id, name, sourceCategory }: Product) => ({ id, name, sourceCategory, sourceSubCategory: '', brand: '' }) as unknown as FullProduct;

export const caught = (file: readonly Product[], when: readonly Condition[]) => file.filter((product) => matches(asFull(product), when));

export const categoryOf = (product: Product, when: readonly Condition[] | null): Category =>
  when && matches(asFull(product), when) ? 'Preroll' : 'Flower';
