import type { Category } from './types';

export const STORE_STEMS = [
  'Brindle', 'Tallow', 'Marlowe', 'Pennyroyal', 'Sorrel', 'Fenmoor', 'Kestrel',
  'Halden', 'Vesper', 'Corvane', 'Thistlewick', 'Orrin', 'Dunmore', 'Wyncote',
  'Pellam', 'Tamsin', 'Ravenscar', 'Quillon', 'Wexcombe', 'Gantry', 'Brannock', 'Tamarack',
] as const;

export const STORE_FORMS = [
  'Cannabis Co.', 'Provisions', 'Dispensary', 'Collective', 'Leaf House', 'Botanicals',
  'Apothecary', 'Wellness', 'Supply', 'Cannabis Market',
] as const;

export const CITIES = [
  'Alderwick', 'Harrow Bend', 'Pennycook', 'Tamsin Falls', 'Merrin Flats', 'Verdane',
  'Oakhollow', 'Westerly Reach', 'Dunmore Ridge', 'Sallow Creek', 'Quarry Hill', 'Lindmoor',
] as const;

export const LONG_STORE_NAME = 'Winterbourne Fenwick Valley Botanical Provisions Co.';
export const LONG_BRAND_NAME = 'Hollowmere Mountain Growers Collective';

export type BrandTier = 'value' | 'standard' | 'premium';

export interface BrandSpec {
  name: string;
  tier: BrandTier;
  focus: readonly Category[];
}

export const BRANDS: readonly BrandSpec[] = [
  { name: 'Quennel Farms', tier: 'standard', focus: ['flower', 'preroll'] },
  { name: 'Brackenwood', tier: 'premium', focus: ['flower'] },
  { name: 'Sallowfield Growers', tier: 'value', focus: ['flower', 'preroll'] },
  { name: 'Ondrey & Vale', tier: 'premium', focus: ['flower', 'concentrate'] },
  { name: LONG_BRAND_NAME, tier: 'standard', focus: ['flower', 'preroll'] },
  { name: 'Tessaly Gardens', tier: 'standard', focus: ['flower'] },
  { name: 'Marrowby Craft', tier: 'premium', focus: ['flower', 'preroll'] },
  { name: 'Pallisade Lane', tier: 'value', focus: ['flower', 'preroll'] },
  { name: 'Lavell Roll Co.', tier: 'standard', focus: ['preroll'] },
  { name: 'Corbin Slate', tier: 'value', focus: ['preroll', 'vape'] },
  { name: 'Orrin Labs', tier: 'standard', focus: ['vape', 'concentrate'] },
  { name: 'Vexley Extracts', tier: 'premium', focus: ['vape', 'concentrate'] },
  { name: 'Haldane Vapor', tier: 'value', focus: ['vape'] },
  { name: 'Tamsin Vapor Co.', tier: 'standard', focus: ['vape'] },
  { name: 'Pellam Extracts', tier: 'standard', focus: ['concentrate', 'vape'] },
  { name: 'Wrenfield Rosin', tier: 'premium', focus: ['concentrate'] },
  { name: 'Kellan Hash House', tier: 'standard', focus: ['concentrate'] },
  { name: 'Brindle Kitchen', tier: 'standard', focus: ['edible'] },
  { name: 'Sorrel Sweets', tier: 'value', focus: ['edible'] },
  { name: 'Oakmere Confections', tier: 'premium', focus: ['edible'] },
  { name: 'Marlow Mills', tier: 'standard', focus: ['edible', 'topical'] },
  { name: 'Tuckett & Rye', tier: 'premium', focus: ['edible', 'tincture'] },
  { name: 'Thistlewood Remedies', tier: 'standard', focus: ['tincture', 'topical'] },
  { name: 'Dunmore Apothecary', tier: 'premium', focus: ['tincture', 'topical', 'edible'] },
  { name: 'Calder Remedies', tier: 'value', focus: ['topical', 'tincture'] },
  { name: 'Ashby Lane Naturals', tier: 'standard', focus: ['tincture', 'topical'] },
];

export const TIER_PRICE_FACTOR: Record<BrandTier, number> = {
  value: 0.93,
  standard: 1,
  premium: 1.1,
};

export const STRAIN_STEMS = [
  'Quillon', 'Marrowby', 'Tessel', 'Brannock', 'Lavell', 'Dunmore', 'Pellam', 'Halden',
  'Wyncote', 'Corvane', 'Vellory', 'Brenmoor', 'Kessing', 'Ondrel', 'Pelmoor', 'Dovrane',
  'Hestling', 'Marrisk', 'Aldrenne', 'Corbell', 'Fenlow', 'Tavrin', 'Lorvane', 'Quenby',
] as const;

export const STRAIN_ENDINGS = [
  'Haze', 'Kush', 'OG', 'Cake', 'Custard', 'Sherbet', 'Punch', 'Diesel', 'Glue', 'Pie',
  'Skunk', 'Cobbler', 'Mints',
] as const;

export const GUMMY_FLAVORS = [
  'Marionberry', 'Blackberry', 'Mango', 'Peach', 'Watermelon', 'Sour Apple', 'Tangerine',
  'Huckleberry', 'Strawberry Lemonade', 'Blue Raspberry', 'Pineapple',
] as const;

export const BAR_FLAVORS = [
  'Dark Chocolate', 'Milk Chocolate', 'Sea Salt Caramel', 'Hazelnut Crunch', 'Espresso',
] as const;

export const MINT_FLAVORS = ['Peppermint', 'Spearmint', 'Wintergreen'] as const;

export const DRINK_FLAVORS = ['Blood Orange', 'Huckleberry Lemonade', 'Ginger Peach', 'Cranberry Lime'] as const;

export const COOKIE_FLAVORS = ['Brown Butter', 'Double Chocolate', 'Oatmeal Raisin', 'Snickerdoodle'] as const;

export const TINCTURE_LINES = ['Daily', 'Evening', 'Balanced', 'Calm', 'Focus'] as const;

export const BALM_LINES = ['Arnica', 'Eucalyptus', 'Lavender', 'Unscented', 'Peppermint'] as const;

export const AROMAS = [
  'citrus', 'pine', 'diesel', 'berry', 'earth', 'sweet cream', 'pepper', 'lemon zest',
  'tropical fruit', 'mint', 'floral', 'spice',
] as const;

export const FLOWER_NOTES = [
  'Grown indoors in small batches.',
  'Hand trimmed and slow cured.',
  'Dense, frosty buds.',
  'Grown under open sun, finished in a greenhouse.',
  'Cured for at least three weeks.',
] as const;

export const EXTRACT_NOTES = [
  'Made from fresh frozen flower.',
  'Single strain, small batch.',
  'Solventless, cold cured.',
  'Terpene rich and smooth.',
] as const;

export const EDIBLE_NOTES = [
  'Lab tested for potency and purity.',
  'Made in small batches.',
  'Consistent dose in every piece.',
  'Start low and go slow.',
] as const;

export const TINCTURE_NOTES = [
  'Lab tested for potency and purity.',
  'Dropper bottle with measured marks.',
  'Mild flavor, easy to dose.',
] as const;

export const TOPICAL_NOTES = [
  'For use on skin only.',
  'Light scent, absorbs fast.',
  'Made in small batches.',
] as const;
