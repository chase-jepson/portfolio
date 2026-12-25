import {
  BALM_LINES, BAR_FLAVORS, COOKIE_FLAVORS, DRINK_FLAVORS, GUMMY_FLAVORS, MINT_FLAVORS,
  TINCTURE_LINES,
} from './words';
import type { Category } from './types';

export interface ProductTemplate {
  category: Category;
  subcategory: string;
  weight: string;
  basePrice: number;
  freq: number;
  thcPct?: readonly [number, number];
  thcMg?: number;
  cbdMg?: number;
  naming:
    | { kind: 'strain'; label: string }
    | { kind: 'named'; label: string; names: readonly string[] };
}

const strain = (label: string) => ({ kind: 'strain', label }) as const;
const named = (label: string, names: readonly string[]) => ({ kind: 'named', label, names }) as const;

export const TEMPLATES: readonly ProductTemplate[] = [
  { category: 'flower', subcategory: 'Whole Flower', weight: '1g', basePrice: 8, freq: 2, thcPct: [18, 29], naming: strain('') },
  { category: 'flower', subcategory: 'Whole Flower', weight: '3.5g', basePrice: 22, freq: 8, thcPct: [18, 31], naming: strain('') },
  { category: 'flower', subcategory: 'Smalls', weight: '3.5g', basePrice: 16, freq: 2, thcPct: [16, 25], naming: strain('Smalls') },
  { category: 'flower', subcategory: 'Whole Flower', weight: '7g', basePrice: 33, freq: 2, thcPct: [18, 29], naming: strain('') },
  { category: 'flower', subcategory: 'Whole Flower', weight: '14g', basePrice: 55, freq: 2, thcPct: [18, 28], naming: strain('') },
  { category: 'flower', subcategory: 'Whole Flower', weight: '28g', basePrice: 95, freq: 1, thcPct: [17, 27], naming: strain('') },
  { category: 'flower', subcategory: 'Shake', weight: '14g', basePrice: 28, freq: 1, thcPct: [12, 20], naming: strain('Shake') },
  { category: 'preroll', subcategory: 'Single', weight: '1g', basePrice: 6.5, freq: 4, thcPct: [18, 29], naming: strain('Pre-Roll') },
  { category: 'preroll', subcategory: 'Single', weight: '0.5g', basePrice: 4, freq: 2, thcPct: [18, 28], naming: strain('Pre-Roll') },
  { category: 'preroll', subcategory: 'Pack', weight: '2 x 0.5g', basePrice: 7, freq: 2, thcPct: [18, 28], naming: strain('Pre-Roll Pack') },
  { category: 'preroll', subcategory: 'Pack', weight: '5 x 0.5g', basePrice: 15, freq: 3, thcPct: [18, 28], naming: strain('Pre-Roll Pack') },
  { category: 'preroll', subcategory: 'Pack', weight: '10 x 0.35g', basePrice: 20, freq: 1, thcPct: [17, 26], naming: strain('Mini Pre-Roll Pack') },
  { category: 'preroll', subcategory: 'Infused', weight: '1g', basePrice: 14, freq: 2, thcPct: [32, 42], naming: strain('Infused Pre-Roll') },
  { category: 'vape', subcategory: 'Cartridge', weight: '0.5g', basePrice: 19, freq: 4, thcPct: [76, 90], naming: strain('Cartridge') },
  { category: 'vape', subcategory: 'Cartridge', weight: '1g', basePrice: 31, freq: 3, thcPct: [76, 90], naming: strain('Cartridge') },
  { category: 'vape', subcategory: 'Live Resin Cartridge', weight: '0.5g', basePrice: 24, freq: 3, thcPct: [72, 88], naming: strain('Live Resin Cartridge') },
  { category: 'vape', subcategory: 'Disposable', weight: '0.5g', basePrice: 27, freq: 2, thcPct: [76, 90], naming: strain('Disposable Vape') },
  { category: 'vape', subcategory: 'Disposable', weight: '1g', basePrice: 40, freq: 2, thcPct: [76, 90], naming: strain('Disposable Vape') },
  { category: 'concentrate', subcategory: 'Live Resin', weight: '1g', basePrice: 28, freq: 3, thcPct: [68, 86], naming: strain('Live Resin') },
  { category: 'concentrate', subcategory: 'Badder', weight: '1g', basePrice: 24, freq: 2, thcPct: [65, 82], naming: strain('Badder') },
  { category: 'concentrate', subcategory: 'Shatter', weight: '1g', basePrice: 20, freq: 1, thcPct: [70, 88], naming: strain('Shatter') },
  { category: 'concentrate', subcategory: 'Rosin', weight: '1g', basePrice: 38, freq: 2, thcPct: [60, 80], naming: strain('Live Rosin') },
  { category: 'concentrate', subcategory: 'Sauce', weight: '0.5g', basePrice: 16, freq: 2, thcPct: [70, 88], naming: strain('Sauce') },
  { category: 'concentrate', subcategory: 'Diamonds', weight: '1g', basePrice: 35, freq: 1, thcPct: [85, 95], naming: strain('Diamonds & Sauce') },
  { category: 'concentrate', subcategory: 'Kief', weight: '1g', basePrice: 12, freq: 1, thcPct: [40, 62], naming: strain('Kief') },
  { category: 'edible', subcategory: 'Gummies', weight: '10 pk', basePrice: 10, freq: 3, thcMg: 50, naming: named('Gummies', GUMMY_FLAVORS) },
  { category: 'edible', subcategory: 'Gummies', weight: '20 pk', basePrice: 18, freq: 4, thcMg: 100, naming: named('Gummies', GUMMY_FLAVORS) },
  { category: 'edible', subcategory: 'Chocolate', weight: '10 pk', basePrice: 11, freq: 2, thcMg: 50, naming: named('Bar', BAR_FLAVORS) },
  { category: 'edible', subcategory: 'Chocolate', weight: '20 pk', basePrice: 19, freq: 2, thcMg: 100, naming: named('Bar', BAR_FLAVORS) },
  { category: 'edible', subcategory: 'Mints', weight: '20 pk', basePrice: 15, freq: 2, thcMg: 100, naming: named('Mints', MINT_FLAVORS) },
  { category: 'edible', subcategory: 'Beverage', weight: '12 fl oz (2 servings)', basePrice: 4.5, freq: 1, thcMg: 10, naming: named('Sparkling Beverage', DRINK_FLAVORS) },
  { category: 'edible', subcategory: 'Low-Dose Beverage', weight: '12 fl oz (2 servings)', basePrice: 6, freq: 1, thcMg: 5, naming: named('Sparkling Beverage', DRINK_FLAVORS) },
  { category: 'edible', subcategory: 'Baked', weight: '10 pk', basePrice: 13, freq: 1, thcMg: 50, naming: named('Mini Shortbreads', COOKIE_FLAVORS) },
  { category: 'tincture', subcategory: 'Tincture', weight: '15ml', basePrice: 18, freq: 2, thcMg: 250, naming: named('Tincture', TINCTURE_LINES) },
  { category: 'tincture', subcategory: 'Tincture', weight: '30ml', basePrice: 30, freq: 3, thcMg: 500, naming: named('Tincture', TINCTURE_LINES) },
  { category: 'tincture', subcategory: 'High-Dose Tincture', weight: '30ml', basePrice: 48, freq: 1, thcMg: 1000, naming: named('Tincture', TINCTURE_LINES) },
  { category: 'tincture', subcategory: '1:1 Tincture', weight: '30ml', basePrice: 32, freq: 1, thcMg: 250, cbdMg: 250, naming: named('1:1 Tincture', TINCTURE_LINES) },
  { category: 'topical', subcategory: 'Balm', weight: '2oz', basePrice: 26, freq: 3, thcMg: 200, naming: named('Balm', BALM_LINES) },
  { category: 'topical', subcategory: 'Lotion', weight: '4oz', basePrice: 30, freq: 2, thcMg: 300, naming: named('Lotion', BALM_LINES) },
  { category: 'topical', subcategory: 'Patch', weight: '4 pk', basePrice: 20, freq: 1, thcMg: 40, naming: named('Transdermal Patch', ['Overnight', 'Daytime']) },
];

export const CATEGORY_SHARE: Record<Category, number> = {
  flower: 30,
  preroll: 14,
  vape: 14,
  concentrate: 11,
  edible: 18,
  tincture: 5,
  topical: 6,
};

export const PERCENT_CATEGORIES: readonly Category[] = ['flower', 'preroll', 'vape', 'concentrate'];
