import { looksNumeric, toCents } from './money';
import { BASE, PRODUCT_ID, SKU_ID, TIER, cellOf, isBlank, isDelete, storeColumn, type FileRow, type PriceFile } from './price-file';

export type RowRule = 'id' | 'tier-removal' | 'base-price' | 'store-price' | 'duplicate' | 'tier-conflict';

export interface RowProblem {
  readonly key: number;
  readonly row: number;
  readonly column: string;
  readonly rule: RowRule;
  readonly message: string;
  readonly rows: readonly number[];
  readonly mistake: string;
}

const MOST_ROWS = 5;
const PLAIN_RULE = 'from 0 to 999999.99 with at most 2 decimal places, written with digits only (for example 19.99)';
const ID_RULES = [
  { column: PRODUCT_ID, pattern: /^PRD-\d{4}$/i, blank: 'treezProductId must be string' },
  { column: SKU_ID, pattern: /^SKU-\d{4}$/i, blank: 'treezVariantId must be string' },
];

type Found = Pick<RowProblem, 'column' | 'rule' | 'message'> & Partial<Pick<RowProblem, 'rows' | 'mistake'>>;

function groupRows(rows: readonly FileRow[], column: string): Map<string, number[]> {
  const groups = new Map<string, number[]>();
  rows.forEach((row, at) => {
    const id = cellOf(row, column).toUpperCase();
    if (id) groups.set(id, [...(groups.get(id) ?? []), at + 1]);
  });
  return groups;
}

function tierConflicts({ rows }: PriceFile): Map<string, { rows: number[]; tiers: string[] }> {
  const conflicts = [...groupRows(rows, PRODUCT_ID)].flatMap(([id, numbers]) => {
    const names = numbers.map((number) => cellOf(rows[number - 1]!, TIER)).filter((name) => !isBlank(name) && !isDelete(name));
    const tiers = names.filter((name, at) => names.findIndex((each) => each.toLowerCase() === name.toLowerCase()) === at);
    return tiers.length > 1 ? [[id, { rows: numbers, tiers: tiers.toSorted() }] as const] : [];
  });
  return new Map(conflicts);
}

function checkIds(row: FileRow): Found[] {
  return ID_RULES.flatMap(({ column, pattern, blank }) => {
    const id = cellOf(row, column);
    if (pattern.test(id)) return [];
    return [{ column, rule: 'id' as const, message: id ? `${column} must be a valid ID. Copy it from a pricing export.` : blank }];
  });
}

function checkPrices(row: FileRow, stores: readonly string[]): Found[] {
  const base = cellOf(row, BASE);
  const found: Found[] = [];
  if (isDelete(cellOf(row, TIER))) found.push({ column: TIER, rule: 'tier-removal', message: "Removing a product's price tier is not supported by import. Change it on the product instead." });
  if (!isBlank(base) && toCents(base) === undefined) found.push({ column: BASE, rule: 'base-price', message: `Base Price must be an amount ${PLAIN_RULE}.` });
  for (const store of stores) {
    const cell = cellOf(row, storeColumn(store));
    if (!looksNumeric(cell) || toCents(cell) !== undefined) continue;
    const message = `"${cell}" is not a valid price for store "${store}". Enter an amount ${PLAIN_RULE}, or a price tier name.`;
    found.push({ column: storeColumn(store), rule: 'store-price', message });
  }
  return found;
}

function duplicateOf(row: number, id: string, rows: readonly number[]): Found {
  const others = rows.filter((each) => each !== row);
  const more = others.length > MOST_ROWS ? ` and ${others.length - MOST_ROWS} more` : '';
  return { column: SKU_ID, rule: 'duplicate', rows, mistake: id.toUpperCase(), message: `TreezVariantId "${id}" is duplicated in this file (also on row(s) ${others.slice(0, MOST_ROWS).join(', ')}${more})` };
}

export function checkRows(file: PriceFile, stores: readonly string[]): RowProblem[] {
  const sizes = groupRows(file.rows, SKU_ID);
  const conflicts = tierConflicts(file);
  return file.rows.flatMap((row, at) => {
    const number = at + 1;
    const skuId = cellOf(row, SKU_ID);
    const productId = cellOf(row, PRODUCT_ID);
    const copies = sizes.get(skuId.toUpperCase()) ?? [];
    const conflict = conflicts.get(productId.toUpperCase());
    const found = [...checkIds(row), ...checkPrices(row, stores)];
    if (copies.length > 1) found.push(duplicateOf(number, skuId, copies));
    if (conflict) {
      const names = conflict.tiers.map((tier) => `"${tier}"`).join(', ');
      found.push({ column: TIER, rule: 'tier-conflict', rows: conflict.rows, mistake: productId.toUpperCase(), message: `Price Tier Name conflicts across rows sharing TreezProductId "${productId}": ${names}` });
    }
    return found.map((problem) => ({ rows: [number], mistake: `${row.key} ${problem.column}`, ...problem, key: row.key, row: number }));
  });
}

export const failingRows = (problems: readonly RowProblem[]) => new Set(problems.map(({ row }) => row));
