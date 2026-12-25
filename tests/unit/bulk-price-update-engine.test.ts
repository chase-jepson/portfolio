import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { CATALOG } from '../../src/demos/bulk-price-update/data/catalog';
import { playPastImports } from '../../src/demos/bulk-price-update/data/past-imports';
import { SAMPLE, fixSample } from '../../src/demos/bulk-price-update/data/sample';
import { applyImport, type PriceChange } from '../../src/demos/bulk-price-update/logic/apply';
import { priceOf, setPrices, setTierActive } from '../../src/demos/bulk-price-update/logic/catalog';
import { parseCsv, toCsv } from '../../src/demos/bulk-price-update/logic/csv';
import { countRows, exportCsv } from '../../src/demos/bulk-price-update/logic/export';
import { checkChosenFile, checkUploadedFile } from '../../src/demos/bulk-price-update/logic/file-check';
import { showPrice, toCents } from '../../src/demos/bulk-price-update/logic/money';
import { failureNote } from '../../src/demos/bulk-price-update/logic/imports';
import { readPriceFile, setCell, showSize, writePriceFile, type PriceFile } from '../../src/demos/bulk-price-update/logic/price-file';
import { checkRows, failingRows } from '../../src/demos/bulk-price-update/logic/row-check';
import { countGroups, undoGroup, undoImport, undoSummary } from '../../src/demos/bulk-price-update/logic/undo';
import expected from '../fixtures/bulk-price-update/expected-results.json';

const fixture = (name: string) => readFileSync(new URL(`../fixtures/bulk-price-update/${name}`, import.meta.url), 'utf8');
const { stores } = CATALOG;
const sample = readPriceFile(SAMPLE);
const fixed = readPriceFile({ name: SAMPLE.name, text: fixture('january-prices-fixed.csv') });
const HEAD = sample.columns.join(',');

const chosen = (text: string, name = 'prices.csv', size = text.length) => checkChosenFile({ name, size, text }, stores);

function oneRow(skuId: string, cells: Record<string, string>): PriceFile {
  const all = readPriceFile({ name: 'one.csv', text: exportCsv(CATALOG, 'all') });
  const row = all.rows.find((each) => each.cells.TreezVariantId === skuId)!;
  return Object.entries(cells).reduce<PriceFile>((file, [column, value]) => setCell(file, row.key, column, value), { ...all, rows: [row] });
}
const messagesFor = (skuId: string, cells: Record<string, string>) => checkRows(oneRow(skuId, cells), stores).map(({ message }) => message);
const importMessage = (skuId: string, cells: Record<string, string>) => applyImport(CATALOG, oneRow(skuId, cells)).rows[0]!.message;

function nextDay(catalog: typeof CATALOG) {
  const edited = setPrices(catalog, [
    { productId: 'PRD-1001', skuId: 'SKU-2001', value: 3100 },
    { productId: 'PRD-1007', skuId: 'SKU-2017', store: 'Lookout Road', value: 3700 },
  ]);
  return setTierActive(edited, 'Summer Special', false);
}

describe('the file check on the sample', () => {
  test('finds the 7 rows and their exact messages', () => {
    const problems = checkRows(sample, stores);
    const { rowsChecked, rowsNeedingAttention, rows } = expected.step1FileCheck;
    expect(sample.rows).toHaveLength(rowsChecked);
    expect(failingRows(problems).size).toBe(rowsNeedingAttention);
    expect(problems.map(({ row, message }) => ({ row, message }))).toEqual(rows.map(({ row, errors }) => ({ row, message: errors[0] })));
  });

  test('passes the corrected file, and "Fix all" makes the same file', () => {
    expect(checkRows(fixed, stores)).toEqual([]);
    expect(writePriceFile(fixSample(sample))).toBe(fixture('january-prices-fixed.csv'));
  });

  test('"Fix all" keeps the visitor\'s own edits', () => {
    const row = sample.rows[7]!;
    const mine = setCell(sample, row.key, 'Base Price', '23.50');
    expect(fixSample(mine).rows.find(({ key }) => key === row.key)!.cells['Base Price']).toBe('23.50');
  });
});

