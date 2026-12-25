import type { CellNotes } from './logic/review';
import type { ColumnKey } from './logic/types';

export const SAMPLE_NAME = 'sample-distributors.csv';

export interface Fix {
  readonly line: number;
  readonly key: ColumnKey;
  readonly bad: string;
  readonly good: string;
}

export const SAMPLE_FIXES: readonly Fix[] = [
  { line: 8, key: 'type', bad: "Arm's Length", good: 'Arms Length' },
  { line: 10, key: 'date1', bad: '', good: '2028-03-31' },
  { line: 12, key: 'date1', bad: '29/1/28', good: '2028-01-29' },
  { line: 14, key: 'email', bad: 'orders.at.ospreylantern.example.com', good: 'orders@ospreylantern.example.com' },
  { line: 26, key: 'name', bad: 'quillfeather  supply CO.', good: 'Quillfeather Supply Annex' },
];

export const fixesLeft = (fileName: string | undefined, cells: readonly CellNotes[]) =>
  fileName === SAMPLE_NAME ? SAMPLE_FIXES.filter((fix) => cells.some(({ line, column, value }) => line === fix.line && column.key === fix.key && value === fix.bad)) : [];

export const SOMEONES_EDIT = { name: 'Quillfeather Supply Co.', phone: '5550177' };
