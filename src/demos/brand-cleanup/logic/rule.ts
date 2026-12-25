import { CURATED, type Brand } from '../data/brands';
import { WRONG_SITE } from './verify';

export interface Erased {
  brand: string;
  field: 'logo' | 'website';
  own: string;
  shared: string;
}

export function erasedByFirstRule(brands: readonly Brand[]): Erased[] {
  return CURATED.flatMap((shared) => {
    const own = brands.find(({ name, isCurated }) => isCurated && name.toLowerCase() === shared.name.toLowerCase());
    if (!own) return [];
    return (['logo', 'website'] as const)
      .filter((field) => own[field] && own[field] !== shared[field] && own[field] !== WRONG_SITE)
      .map((field) => ({ brand: own.name, field, own: own[field]!, shared: shared[field]! }));
  });
}