describe('the import of the corrected sample', () => {
  const result = applyImport(CATALOG, fixed);

  test('37 rows work, and 2 say why they did not', () => {
    const { failedRows, totalRecords, rowsThatChangedNothing } = expected.step3Import;
    expect(result.rows).toHaveLength(totalRecords);
    expect(result.rows.filter(({ message }) => message).map(({ row, message }) => ({ row, message }))).toEqual(failedRows.map(({ row, message }) => ({ row, message })));
    const changed = new Set(result.changes.flatMap(({ rows }) => rows));
    const unchanged = result.rows.filter(({ row, message }) => !message && !changed.has(row)).map(({ row }) => row);
    expect(unchanged).toEqual(rowsThatChangedNothing.filter((row) => !failedRows.some((failed) => failed.row === row)));
  });

  test('tells a row that changed in part from a row that kept its prices', () => {
    expect(result.rows.filter(({ applied }) => applied).map(({ row, applied }) => [row, applied])).toEqual([[29, ['Base Price', 'Lookout Road']]]);
    expect(result.changes.filter(({ rows }) => rows.includes(29))).toHaveLength(2);
    expect(result.changes.filter(({ rows }) => rows.includes(15))).toEqual([]);
    expect(failureNote({ rows: result.rows, processed: result.rows.length })).toEqual({
      title: '1 row failed, 1 partly applied',
      text: 'The failed row kept its prices. Row 29 changed: Base Price, Lookout Road.',
    });
  });

  test('changes the 25 prices from the research, in the same order', () => {
    const show = (change: PriceChange) => ({
      rows: change.rows,
      product: change.product,
      sku: change.sku,
      priceType: change.store ? `Store price: ${change.store}` : change.type,
      beforeImport: showPrice(change.before),
      imported: showPrice(change.imported),
    });
    const rows = expected.priceChangeRows.map(({ rows, product, sku, priceType, beforeImport, imported }) => ({ rows, product, sku, priceType, beforeImport, imported }));
    expect(result.changes.map(show)).toEqual(rows);
    expect(result.changes.filter(({ type }) => type === 'Product tier')).toHaveLength(expected.step3Import.priceChanges['Product tier']);
  });

  test('an undo on the same day puts everything back', () => {
    const { catalog, outcomes } = undoImport(result.catalog, result.changes);
    expect(catalog).toEqual(CATALOG);
    expect(undoSummary(Object.values(outcomes))).toBe(expected.withoutLaterEdits.statusMessage);
  });

  test('after the next day, 22 go back and 3 stay, each for its own reason', () => {
    const later = nextDay(result.catalog);
    const groups = result.changes.map((change) => undoGroup(later, change));
    expect(countGroups(groups)).toEqual({ reverts: 22, changed: 2, 'tier-gone': 1 });
    const { catalog, outcomes } = undoImport(later, result.changes);
    expect(undoSummary(Object.values(outcomes))).toBe(expected.step6AfterUndo.statusMessage);
    expect(result.changes.map((change) => showPrice(priceOf(later, change)))).toEqual(expected.priceChangeRows.map(({ nowBeforeUndo }) => nowBeforeUndo));
    expect(result.changes.map((change) => showPrice(priceOf(catalog, change)))).toEqual(expected.priceChangeRows.map(({ nowAfterUndo }) => nowAfterUndo));
  });

  test('never changes the catalog it was given', () => {
    const before = structuredClone(CATALOG);
    applyImport(CATALOG, fixed);
    expect(CATALOG).toEqual(before);
  });
});

