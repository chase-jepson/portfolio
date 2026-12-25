import type { ComponentChildren } from 'preact';
import { useMemo, useRef, useState } from 'preact/hooks';
import { PopList } from '../../kit/Popover';
import { COLUMNS, type Column } from '../logic/columns';
import type { CellNotes } from '../logic/review';
import type { ColumnKey, Row } from '../logic/types';
import { CellControl, CellNote, isMarked, type CellProps, type Mark } from './cell-control';
import { columnWidths, type Widths } from './column-widths';

const NARROWEST = 48;
const WIDEST = 1000;
const KEY_STEP = 16;
const CLICK_STEP = 32;
const DRAG_FROM = 3;
const GRIP_SIZE = { right: 0, width: '14px' };
const fit = (pixels: number) => Math.max(NARROWEST, Math.min(WIDEST, pixels));

export interface GridProps {
  rows: readonly Row[];
  allRows: readonly Row[];
  cells: readonly CellNotes[];
  terms: readonly string[];
  mark?: Mark;
  onEdit: CellProps['onEdit'];
  empty: ComponentChildren;
}

export const notesOf = (cells: readonly CellNotes[], line: number) => new Map(cells.filter((cell) => cell.line === line).map((cell) => [cell.column.key, cell]));
export const optionsOf = (column: Column, terms: readonly string[]) => (column.key === 'term' ? terms : column.options);

function Header({ column, width, onWidth }: { column: Column; width: number; onWidth: (key: ColumnKey, width: number) => void }) {
  const start = useRef<{ x: number; width: number }>(undefined);
  const wasDragged = useRef(false);
  const grip = useRef<HTMLElement>(null);
  const [isMenuOpen, setMenuOpen] = useState(false);
  const resize = (step: number) => onWidth(column.key, fit(width + step));
  return (
    <th scope="col">
      <span>{column.label}</span>
      <i
        ref={grip}
        class="dm-grip"
        style={GRIP_SIZE}
        title="Drag, or click for Wider and Narrower"
        role="separator"
        aria-label={`Resize ${column.label}`}
        aria-orientation="vertical"
        aria-valuenow={width}
        aria-valuemin={NARROWEST}
        aria-valuemax={WIDEST}
        aria-valuetext={`${width} pixels`}
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
          event.preventDefault();
          resize(event.key === 'ArrowLeft' ? -KEY_STEP : KEY_STEP);
        }}
        onPointerDown={(event) => {
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          start.current = { x: event.clientX, width };
          wasDragged.current = false;
        }}
        onPointerMove={(event) => {
          if (!start.current) return;
          const moved = event.clientX - start.current.x;
          if (!wasDragged.current && Math.abs(moved) < DRAG_FROM) return;
          wasDragged.current = true;
          onWidth(column.key, fit(start.current.width + moved));
        }}
        onPointerUp={() => {
          start.current = undefined;
        }}
        onClick={() => !wasDragged.current && setMenuOpen(!isMenuOpen)}
      />
      {isMenuOpen && (
        <PopList anchor={grip} role="menu" label={`Resize ${column.label}`} onClose={() => setMenuOpen(false)}>
          <button type="button" role="menuitem" tabIndex={-1} onClick={() => resize(CLICK_STEP)}>Wider</button>
          <button type="button" role="menuitem" tabIndex={-1} onClick={() => resize(-CLICK_STEP)}>Narrower</button>
        </PopList>
      )}
    </th>
  );
}

type LineProps = Pick<GridProps, 'cells' | 'terms' | 'mark' | 'onEdit'> & { row: Row };

function Line({ row, cells, terms, mark, onEdit }: LineProps) {
  const notes = notesOf(cells, row.line);
  const signature = JSON.stringify([...notes.values()].map(({ column, errors, warnings }) => [column.key, errors, warnings]));
  return useMemo(
    () => (
      <tr>
        {COLUMNS.map((column) => {
          const cell = { line: row.line, column, value: row.values[column.key], options: optionsOf(column, terms), notes: notes.get(column.key), mark, onEdit };
          return (
            <td key={column.key} class={isMarked(cell) && mark === 'errors' ? 'is-error' : undefined}>
              <CellControl {...cell} />
              <CellNote {...cell} />
            </td>
          );
        })}
      </tr>
    ),
    [row, signature, terms, mark, onEdit],
  );
}

export function Grid({ rows, allRows, cells, terms, mark, onEdit, empty }: GridProps) {
  const [widths, setWidths] = useState<Widths>(() => columnWidths(allRows));

  return (
    <div class="dm-grid k-scroll" role="region" aria-label="Distributors in the file" tabIndex={0}>
      <table style={{ width: `${Object.values(widths).reduce((sum, width) => sum + width, 0)}px` }}>
        <colgroup>{COLUMNS.map(({ key }) => <col key={key} style={{ width: `${widths[key]}px` }} />)}</colgroup>
        <thead>
          <tr>
            {COLUMNS.map((column) => (
              <Header key={column.key} column={column} width={widths[column.key]} onWidth={(key, width) => setWidths({ ...widths, [key]: width })} />
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => <Line key={row.line} row={row} cells={cells} terms={terms} mark={mark} onEdit={onEdit} />)}
        </tbody>
      </table>
      {rows.length === 0 && <div class="dm-none">{empty}</div>}
    </div>
  );
}
