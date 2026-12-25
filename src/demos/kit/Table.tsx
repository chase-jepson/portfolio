import { Fragment, type ComponentChildren } from 'preact';
import { IconButton } from './Button';
import { RowCheck } from './Checks';
import './css/base.css';
import './css/table.css';
import { IconArrowDropDown, IconArrowDropUp, IconChevronRight, IconExpandMore } from './icons-controls';
import { nextSort, type Sort } from './logic/sort';

const CHECK_WIDTH = 50;
const BONES = [0, 1, 2, 3, 4, 5];

export interface Column<Row> {
  key: string;
  label: string;
  isLabelHidden?: boolean;
  cell: (row: Row) => ComponentChildren;
  width?: number | string;
  isSortable?: boolean;
  isPinned?: boolean;
  align?: 'center' | 'end';
  isBig?: boolean;
  overflow?: 'cut' | 'wrap';
  phone?: 'title' | 'corner' | 'hide';
}

interface TableProps<Row> {
  label: string;
  columns: readonly Column<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  rowName: (row: Row) => string;
  checked?: ReadonlySet<string>;
  onCheck?: (keys: Set<string>) => void;
  openKey?: string;
  sort?: Sort;
  onSort?: (sort: Sort) => void;
  detail?: (row: Row) => ComponentChildren;
  expanded?: ReadonlySet<string>;
  onExpand?: (keys: Set<string>) => void;
  detailWidth?: number;
  canExpandAll?: boolean;
  empty?: ComponentChildren;
  isLoading?: boolean;
  look?: 'ruled' | 'short';
  minWidth?: number;
  height?: number | string;
  hasCards?: boolean;
}

const px = (size: number | string | undefined) => (typeof size === 'number' ? `${size}px` : size);

const toggled = (keys: ReadonlySet<string>, key: string) => {
  const next = new Set(keys);
  if (!next.delete(key)) next.add(key);
  return next;
};

function pinnedEdges<Row>(columns: readonly Column<Row>[], start: number): Map<string, number> {
  const pinned = columns.filter((column) => column.isPinned);
  return new Map(pinned.map((column, index) => [column.key, pinned.slice(0, index).reduce((sum, { width }) => sum + Number(width), start)]));
}

const headClasses = <Row,>(column: Column<Row>, isLastPinned: boolean) =>
  [column.align && `k-cell-${column.align}`, column.isPinned && 'is-pinned', isLastPinned && 'is-pinned-last'].filter(Boolean).join(' ') || undefined;

function cellClasses<Row>(column: Column<Row>, isLastPinned: boolean) {
  return [
    headClasses(column, isLastPinned),
    column.isBig && 'k-cell-big',
    column.overflow && `k-cell-${column.overflow}`,
    column.phone === 'title' && 'is-title',
    column.phone === 'corner' && 'is-corner',
    column.phone === 'hide' && 'is-hidden',
  ].filter(Boolean).join(' ') || undefined;
}

function PhoneSort<Row>({ columns, sort, onSort }: { columns: readonly Column<Row>[]; sort?: Sort; onSort: (sort: Sort) => void }) {
  return (
    <label class="k-table__sort">
      Sort by
      <select
        value={sort ? `${sort.key} ${sort.direction}` : ''}
        onChange={(event) => {
          const [key, direction] = event.currentTarget.value.split(' ');
          onSort({ key: key!, direction: direction as Sort['direction'] });
        }}
      >
        {!sort && <option value="">Choose</option>}
        {columns.flatMap((column) => [
          <option key={`${column.key}-up`} value={`${column.key} ascending`}>{column.label}, up</option>,
          <option key={`${column.key}-down`} value={`${column.key} descending`}>{column.label}, down</option>,
        ])}
      </select>
    </label>
  );
}