describe('choosing a file', () => {
  const row = 'PRD-1001,SKU-2001,,,,,,,,,31.00,,,';
  test.each([
    ['a good file', `${HEAD}\n${row}\n`, undefined],
    ['an empty file', '', 'The file is empty.'],
    ['semicolons', HEAD.replaceAll(',', ';'), 'The file is not comma-separated. Save it as CSV (comma delimited) and choose it again.'],
    ['semicolons between quoted headers', '"TreezProductId";"TreezVariantId";"Base Price"\n"PRD-1001";"SKU-2001";"31"\n', 'The file is not comma-separated. Save it as CSV (comma delimited) and choose it again.'],
    ['a missing ID column', HEAD.replace('TreezVariantId,', ''), 'The file is missing required columns: TreezVariantId.'],
    ['no price columns', 'TreezProductId,TreezVariantId,Brand\nPRD-1001,SKU-2001,x\n', 'The file has no price columns, so there is nothing to import.'],
    ['the same column twice', `${HEAD},Base Price\n${row}\n`, 'The file has more than one Base Price column.'],
    ['headers only', `${HEAD}\n,,,\n`, 'The file has no rows below the column headers.'],
    ['a store that does not exist', `${HEAD.replace('Lookout Road', 'Lookout Rd')}\n${row}\n`, "The file has price columns for stores this organization doesn't have: Lookout Rd - Price. Export a fresh file and copy your changes into it."],
  ])('%s', (_, text, message) => {
    expect(chosen(text)).toBe(message);
  });

  test('rejects extra cells before an unquoted comma can truncate a price', () => {
    const head = 'TreezProductId,TreezVariantId,Base Price';
    const text = `${head}\nPRD-1001,SKU-2001,1,200.00\n`;
    const message = 'I found extra cells in row 1. Check for stray commas.';
    expect.soft(chosen(text)).toBe(message);
    expect(() => readPriceFile({ name: 'prices.csv', text })).toThrow(message);
  });

  test('checks later rows for extra cells, including empty ones', () => {
    const text = 'TreezProductId,TreezVariantId,SKU Name,Base Price\nPRD-1001,SKU-2001,"Small, regular"\nPRD-1001,SKU-2002,,,\n';
    expect(chosen(text)).toBe('I found extra cells in row 2. Check for stray commas.');
  });

  const three = 'TreezProductId,TreezVariantId,Base Price,SKU Name\n';
  test.each([
    ['never closed', `${three}PRD-1001,SKU-2001,32,"test\nPRD-1001,SKU-2002,57,other\n`, 'The quotation mark in row 1 is never closed properly. Fix that row, then choose the file again.'],
    ['closed by the quote of a later row', `${three}PRD-1001,SKU-2001,32,fine\nPRD-1001,SKU-2002,57,"test\nPRD-1002,SKU-2003,20,"other"\n`, 'The quotation mark in row 2 is never closed properly. Fix that row, then choose the file again.'],
    ['in the headers', 'TreezProductId,"TreezVariantId,Base Price\nPRD-1001,SKU-2001,32\n', 'A quotation mark in the column headers is never closed properly. Fix the headers, then choose the file again.'],
  ])('refuses a quote that is %s, before it can swallow a row', (_, text, message) => {
    expect(chosen(text)).toBe(message);
    expect(() => readPriceFile({ name: 'prices.csv', text })).toThrow(message);
  });

  test('accepts a closed quote with a line break in it, or a space after it', () => {
    expect(chosen(`${three}PRD-1001,SKU-2001,32,"two\nlines" \nPRD-1001,SKU-2002,57,"say ""hi"""`)).toBeUndefined();
  });

  test('the wrong kind of file, and one that is too large', () => {
    expect(chosen('', 'january-prices.xlsx')).toBe('File type .xlsx is not allowed');
    expect(chosen(`${HEAD}\n${row}\n`, 'prices.csv', 100 * 1024 * 1024 + 1)).toBe('File is too large (max 100 MB)');
  });

  test('the server refuses a new column and an unusual encoding', () => {
    expect(checkUploadedFile({ columns: [...sample.columns, 'Notes'] })).toBe('CSV column header(s) "Notes" do not map to a known schema property');
    expect(checkUploadedFile({ columns: sample.columns, isUtf16: true })).toContain('UTF-16');
    expect(checkUploadedFile(sample)).toBeUndefined();
  });
});

