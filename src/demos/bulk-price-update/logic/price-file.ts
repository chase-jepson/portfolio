import { parseCsv, toCsv } from './csv';

export const PRODUCT_ID = 'TreezProductId';
export const SKU_ID = 'TreezVariantId';
export const SKU_NAME = 'SKU Name';
export const TIER = 'Price Tier Name';
export const BASE = 'Base Price';
export const storeColumn = (store: string) => `${store} - Price`;

export const REFERENCE = ['Brand', 'Product Category', 'Product Subcategory', SKU_NAME, 'Amount', 'UoM', 'SKU Status'];

export interface FileRow {
  readonly key: number;
  readonly cells: Readonly<Record<string, string>>;
}

export interface PriceFile {
  readonly name: string;
  readonly columns: readonly string[];
  readonly rows: readonly FileRow[];
}

export interface RawFile {
  readonly name: string;
  readonly size: number;
  readonly text: string;
  readonly isUtf16?: boolean;
}

export const cellOf = ({ cells }: FileRow, column: string) => (cells[column] ?? '').trim();

export const isBlank = (cell: string) => cell === '' || cell.toUpperCase() === 'NULL';

export const isDelete = (cell: string) => cell.toUpperCase() === 'DELETE';

const quoteProblem = (row: number) =>
  row === 0
    ? 'A quotation mark in the column headers is never closed properly. Fix the headers, then choose the file again.'
    : `The quotation mark in row ${row} is never closed properly. Fix that row, then choose the file again.`;

export function splitPriceFile(text: string) {
  const { rows, brokenRow } = parseCsv(text);
  if (brokenRow !== undefined) return { columns: [], filled: [], problem: quoteProblem(brokenRow), isBroken: true };
  const [head = [], ...lines] = rows;
  const columns = head.map((column) => column.trim());
  const extra = lines.findIndex((line) => line.length > columns.length);
  const problem = extra < 0 ? undefined : `I found extra cells in row ${extra + 1}. Check for stray commas.`;
  const filled = lines.filter((line) => line.some((cell) => cell.trim() !== ''));
  return { columns, filled, problem, isBroken: false };
}

export function readPriceFile({ name, text }: Pick<RawFile, 'name' | 'text'>): PriceFile {
  const { columns, filled, problem } = splitPriceFile(text);
  if (problem) throw new Error(problem);
  const rows = filled.map((line, key) => ({ key, cells: Object.fromEntries(columns.map((column, at) => [column, line[at] ?? ''])) }));
  return { name, columns, rows };
}

export const writePriceFile = ({ columns, rows }: PriceFile) => toCsv([columns, ...rows.map(({ cells }) => columns.map((column) => cells[column] ?? ''))]);

export const setCell = (file: PriceFile, key: number, column: string, value: string): PriceFile => ({
  ...file,
  rows: file.rows.map((row) => (row.key === key ? { ...row, cells: { ...row.cells, [column]: value } } : row)),
});

export const removeRow = (file: PriceFile, key: number): PriceFile => ({ ...file, rows: file.rows.filter((row) => row.key !== key) });

const KILOBYTE = 1024;

export const showSize = (bytes: number) =>
  bytes < KILOBYTE * KILOBYTE ? `${Math.max(1, Math.round(bytes / KILOBYTE))} KB` : `${(bytes / KILOBYTE / KILOBYTE).toFixed(1)} MB`;
