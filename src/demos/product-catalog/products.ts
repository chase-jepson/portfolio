import rows from './products.json';
import { emptySku, noAttributes } from './blank';
import type { Attribute, Product, Sku } from './types';

export { emptyProduct, emptySku, noAttributes } from './blank';

interface SkuRow {
  size: string;
  amount: number;
  unit: string;
  count?: number;
  kind?: string;
  price?: number;
  tier?: string;
  thc?: number;
  cbd?: number;
  flower?: number;
  concentrate?: number;
  stores?: Record<string, number>;
  isHidden?: boolean;
}

export const STORES = ['Wickerby - Ferry Lane', 'Wickerby - Lookout Road'] as const;
export const PRICE_TIERS = ['By the Gram'] as const;
const HAS_WEIGHT = /^[\d.]+ (g|mg)$/;
const BARCODE_START = 1_234_500_000;

const text = (value: number | undefined) => (value === undefined ? '' : String(value));

function toSku(row: SkuRow, id: string, barcode: number, description = ''): Sku {
  return {
    ...emptySku(id),
    kind: row.kind as Sku['kind'],
    merchandiseSize: HAS_WEIGHT.test(row.size) ? '' : row.size,
    amount: text(row.amount),
    unit: row.unit,
    count: text(row.count ?? 1),
    barcodes: [String(barcode).padStart(13, '0')],
    thc: text(row.thc),
    cbd: text(row.cbd),
    flowerWeight: text(row.flower),
    concentrateWeight: text(row.concentrate),
    isHidden: row.isHidden ?? false,
    description,
    price: row.price === undefined ? '' : row.price.toFixed(2),
    tier: row.tier ?? '',
    storePrices: Object.fromEntries(Object.entries(row.stores ?? {}).map(([store, price]) => [store, price.toFixed(2)])),
  };
}

export const products: readonly Product[] = rows.map((row, index) => ({
  id: row.id,
  name: row.name,
  brand: row.brand,
  category: row.category,
  subcategory: row.subcategory,
  classification: row.classification ?? '',
  strain: '',
  attributes: { ...noAttributes, ...(row.attributes as Partial<Record<Attribute, string[]>>) },
  isActive: !row.isOff,
  updated: row.updated,
  skus: (row.sizes as SkuRow[]).map((size, at) => toSku(size, `${row.id}-${at + 1}`, BARCODE_START + index * 10 + at, row.description)),
}));
