import { chance, clamp, floatBetween, intBetween, type Rng } from './prng';
import { CATEGORIES, type Category } from './types';

export interface QualityProfile {
  itemCount: number;
  categories: readonly Category[];
  fillThc: number;
  fillWeight: number;
  fillStrain: number;
  fillSubcategory: number;
  descriptionRate: number;
  imageRate: number;
  nullPriceRate: number;
  priceFactor: number;
  staleContentRate: number;
}

const ALL = CATEGORIES;
const NO_TINCTURE_OR_TOPICAL = ALL.filter((c) => c !== 'tincture' && c !== 'topical');
const NO_TOPICAL = ALL.filter((c) => c !== 'topical');
const CORE_FOUR: readonly Category[] = ['flower', 'preroll', 'vape', 'edible'];

export const PICKABLE_PROFILES: Record<string, QualityProfile> = {
  'store-01': {
    itemCount: 44, categories: NO_TINCTURE_OR_TOPICAL,
    fillThc: 1, fillWeight: 1, fillStrain: 0.99, fillSubcategory: 0.98,
    descriptionRate: 0.78, imageRate: 0.9, nullPriceRate: 0, priceFactor: 0.95, staleContentRate: 0.1,
  },
  'store-02': {
    itemCount: 33, categories: [...CORE_FOUR, 'concentrate'],
    fillThc: 0.52, fillWeight: 0.6, fillStrain: 0.45, fillSubcategory: 0.4,
    descriptionRate: 0.12, imageRate: 0.3, nullPriceRate: 0.14, priceFactor: 0.88, staleContentRate: 0.5,
  },
  'store-03': {
    itemCount: 58, categories: NO_TOPICAL,
    fillThc: 0.8, fillWeight: 0.86, fillStrain: 0.76, fillSubcategory: 0.78,
    descriptionRate: 0.5, imageRate: 0.6, nullPriceRate: 0.05, priceFactor: 0.94, staleContentRate: 0.2,
  },
  'store-04': {
    itemCount: 52, categories: NO_TOPICAL,
    fillThc: 0.95, fillWeight: 0.96, fillStrain: 0.93, fillSubcategory: 0.92,
    descriptionRate: 0.96, imageRate: 0.98, nullPriceRate: 0.01, priceFactor: 1.04, staleContentRate: 0.4,
  },
  'store-05': {
    itemCount: 46, categories: NO_TOPICAL,
    fillThc: 0.56, fillWeight: 0.82, fillStrain: 0.4, fillSubcategory: 0.78,
    descriptionRate: 0.8, imageRate: 0.9, nullPriceRate: 0.08, priceFactor: 0.95, staleContentRate: 0.8,
  },
};

const round2 = (n: number) => Math.round(n * 100) / 100;

export function randomProfile(rng: Rng): QualityProfile {
  const quality = floatBetween(rng, 0.3, 0.95);
  const fill = (base: number) => round2(clamp(base + floatBetween(rng, -0.06, 0.06), 0.3, 1));
  const optional = (category: Category, odds: number): Category[] =>
    chance(rng, odds) ? [category] : [];
  const categories: Category[] = [
    'flower', 'preroll', 'vape', 'edible',
    ...optional('concentrate', 0.85),
    ...optional('tincture', 0.65),
    ...optional('topical', 0.65),
  ];
  return {
    itemCount: intBetween(rng, 30, 90),
    categories,
    fillThc: fill(0.45 + 0.55 * quality),
    fillWeight: fill(0.5 + 0.5 * quality),
    fillStrain: fill(0.4 + 0.6 * quality),
    fillSubcategory: fill(0.4 + 0.6 * quality),
    descriptionRate: round2(clamp(quality * floatBetween(rng, 0.5, 1.1), 0.05, 1)),
    imageRate: round2(clamp(0.3 + 0.7 * quality + floatBetween(rng, -0.1, 0.1), 0.2, 1)),
    nullPriceRate: round2(clamp((1 - quality) * 0.2, 0, 0.15)),
    priceFactor: round2(floatBetween(rng, 0.86, 1.06)),
    staleContentRate: round2(clamp(1 - quality * floatBetween(rng, 0.95, 1.15), 0.05, 0.9)),
  };
}
