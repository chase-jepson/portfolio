import type { Product } from '../../product-catalog/types';
import { STORE_PRICES, storesWithPrices, type Version } from './columns';
import { fileColumns, inScope, type ExportState } from './state';

function cell(value: string) {
  const text = /^\s*[+=@-]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function exportTable(products: readonly Product[], state: ExportState, version: Version): string[][] {
  const chosen = inScope(products, state.scope);
  const stores = storesWithPrices(chosen);
  const columns = fileColumns(state, version);
  const head = columns.flatMap((column) => (column.id === STORE_PRICES ? stores : [column[version]!]));
  const rows = chosen.flatMap((product) =>
    product.skus.map((sku) => columns.flatMap((column) => (column.id === STORE_PRICES ? stores.map((store) => sku.storePrices[store] ?? '') : [column.read(product, sku)]))),
  );
  return [head, ...rows];
}

export const toCsv = (table: readonly (readonly string[])[]) => table.map((row) => row.map(cell).join(',')).join('\r\n');

export function download(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
