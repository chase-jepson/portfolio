import type { Column } from '../logic/columns';
import type { CellNotes } from '../logic/review';
import type { ColumnKey } from '../logic/types';
import { cellId } from './show';

export type Mark = 'errors' | 'warnings';

export interface CellProps {
  line: number;
  column: Column;
  value: string;
  options?: readonly string[];
  notes?: CellNotes;
  mark?: Mark;
  onEdit: (line: number, column: Column, value: string, isFinal: boolean) => void;
}

export interface CellPlace {
  readonly line: number;
  readonly key: ColumnKey;
}

export function placeOf(target: EventTarget | null): CellPlace | undefined {
  const [, line, key] = (target instanceof HTMLElement ? /^cell-(\d+)-(\w+)$/.exec(target.id) : null) ?? [];
  return line ? { line: Number(line), key: key as ColumnKey } : undefined;
}
export const isMarked = ({ notes, mark }: Pick<CellProps, 'notes' | 'mark'>) => mark !== undefined && (notes?.[mark].length ?? 0) > 0;

export function CellControl({ line, column, value, options, notes, mark, onEdit }: CellProps) {
  const id = cellId(line, column.key);
  const isBad = mark === 'errors' && isMarked({ notes, mark });
  const shared = {
    id,
    class: 'dm-control',
    'aria-label': `${column.label}, row ${line}`,
    'aria-invalid': isBad || undefined,
    'aria-describedby': isMarked({ notes, mark }) ? `${id}-note` : undefined,
  };
  if (options) {
    const isOdd = value !== '' && !options.includes(value);
    return (
      <select {...shared} value={value} onChange={(event) => onEdit(line, column, event.currentTarget.value, true)}>
        <option value="">Blank</option>
        {isOdd && <option value={value} disabled>{value} (invalid)</option>}
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    );
  }
  return (
    <input
      {...shared}
      type="text"
      inputMode={column.kind === 'number' ? 'numeric' : column.kind === 'email' ? 'email' : undefined}
      autocomplete="off"
      spellcheck={false}
      value={value}
      onInput={(event) => onEdit(line, column, event.currentTarget.value, false)}
      onBlur={(event) => onEdit(line, column, event.currentTarget.value, true)}
      onKeyDown={(event) => event.key === 'Enter' && onEdit(line, column, event.currentTarget.value, true)}
    />
  );
}

export function CellNote({ line, column, notes, mark }: Pick<CellProps, 'line' | 'column' | 'notes' | 'mark'>) {
  if (!mark || !notes || notes[mark].length === 0) return null;
  const list = notes[mark];
  return (
    <div id={`${cellId(line, column.key)}-note`} class={mark === 'errors' ? 'dm-reason' : 'dm-reason is-warning'}>
      {list.map(({ text }) => <p key={text}>{text}</p>)}
      <p>Accepted example: {list[0]!.example}</p>
    </div>
  );
}
