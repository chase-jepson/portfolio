export const ATTRIBUTES = ['Aroma', 'Effects', 'Flavor', 'General', 'Ingredients', 'Internal Tags'] as const;
export type Attribute = (typeof ATTRIBUTES)[number];

export const UNITS = ['GRAMS', 'MILLIGRAMS', 'EACH'] as const;

export interface Sku {
  id: string;
  kind?: 'Sample' | 'Promo';
  merchandiseSize: string;
  amount: string;
  unit: string;
  count: string;
  customName: string;
  usesCustomName: boolean;
  labelPrinter: string;
  barcodes: readonly string[];
  thc: string;
  cbd: string;
  flowerWeight: string;
  concentrateWeight: string;
  netWeight: string;
  netUnit: string;
  externalId: string;
  usesReferenceId: boolean;
  isHidden: boolean;
  menuTitle: string;
  description: string;
  price: string;
  tier: string;
  storePrices: Readonly<Record<string, string>>;
  isActive: boolean;
}

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: string;
  subcategory: string;
  classification: string;
  strain: string;
  attributes: Readonly<Record<Attribute, readonly string[]>>;
  isActive: boolean;
  updated: string;
  skus: readonly Sku[];
}
