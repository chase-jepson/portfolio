import type { Category } from '../fixture/types';

const SINGULAR: Record<Category, string> = {
  flower: 'flower',
  preroll: 'pre-roll',
  vape: 'vape',
  concentrate: 'concentrate',
  edible: 'edible',
  tincture: 'tincture',
  topical: 'topical',
};

export const categoryName = (category: string): string => SINGULAR[category as Category] ?? category;

export const categoryPlural = (category: string): string => {
  const name = categoryName(category);
  return name === 'flower' ? name : `${name}s`;
};
