export type StoreId = 'ferry-lane' | 'lookout-road';
export type Weekday = 'Friday' | 'Saturday';
export type Group = 'senior' | 'veteran' | 'team';

export interface Store {
  id: StoreId;
  name: string;
  state: string;
  place: string;
  taxIsInPrice: boolean;
  taxPercent: Record<TaxKind, number>;
  allowsDelivery: boolean;
  deliveryMinimum: number;
}
export type TaxKind = 'cannabis' | 'merch';

export const STORES: Record<StoreId, Store> = {
  'ferry-lane': {
    id: 'ferry-lane',
    name: 'Ferry Lane',
    state: 'Marisol',
    place: 'on the coast',
    taxIsInPrice: false,
    taxPercent: { cannabis: 20, merch: 8 },
    allowsDelivery: true,
    deliveryMinimum: 5000,
  },
  'lookout-road': {
    id: 'lookout-road',
    name: 'Lookout Road',
    state: 'Elkmoor',
    place: 'in the mountains',
    taxIsInPrice: true,
    taxPercent: { cannabis: 15, merch: 6 },
    allowsDelivery: false,
    deliveryMinimum: 0,
  },
};
export const STORE_IDS = Object.keys(STORES) as StoreId[];
export const otherStore = (id: StoreId): StoreId => (id === 'ferry-lane' ? 'lookout-road' : 'ferry-lane');

export interface Item {
  name: string;
  size: string;
  short: string;
  price: number;
  tax: TaxKind;
  isSealedFlower?: true;
  isGummyPack?: true;
  isMedicalOnly?: true;
  isByWeight?: true;
  notSoldAt?: StoreId;
}

const items = {
  smalls: { name: 'Little Drum Smalls', size: '14 g', short: 'the smalls', price: 6000, tax: 'cannabis', isSealedFlower: true },
  preroll: { name: 'Wickerby House Pre-Roll', size: '1 g', short: 'the pre-rolls', price: 1000, tax: 'cannabis' },
  papers: { name: 'Rolling Papers', size: '', short: 'the papers', price: 300, tax: 'merch' },
  balm: { name: 'Slow Tide Balm', size: '250 mg', short: 'the balm', price: 2800, tax: 'cannabis' },
  capsules: { name: 'Quiet Hour Capsules', size: '100 mg', short: 'the capsules', price: 2400, tax: 'cannabis' },
  haze: { name: 'Open Jar Haze', size: '', short: 'the flower', price: 900, tax: 'cannabis', isByWeight: true, notSoldAt: 'ferry-lane' },
  lighter: { name: 'Lighter', size: '', short: 'the lighter', price: 200, tax: 'merch' },
  fox: { name: 'Gravel Fox', size: '3.5 g', short: 'the jar', price: 5000, tax: 'cannabis', isSealedFlower: true },
  rosin: { name: 'First Press Rosin', size: '1 g', short: 'the rosin', price: 6000, tax: 'cannabis', notSoldAt: 'lookout-road' },
  cherry: { name: 'Sour Cherry Gummies', size: '100 mg', short: 'the gummies', price: 1800, tax: 'cannabis', isGummyPack: true },
  peach: { name: 'Peach Fizz Gummies', size: '100 mg', short: 'the gummies', price: 1800, tax: 'cannabis', isGummyPack: true },
  soda: { name: 'Ginger Spark Soda', size: '10 mg', short: 'the sodas', price: 600, tax: 'cannabis' },
  softgels: { name: 'Daylight Softgels', size: '1,000 mg', short: 'the softgels', price: 7000, tax: 'cannabis', isMedicalOnly: true, notSoldAt: 'ferry-lane' },
  drops: { name: 'Rest Stop Drops', size: '300 mg', short: 'the drops', price: 4200, tax: 'cannabis' },
  fog: { name: 'Harbor Fog', size: '1 g', short: 'the cartridge', price: 4500, tax: 'cannabis' },
  battery: { name: '510 Battery', size: '', short: 'the battery', price: 1500, tax: 'merch' },
  porch: { name: 'Velvet Porch', size: '7 g', short: 'the jar', price: 5000, tax: 'cannabis', isSealedFlower: true },
  tote: { name: 'Canvas Tote', size: '', short: 'the tote', price: 2400, tax: 'merch' },
} satisfies Record<string, Item>;

export type ItemId = keyof typeof items;
export const ITEMS: Record<ItemId, Item> = items;

export const JAR_STEPS = [
  { from: 1, perGram: 900 },
  { from: 3.5, perGram: 800 },
  { from: 7, perGram: 700 },
  { from: 14, perGram: 600 },
  { from: 28, perGram: 500 },
];

export interface PercentDiscount {
  id: string;
  name: string;
  percent: number;
  groups?: Group[];
  isFirstVisit?: true;
  weekday?: Weekday;
  isOnlySealedFlower?: true;
}

export const PERCENT_DISCOUNTS: PercentDiscount[] = [
  { id: 'thank-you-10', name: 'Thank You 10%', percent: 10, groups: ['senior', 'veteran'] },
  { id: 'team-25', name: 'Team 25%', percent: 25, groups: ['team'] },
  { id: 'welcome-15', name: 'Welcome 15%', percent: 15, isFirstVisit: true },
  { id: 'flower-friday-20', name: 'Flower Friday 20%', percent: 20, weekday: 'Friday', isOnlySealedFlower: true },
];
export const GUMMY_PAIR = { id: 'gummy-pair', name: 'Gummy Pair', price: 3000 };
export const REWARD = { id: 'reward', name: '$10 reward', amount: 1000 };
export const COUPON = { id: 'coupon', name: 'Market coupon', amount: 500, minimum: 3000 };
