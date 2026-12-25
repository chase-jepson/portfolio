import type { ImportResult, PriceChange, RowResult } from './apply';
import type { UndoGroup } from './undo';

export type ImportStatus = 'Pending' | 'Processing' | 'Completed' | 'Completed with Errors' | 'Undoing' | 'Undone';

export interface ImportRecord {
  readonly id: string;
  readonly fileName: string;
  readonly columns: readonly string[];
  readonly start: number;
  readonly end?: number;
  readonly status: ImportStatus;
  readonly processed: number;
  readonly rows: readonly RowResult[];
  readonly changes: readonly PriceChange[];
  readonly outcomes?: Readonly<Record<string, UndoGroup>>;
  readonly details?: string;
}

const DAY = 24 * 60 * 60 * 1000;
const UNDO_DAYS = 14;

export const isRunning = ({ status }: ImportRecord) => status === 'Pending' || status === 'Processing' || status === 'Undoing';

export const errorCount = ({ rows, processed }: ImportRecord) => rows.slice(0, processed).filter(({ message }) => message).length;

const MOST_NAMED = 3;
const countRows = (count: number) => `${count} ${count === 1 ? 'row' : 'rows'}`;

export function flaggedRows({ rows, processed }: Pick<ImportRecord, 'rows' | 'processed'>) {
  const flagged = rows.slice(0, processed).filter(({ message }) => message);
  return { failed: flagged.filter(({ applied }) => !applied), partial: flagged.filter(({ applied }) => applied) };
}

export function failureNote(record: Pick<ImportRecord, 'rows' | 'processed'>): { title: string; text: string } | undefined {
  const { failed, partial } = flaggedRows(record);
  if (failed.length + partial.length === 0) return undefined;
  if (partial.length === 0) return { title: `${countRows(failed.length)} failed`, text: `${failed.length === 1 ? 'Its' : 'Their'} prices were not changed.` };
  const title = failed.length > 0 ? `${countRows(failed.length)} failed, ${partial.length} partly applied` : `${countRows(partial.length)} partly applied`;
  const rest = partial.length - MOST_NAMED;
  const parts = [
    ...(failed.length > 0 ? [failed.length === 1 ? 'The failed row kept its prices.' : 'The failed rows kept their prices.'] : []),
    ...partial.slice(0, MOST_NAMED).map(({ row, applied }) => `Row ${row} changed: ${applied!.join(', ')}.`),
    ...(rest > 0 ? [`${rest} more ${rest === 1 ? 'row' : 'rows'} changed in part.`] : []),
  ];
  return { title, text: parts.join(' ') };
}

export const finishedStatus = ({ rows }: Pick<ImportResult, 'rows'>): ImportStatus => (rows.some(({ message }) => message) ? 'Completed with Errors' : 'Completed');

export function undoState(record: ImportRecord, all: readonly ImportRecord[], now: number): { isHidden?: boolean; reason?: string } {
  if (record.status === 'Undoing' || record.status === 'Undone') return { isHidden: true };
  if (isRunning(record)) return { reason: 'Available when this import finishes.' };
  if (record.changes.length === 0) return { reason: "Nothing to undo: this import didn't change any prices." };
  if (now - record.end! > UNDO_DAYS * DAY) return { reason: `Undo is available for ${UNDO_DAYS} days after an import finishes.` };
  const other = all.find((each) => each.id !== record.id && isRunning(each));
  return other ? { reason: `Available when ${other.fileName} finishes.` } : {};
}

type RowState = 'Success' | 'Partial' | 'Error' | 'Undone';

export const rowState = ({ status }: ImportRecord, { message, applied }: RowResult): RowState => (applied ? 'Partial' : message ? 'Error' : status === 'Undone' ? 'Undone' : 'Success');
