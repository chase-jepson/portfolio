import type { Value } from './types';

export interface Item {
  id: string;
  name: string;
  number?: string;
  icon: 'case' | 'account' | 'contact' | 'call' | 'product';
  cells?: readonly Value[];
}

export type Lists = Readonly<Record<string, readonly Item[]>>;

export function search(items: readonly Item[], words: string, limit = 6): Item[] {
  const wanted = words.trim().toLowerCase();
  return items
    .filter(({ name, number }) => `${number ?? ''} ${name}`.toLowerCase().includes(wanted))
    .slice(0, limit);
}
