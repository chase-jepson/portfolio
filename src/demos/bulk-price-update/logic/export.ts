import type { Catalog, Product, Sku } from './catalog';
import { toAmount } from './money';
import { BASE, PRODUCT_ID, REFERENCE, SKU_ID, TIER, readPriceFile, storeColumn, type PriceFile } from './price-file';
import { toCsv } from './csv';

export type StatusFilter = 'active' | 'inactive' | 'all';

const cell = (price: number | string | null | undefined) => (typeof price === 'number' ? toAmount(price) : (price ?? ''));

const line = ({ stores }: Catalog, product: Product, sku: Sku) => [
  product.id, sku.id, product.brand, product.category, product.subcategory, sku.name, sku.amount, sku.uom, sku.status,
  sku.kind === 'regular' ? (product.tier ?? '') : '',
  product.tier && sku.kind === 'regular' ? '' : cell(sku.base),
  ...stores.map((store) => cell(sku.stores[store])),
];

const matches = (sku: Sku, filter: StatusFilter) => filter === 'all' || sku.status === filter;

export const countRows = ({ products }: Catalog, filter: StatusFilter) => products.flatMap(({ skus }) => skus).filter((sku) => matches(sku, filter)).length;

export function exportCsv(catalog: Catalog, filter: StatusFilter): string {
  const head = [PRODUCT_ID, SKU_ID, ...REFERENCE, TIER, BASE, ...catalog.stores.map(storeColumn)];
  return toCsv([head, ...catalog.products.flatMap((product) => product.skus.filter((sku) => matches(sku, filter)).map((sku) => line(catalog, product, sku)))]);
}

export const exportFile = (catalog: Catalog, name: string): PriceFile => readPriceFile({ name, text: exportCsv(catalog, 'all') });
