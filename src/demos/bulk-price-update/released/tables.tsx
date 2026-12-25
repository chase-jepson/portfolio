import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { Switch } from '../../kit/Checks';
import { pageOf } from '../../kit/logic/pages';
import { Pages } from '../../kit/Pages';
import { Search } from '../../kit/Search';
import { Table, type Column } from '../../kit/Table';
import { BASE, SKU_NAME, TIER } from '../logic/price-file';

const PAGE_SIZE = 20;
export function fileColumns<Row>(columns: readonly string[], cellsOf: (row: Row) => Readonly<Record<string, string>>, isAll: boolean): Column<Row>[] {
  const isPrice = (column: string) => column === TIER || column === BASE || column.endsWith(' - Price');
  const shown = columns.filter((column) => column !== SKU_NAME && (isAll || isPrice(column)));
  return shown.map((column) => ({ key: column, label: column, width: 170, overflow: 'cut', cell: (row) => cellsOf(row)[column] || null }));
}

export function useTools() {
  const [search, setSearch] = useState('');
  const [isAll, setAll] = useState(false);
  return { search, setSearch, isAll, setAll, words: search.trim().toLowerCase() };
}

interface ToolsProps {
  tools: ReturnType<typeof useTools>;
  searchLabel: string;
  children: ComponentChildren;
}

export const Tools = ({ tools, searchLabel, children }: ToolsProps) => (
  <div class="r-tools">
    <div class="r-count">{children}</div>
    <div class="r-tools__end">
      <Switch isOn={tools.isAll} onChange={tools.setAll}>Show All Columns</Switch>
      <Search label={searchLabel} isWide value={tools.search} onChange={tools.setSearch} />
    </div>
  </div>
);

interface PagedProps<Row> {
  label: string;
  columns: readonly Column<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  rowName: (row: Row) => string;
  empty: string;
  isLoading?: boolean;
}

export const NoRows = ({ children }: { children: string }) => <p class="r-none">{children}</p>;

export function PagedTable<Row>({ rows, columns, empty, ...table }: PagedProps<Row>) {
  const [asked, setPage] = useState(1);
  const { rows: shown, page, count } = pageOf(rows, asked, PAGE_SIZE);
  const minWidth = columns.reduce((sum, { width }) => sum + Number(width), 0);
  return (
    <>
      <Table {...table} columns={columns} rows={shown} minWidth={minWidth} empty={<NoRows>{empty}</NoRows>} />
      {count > 1 && <div class="r-pages"><Pages page={page} count={count} onPage={setPage} /></div>}
    </>
  );
}
