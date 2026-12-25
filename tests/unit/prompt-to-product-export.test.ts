import { expect, test } from 'vitest';
import { products } from '../../src/demos/product-catalog/products';
import { FEATURES } from '../../src/demos/prompt-to-product/copy';
import { COLUMNS, isKept, LOCKED, PRICE_UPDATE } from '../../src/demos/prompt-to-product/export/columns';
import { exportTable, toCsv } from '../../src/demos/prompt-to-product/export/csv';
import { choosePreset, countRows, fileColumns, fileName, setColumns, startExport } from '../../src/demos/prompt-to-product/export/state';

const labels = (version: 'first' | 'shipped', group: 'product' | 'sku') => COLUMNS[version].filter((column) => column.group === group).map((column) => column[version]);
const idOf = (label: string) => COLUMNS.first.find((column) => column.first === label)!.id;

test('both windows have the columns of the originals', () => {
  expect([labels('first', 'product').length, labels('first', 'sku').length]).toEqual([18, 27]);
  expect([labels('shipped', 'product').length, labels('shipped', 'sku').length]).toEqual([19, 27]);
  expect(labels('shipped', 'product')).toEqual([
    'ImportProductReferenceId', 'TreezProductId', 'Product Name', 'Brand', 'Product Category', 'Product Subcategory', 'Product Status', 'Classification',
    'Strain', 'Extraction Method', 'Last Updated', 'Effects', 'Flavor', 'Aroma', 'General', 'Internal Tags', 'Ingredients', 'Price Tier ID', 'Price Tier Name',
  ]);
  expect(labels('shipped', 'sku').slice(0, 3)).toEqual(['ImportVariantReferenceId', 'TreezVariantId', 'SKU Name']);
  expect(labels('shipped', 'sku').slice(-2)).toEqual(['Base Price', 'Store Custom Prices']);
});

test('the count of kept column names in the copy is the real one', () => {
  const kept = COLUMNS.first.filter(isKept);
  expect([kept.length, COLUMNS.first.length]).toEqual([43, 45]);
  expect(COLUMNS.first.filter((column) => !isKept(column)).map(({ first }) => first)).toEqual(['Product Last Updated At', 'Variant Last Updated At']);
  expect(FEATURES[0]!.sides.shipped.text).toContain(`${kept.length} of my ${COLUMNS.first.length} column names`);
});

test('"Price Update" checks its 13 columns, the two locked ones among them', () => {
  const state = choosePreset(startExport, 'price');
  expect(state.columns).toHaveLength(13);
  expect(fileColumns(state, 'first')).toHaveLength(13);
  const shipped = choosePreset(state, 'price', 'shipped');
  expect(fileColumns(shipped, 'shipped').map((column) => column.shipped)).toEqual([
    'TreezProductId', 'Brand', 'Product Category', 'Product Subcategory', 'Price Tier Name', 'TreezVariantId',
    'SKU Name', 'Amount', 'UoM', 'SKU Status', 'Base Price', 'Store Custom Prices',
  ]);
  expect(choosePreset(shipped, 'custom', 'shipped')).toEqual({ ...shipped, preset: 'custom' });
  expect(LOCKED.every((id) => PRICE_UPDATE.includes(id))).toBe(true);
});

test('a change to any box turns the preset into "Custom", and both versions see it', () => {
  const state = setColumns(startExport, [idOf('Brand')], false);
  expect(state.preset).toBe('custom');
  expect(fileColumns(state, 'first').map(({ id }) => id)).not.toContain('brand');
  expect(fileColumns(state, 'shipped').map(({ id }) => id)).not.toContain('brand');
  expect(startExport.columns).toContain('brand');
});

test('the locked columns stay, also when a heading clears its whole list', () => {
  expect(setColumns(startExport, LOCKED, false)).toBe(startExport);
  const ids = COLUMNS.shipped.filter(({ group }) => group === 'product').map(({ id }) => id);
  const state = setColumns(startExport, ids, false);
  expect(fileColumns(state, 'shipped').filter(({ group }) => group === 'product').map(({ id }) => id)).toEqual(['treezProductId']);
});

test('choosing a preset again brings its columns back', () => {
  const state = choosePreset(setColumns(startExport, ['brand'], false), 'full');
  expect([state.preset, state.columns]).toEqual(['full', startExport.columns]);
});

test('the file name says what is inside', () => {
  const price = { ...choosePreset(startExport, 'price'), scope: 'inactive' as const };
  expect(fileName(startExport, 'first', '2027-01-15T16:04')).toBe('full_active_wickerby_catalog_export_2027-01-15-16-04.csv');
  expect(fileName(price, 'first', '2027-01-15T08:32')).toBe('price_inactive_wickerby_catalog_export_2027-01-15-08-32.csv');
  expect(fileName(price, 'shipped', '2027-01-15T08:32')).toBe('price_inactive_wickerby_catalog_export_2027_01_15_08_32.csv');
});

test('the row counts add up, and the file has that many rows', () => {
  const [active, inactive, all] = (['active', 'inactive', 'all'] as const).map((scope) => countRows(products, scope));
  expect(active! + inactive!).toBe(all);
  expect(exportTable(products, { ...startExport, scope: 'inactive' }, 'shipped')).toHaveLength(inactive! + 1);
});

test('each store with its own prices becomes a column, and an unset price stays empty', () => {
  const table = exportTable(products, choosePreset(startExport, 'price', 'shipped'), 'shipped');
  const [head, ...rows] = table;
  expect(head).not.toContain('Store Custom Prices');
  const store = head!.indexOf('Wickerby - Lookout Road');
  const name = head!.indexOf('SKU Name');
  expect(rows.find((row) => row[name]?.startsWith('Harbor Fog') && row[store] !== '')?.[store]).toBe('48.00');
  expect(rows.find((row) => row[name]?.startsWith('Lemon Static'))?.[store]).toBe('');
});

test('a value with a comma or a quote survives the trip into a spreadsheet', () => {
  expect(toCsv([['a,b', 'say "hi"', 'plain']])).toBe('"a,b","say ""hi""",plain');
});

test('text from the drawer stays in one cell and cannot start a formula', () => {
  expect(toCsv([['=1+1', ' +2', 'a\rb']])).toBe(`'=1+1,' +2,"a\rb"`);
});
