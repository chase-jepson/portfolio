import { ATTRIBUTES, type Attribute, type Product, type Sku } from './types';

export const emptySku = (id: string): Sku => ({
  id, merchandiseSize: '', amount: '', unit: 'GRAMS', count: '1', customName: '', usesCustomName: false, labelPrinter: '', barcodes: [''],
  thc: '', cbd: '', flowerWeight: '', concentrateWeight: '', netWeight: '', netUnit: '', externalId: '', usesReferenceId: false,
  isHidden: false, menuTitle: '', description: '', price: '', tier: '', storePrices: {}, isActive: true,
});

export const noAttributes = Object.fromEntries(ATTRIBUTES.map((name) => [name, []])) as unknown as Record<Attribute, string[]>;

export const emptyProduct = (id: string): Product => ({
  id, name: '', brand: '', category: '', subcategory: '', classification: '', strain: '', attributes: noAttributes, isActive: true, updated: '',
  skus: [emptySku(`${id}-1`)],
});
