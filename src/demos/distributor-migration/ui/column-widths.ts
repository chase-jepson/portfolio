import { COLUMNS } from '../logic/columns';
import type { ColumnKey, Row } from '../logic/types';

export type Widths = Readonly<Record<ColumnKey, number>>;

export function columnWidths(rows: readonly Row[]): Widths {
  const widths = COLUMNS.map(({ key, label }) => {
    const length = rows.reduce((longest, { values }) => Math.max(longest, values[key].length), label.length);
    return [key, Math.min(360, Math.max(120, length * 8 + 32))] as const;
  });
  return Object.fromEntries(widths) as Widths;
}