describe('the row check', () => {
  test.each(['$24.00', '1,000.00', '-5', '10.555', '1e2', '.5'])('refuses the base price %s', (value) => {
    expect(messagesFor('SKU-2001', { 'Base Price': value })).toEqual([expect.stringContaining('Base Price must be an amount')]);
  });
  test.each(['36.555', '-5', '1e2', '.5'])('refuses the store price %s', (value) => {
    expect(messagesFor('SKU-2001', { 'Weir Street - Price': value })).toEqual([expect.stringContaining(`"${value}" is not a valid price for store "Weir Street"`)]);
  });
  test('leaves blanks, NULL, DELETE, zeros at the end, and tier names alone', () => {
    expect(messagesFor('SKU-2001', { 'Base Price': 'NULL', 'Ferry Lane - Price': 'delete', 'Weir Street - Price': '12.500', 'Lookout Road - Price': 'Two for Eigthy' })).toEqual([]);
    expect(toCents('12.500')).toBe(1250);
    expect(toCents('0')).toBe(0);
  });
  test('refuses a letter in an ID, a blank ID, and taking a tier away', () => {
    expect(messagesFor('SKU-2004', { TreezVariantId: 'SKU-20l4' })).toEqual(['TreezVariantId must be a valid ID. Copy it from a pricing export.']);
    expect(messagesFor('SKU-2004', { TreezVariantId: '' })).toEqual(['treezVariantId must be string']);
    expect(messagesFor('SKU-2005', { 'Price Tier Name': 'Delete' })).toEqual(["Removing a product's price tier is not supported by import. Change it on the product instead."]);
  });
  test('lists five other copies of a row, and counts the rest', () => {
    const row = oneRow('SKU-2001', {});
    const many = { ...row, rows: Array.from({ length: 8 }, (_, key) => ({ ...row.rows[0]!, key })) };
    expect(checkRows(many, stores)[0]!.message).toBe('TreezVariantId "SKU-2001" is duplicated in this file (also on row(s) 2, 3, 4, 5, 6 and 2 more)');
  });
});

describe('what only the import can find', () => {
  test.each([
    ['an unknown size', 'SKU-2001', { TreezVariantId: 'SKU-9999' }, 'Variant not found'],
    ['an unknown product', 'SKU-2001', { TreezProductId: 'PRD-9999' }, 'Product not found'],
    ['a size of another product', 'SKU-2001', { TreezProductId: 'PRD-1002' }, 'Variant does not belong to the given product'],
    ['a tier that is off', 'SKU-2001', { 'Price Tier Name': 'Old Clearance' }, 'Unchanged: Base Price. Failed: Price Tier (price tier "Old Clearance" is inactive).'],
    ['a packaged tier on loose flower', 'SKU-2020', { 'Price Tier Name': 'Everyday Flower' }, 'Failed: Price Tier (Only Bulk Weight price tiers can be used for bulk products).'],
    ['a loose tier on a packaged product', 'SKU-2001', { 'Price Tier Name': 'Glass Jar' }, 'Unchanged: Base Price. Failed: Price Tier (Bulk Weight price tiers can only be used for bulk products).'],
    ['a store price on a sample', 'SKU-2012', { 'Lookout Road - Price': '1.00' }, 'Unchanged: Base Price. Failed: Lookout Road (store prices do not apply to promo, sample or display SKUs).'],
    ['money in a store cell', 'SKU-2001', { 'Ferry Lane - Price': '$15.00' }, 'Unchanged: Base Price. Failed: Ferry Lane (price tier "$15.00" not found).'],
  ])('%s', (_, skuId, cells, message) => {
    expect(importMessage(skuId, cells)).toBe(message);
  });

  test.each([
    ['SKU-9999', 'Variant not found'],
    ['SKU-2005', 'Variant does not belong to the given product'],
  ])('an unresolved row for %s cannot reserve a tier and block another size', (sku, message) => {
    const text = `TreezProductId,TreezVariantId,Price Tier Name,Base Price\nPRD-1001,${sku},Everyday Flower,\nPRD-1001,SKU-2001,,32\n`;
    const file = readPriceFile({ name: 'prices.csv', text });
    expect(checkRows(file, stores)).toEqual([]);
    const result = applyImport(CATALOG, file);
    expect(result.rows.map((row) => row.message)).toEqual([message, undefined]);
    expect(result.changes).toMatchObject([{ type: 'SKU base price', rows: [2], skuId: 'SKU-2001' }]);
    expect(priceOf(result.catalog, { productId: 'PRD-1001', skuId: 'SKU-2001' })).toBe(3200);
  });

  test('DELETE clears a store price, and a blank keeps it', () => {
    const cleared = applyImport(CATALOG, oneRow('SKU-2009', { 'Lookout Road - Price': 'DELETE' }));
    expect(cleared.changes).toMatchObject([{ type: 'Store price', store: 'Lookout Road', before: 4000, imported: null }]);
    expect(applyImport(CATALOG, oneRow('SKU-2009', { 'Lookout Road - Price': '' })).changes).toEqual([]);
  });

  test('an unedited export changes nothing and fails nowhere', () => {
    const again = applyImport(CATALOG, readPriceFile({ name: 'x.csv', text: exportCsv(CATALOG, 'all') }));
    expect(again.changes).toEqual([]);
    expect(again.rows.filter(({ message }) => message)).toEqual([]);
  });
});

