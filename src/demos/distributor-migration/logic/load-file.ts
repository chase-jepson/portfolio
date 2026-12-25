import { checkRows, isExampleRow } from './check-rows';
import { COLUMNS, SLOTS, TEMPLATE_COLUMNS, columnByHeader } from './columns';
import { parseCsv } from './csv';
import { readDate } from './dates';
import type { ColumnKey, Row, Values } from './types';

export interface LoadedFile {
  readonly rows: Row[];
  readonly isExampleRemoved: boolean;
  readonly problems: string[];
}

const EMPTY = Object.fromEntries(COLUMNS.map(({ key }) => [key, ''])) as Record<ColumnKey, string>;
const DATE_KEYS = SLOTS.map((slot) => `date${slot}` as const);

const NO_ROWS = {
  empty: 'The file is empty.',
  headers: 'The file has no distributors. Add one below the column headings, then upload it again.',
  example: 'The file only has the example row. Replace it with your distributors, then upload it again.',
};

const failed = (problems: string[]): LoadedFile => ({ rows: [], isExampleRemoved: false, problems });

export const problemLine = (line: number, header: string, reason: string, value: string, example: string) =>
  `Row ${line} · ${header}: ${reason} Invalid value: ${value}. Accepted example: ${example}`;

function headerProblems(headers: readonly string[]): string[] {
  const repeated = [...new Set(headers.filter((header, index) => headers.indexOf(header) !== index))];
  return [
    ...headers.filter((header) => !columnByHeader(header)).map((header) => `Unknown header: ${header}`),
    ...TEMPLATE_COLUMNS.filter(({ header }) => !headers.includes(header)).map(({ header }) => `Missing header: ${header}`),
    ...repeated.map((header) => `Duplicate header: ${header}`),
  ];
}

const hasDayFirstDate = (rows: readonly Row[]) =>
  rows.some(({ values }) => DATE_KEYS.some((key) => {
    const result = readDate(values[key], false);
    return 'problem' in result && result.problem === 'day-first';
  }));

function withPlainDates(rows: readonly Row[]): Row[] {
  const isStrict = hasDayFirstDate(rows);
  return rows.map(({ line, values }) => {
    const dates = DATE_KEYS.flatMap((key) => {
      const result = readDate(values[key], isStrict);
      return 'iso' in result ? [[key, result.iso]] : [];
    });
    return { line, values: { ...values, ...Object.fromEntries(dates) } };
  });
}

export function loadCells(lines: readonly (readonly string[])[]): LoadedFile {
  if (lines.every((cells) => cells.every((cell) => cell.trim() === ''))) return failed([NO_ROWS.empty]);
  const headers = (lines[0] ?? []).map((header) => header.trim());
  const problems = headerProblems(headers);
  if (problems.length > 0) return failed(problems);
  const overflow = lines.findIndex((cells) => cells.slice(headers.length).some((cell) => cell.trim() !== ''));
  if (overflow >= 0) return failed([`Row ${overflow + 1} has more values than column headings. Check for an extra comma.`]);
  const keys = headers.map((header) => columnByHeader(header)!.key);
  const rows = lines.slice(1).flatMap((cells, index): Row[] => {
    const filled = keys.map((key, at) => [key, (cells[at] ?? '').trim()] as const);
    if (filled.every(([, value]) => value === '')) return [];
    return [{ line: index + 2, values: { ...EMPTY, ...Object.fromEntries(filled) } as Values }];
  });
  const kept = rows.filter((row) => !isExampleRow(row));
  if (kept.length === 0) return failed([rows.length > 0 ? NO_ROWS.example : NO_ROWS.headers]);
  return { rows: withPlainDates(kept), isExampleRemoved: kept.length < rows.length, problems: [] };
}

export function loadCsv(text: string): LoadedFile {
  const { rows, brokenRow } = parseCsv(text);
  if (brokenRow !== undefined) return failed([`Row ${brokenRow} has a quotation mark that is never closed properly. Fix that row, then upload the file again.`]);
  return loadCells(rows);
}

export async function loadFile(file: File): Promise<LoadedFile> {
  try {
    if (/\.csv$/i.test(file.name)) return loadCsv(await file.text());
    if (!/\.xlsx$/i.test(file.name)) return failed(['Unsupported file type. Use CSV or XLSX.']);
    const { readWorkbook } = await import('./xlsx-read');
    const { lines, problems } = await readWorkbook(await file.arrayBuffer());
    return problems.length > 0 ? failed(problems) : loadCells(lines);
  } catch (error) {
    console.error('The workbook could not be read.', error);
    return failed(['The workbook could not be read. Save it again as CSV or XLSX.']);
  }
}

export const rowsWithErrors = (rows: readonly Row[]) => new Set(checkRows(rows).map(({ line }) => line)).size;