export function Table<Row>(props: TableProps<Row>) {
  const { label, columns, rows, rowKey, rowName, checked, onCheck, openKey, sort, onSort, detail, expanded = new Set<string>(), onExpand } = props;
  const { detailWidth = CHECK_WIDTH, canExpandAll = true } = props;
  const { empty, isLoading, look, minWidth, height, hasCards = true } = props;
  const keys = rows.map(rowKey);
  const isAllExpanded = keys.length > 0 && keys.every((key) => expanded.has(key));
  const checkedHere = checked ? keys.filter((key) => checked.has(key)).length : 0;
  const hasPinned = columns.some((column) => column.isPinned);
  const checkPin = hasPinned ? 'k-cell-check is-pinned' : 'k-cell-check';
  const checkEdge = hasPinned ? { left: '0px' } : undefined;
  const detailLeft = checked ? CHECK_WIDTH : 0;
  const detailEdge = hasPinned ? { left: px(detailLeft) } : undefined;
  const edges = pinnedEdges(columns, detailLeft + (detail ? detailWidth : 0));
  const lastPinned = [...edges.keys()].at(-1);
  const pin = (key: string) => (edges.has(key) ? { left: px(edges.get(key)) } : undefined);
  const span = columns.length + (checked ? 1 : 0) + (detail ? 1 : 0);
  const sortable = columns.filter((column) => column.isSortable);
  const wrap = hasCards ? 'k-table-wrap k-scroll k-table-wrap--cards' : 'k-table-wrap k-scroll';
  const table = ['k-table', look && `k-table--${look}`, hasCards && 'k-table--cards', checked && 'has-check'].filter(Boolean).join(' ');

  function checkAll(isOn: boolean) {
    const others = [...checked!].filter((key) => !keys.includes(key));
    onCheck?.(new Set(isOn ? [...others, ...keys] : others));
  }

  return (
    <>
      {hasCards && onSort && sortable.length > 0 && <PhoneSort columns={sortable} sort={sort} onSort={onSort} />}
      <div class={wrap} style={{ height: px(height) }} tabIndex={0} role="region" aria-label={label}>
        <table class={table} style={{ minWidth: px(minWidth) }} aria-busy={isLoading || undefined}>
          <colgroup>
            {checked && <col style={{ width: px(CHECK_WIDTH) }} />}
            {detail && <col style={{ width: px(detailWidth) }} />}
            {columns.map((column) => <col key={column.key} style={{ width: px(column.width) }} />)}
          </colgroup>
          <thead>
            <tr>
              {checked && (
                <th scope="col" class={checkPin} style={checkEdge}>
                  <RowCheck label="Select all" isOn={rows.length > 0 && checkedHere === rows.length} isMixed={checkedHere > 0 && checkedHere < rows.length} onChange={checkAll} />
                </th>
              )}
              {detail && (
                <th scope="col" class={hasPinned ? 'is-pinned' : undefined} style={detailEdge}>
                  {canExpandAll ? (
                    <IconButton label="Show all details" aria-expanded={isAllExpanded} onClick={() => onExpand?.(new Set(isAllExpanded ? [] : keys))}>
                      {isAllExpanded ? <IconExpandMore size={18} /> : <IconChevronRight size={18} />}
                    </IconButton>
                  ) : (
                    <span class="k-hidden">Details</span>
                  )}
                </th>
              )}
              {columns.map((column) => {
                const isSorted = sort?.key === column.key;
                const Arrow = sort?.direction === 'ascending' ? IconArrowDropUp : IconArrowDropDown;
                return (
                  <th key={column.key} scope="col" class={headClasses(column, column.key === lastPinned)} style={pin(column.key)} aria-sort={isSorted ? sort!.direction : undefined}>
                    {column.isSortable && onSort ? (
                      <button type="button" class="k-sort" onClick={() => onSort(nextSort(sort, column.key))}>
                        {column.label}
                        {isSorted && <Arrow />}
                      </button>
                    ) : (
                      <span class={column.isLabelHidden ? 'k-hidden' : undefined}>{column.label}</span>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {isLoading && BONES.map((bone) => (
              <tr key={bone} aria-hidden="true">
                {Array.from({ length: span }, (_, index) => <td key={index}><span class="k-bone" /></td>)}
              </tr>
            ))}
            {!isLoading && rows.length === 0 && (
              <tr class="is-empty"><td class="k-table__detail" colSpan={span}>{empty}</td></tr>
            )}
            {!isLoading && rows.map((row) => {
              const key = rowKey(row);
              const isChecked = checked?.has(key) ?? false;
              const isExpanded = expanded.has(key);
              return (
                <Fragment key={key}>
                  <tr class={openKey === key ? 'is-open' : isChecked ? 'is-checked' : undefined}>
                    {checked && (
                      <td class={checkPin} style={checkEdge}>
                        <RowCheck label={`Select ${rowName(row)}`} isOn={isChecked} onChange={() => onCheck?.(toggled(checked, key))} />
                      </td>
                    )}
                    {detail && (
                      <td class={hasPinned ? 'is-corner is-pinned' : 'is-corner'} style={detailEdge}>
                        <IconButton label={`Show details of ${rowName(row)}`} aria-expanded={isExpanded} onClick={() => onExpand?.(toggled(expanded, key))}>
                          {isExpanded ? <IconExpandMore size={18} /> : <IconChevronRight size={18} />}
                        </IconButton>
                      </td>
                    )}
                    {columns.map((column) => (
                      <td key={column.key} class={cellClasses(column, column.key === lastPinned)} style={pin(column.key)} data-label={column.phone ? undefined : column.label}>
                        {column.cell(row)}
                      </td>
                    ))}
                  </tr>
                  {detail && isExpanded && (
                    <tr class="is-detail"><td class="k-table__detail" colSpan={span}>{detail(row)}</td></tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

export const Empty = ({ title, children }: { title: string; children?: ComponentChildren }) => (
  <div class="k-empty">
    <b>{title}</b>
    {children}
  </div>
);