describe('the note over the import results', () => {
  const row = (at: number, applied?: string[]) => ({ row: at, cells: {}, message: 'Failed: Base Price.', applied });
  const noteOf = (...rows: ReturnType<typeof row>[]) => failureNote({ rows, processed: rows.length });

  test('says that prices stayed only when every flagged row failed', () => {
    expect(noteOf()).toBeUndefined();
    expect(noteOf(row(1))).toEqual({ title: '1 row failed', text: 'Its prices were not changed.' });
    expect(noteOf(row(1), row(2))).toEqual({ title: '2 rows failed', text: 'Their prices were not changed.' });
  });

  test('names the prices of the first three rows that changed in part, and counts the rest', () => {
    expect(noteOf(row(4, ['Price Tier']))).toEqual({ title: '1 row partly applied', text: 'Row 4 changed: Price Tier.' });
    const many = noteOf(...[1, 2, 3, 4, 5].map((at) => row(at, ['Base Price'])));
    expect(many).toEqual({ title: '5 rows partly applied', text: 'Row 1 changed: Base Price. Row 2 changed: Base Price. Row 3 changed: Base Price. 2 more rows changed in part.' });
  });
});

describe('the older imports', () => {
  const { catalog, imports } = playPastImports(CATALOG);
  test('end on the prices that the visitor starts with', () => {
    expect(catalog).toEqual(CATALOG);
  });
  test('have rows, changes, and every kind of ending', () => {
    expect(imports.map(({ fileName, status }) => [fileName, status])).toEqual([
      ['winter-menu-refresh.csv', 'Completed'],
      ['lookout-road-weekend.csv', 'Undone'],
      ['tier-cleanup.csv', 'Completed with Errors'],
      ['export-reupload-no-edits.csv', 'Completed'],
      ['holiday-prices.csv', 'Completed'],
    ]);
    expect(imports.map(({ rows, changes }) => [rows.length, changes.length, rows.filter(({ message }) => message).length])).toEqual([[39, 8, 0], [8, 8, 0], [39, 2, 3], [39, 0, 0], [39, 6, 0]]);
    expect(imports[1]!.details).toBe('Reverted 8 price changes.');
  });
});

describe('files', () => {
  test('a CSV survives quotes, commas, and line breaks', () => {
    const rows = [['a', 'b, c'], ['say "hi"', 'two\nlines']];
    expect(parseCsv(toCsv(rows))).toEqual({ rows });
    expect(parseCsv('\uFEFFa,b\r\n1,2')).toEqual({ rows: [['a', 'b'], ['1', '2']] });
    expect(parseCsv('a,"b"\r1,2\r'), 'old Mac line ends').toEqual({ rows: [['a', 'b'], ['1', '2']] });
    expect(parseCsv('6" pipes,x\n8",y'), 'bare inch marks').toEqual({ rows: [['6" pipes', 'x'], ['8"', 'y']] });
  });
  test('counts and sizes', () => {
    expect([countRows(CATALOG, 'active'), countRows(CATALOG, 'inactive'), countRows(CATALOG, 'all')]).toEqual([38, 1, 39]);
    expect([showSize(4386), showSize(1_363_149), showSize(20)]).toEqual(['4 KB', '1.3 MB', '1 KB']);
  });
});
