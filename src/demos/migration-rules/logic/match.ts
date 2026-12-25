import type { Condition, Operator, Product } from './types';

export const plain = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase();
export const termsOf = (value: string) => value.split(',').map(plain).filter(Boolean);

const TESTS: Record<Operator, (text: string, value: string) => boolean> = {
  contains: (text, value) => termsOf(value).some((term) => text.includes(term)),
  notContains: (text, value) => !termsOf(value).some((term) => text.includes(term)),
  equals: (text, value) => text === plain(value),
  notEquals: (text, value) => text !== plain(value),
  startsWith: (text, value) => text.startsWith(plain(value)),
  endsWith: (text, value) => text.endsWith(plain(value)),
};

export const isComplete = ({ value }: Condition) => termsOf(value).length > 0;

export function matches(product: Product, conditions: readonly Condition[]): boolean {
  if (conditions.length === 0) return false;
  return conditions.every(({ field, op, value }) => TESTS[op](plain(product[field]), value));
}
