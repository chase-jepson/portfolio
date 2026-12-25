import { COLUMNS, columnOf } from '../logic/columns';
import type { ColumnKey } from '../logic/types';
import { CellControl, CellNote, isMarked, type CellPlace } from './cell-control';
import { notesOf, optionsOf, type GridProps } from './Grid';

const SUMMARY: readonly ColumnKey[] = ['term', 'number1', 'date1'];

export function Cards({ rows, cells, terms, mark, onEdit, empty, held }: Omit<GridProps, 'allRows'> & { held?: CellPlace }) {
  if (rows.length === 0) return <div class="dm-none">{empty}</div>;
  return (
    <ul class="dm-cards">
      {rows.map(({ line, values }) => {
        const notes = notesOf(cells, line);
        const fields = COLUMNS.filter(({ key }) => isMarked({ notes: notes.get(key), mark }) || (held?.line === line && held.key === key));
        return (
          <li key={line}>
            <h3>{values.name || 'No name'} <span>Row {line}</span></h3>
            {fields.map((column) => {
              const cell = { line, column, value: values[column.key], options: optionsOf(column, terms), notes: notes.get(column.key), mark, onEdit };
              return (
                <div key={column.key} class={mark === 'errors' && isMarked(cell) ? 'dm-field is-error' : 'dm-field'}>
                  <span>{column.label}</span>
                  <CellControl {...cell} />
                  <CellNote {...cell} />
                </div>
              );
            })}
            {fields.length === 0 && (
              <dl>
                {SUMMARY.map((key) => (
                  <div key={key}><dt>{columnOf(key).label}</dt><dd>{values[key] || 'Blank'}</dd></div>
                ))}
              </dl>
            )}
          </li>
        );
      })}
    </ul>
  );
}
