import { useState } from 'preact/hooks';
import { CURATED_STATES, type CuratedBrand } from '../data/brands';
import { Logo } from '../logos-all';
import { Pill } from '../../kit/Chips';
import { Filter } from '../../kit/Filters';
import { pageOf } from '../../kit/logic/pages';
import { sortRows, type Sort } from '../../kit/logic/sort';
import { Pages } from '../../kit/Pages';
import { Search } from '../../kit/Search';
import { Empty, Table, type Column } from '../../kit/Table';

const COLUMNS: Column<CuratedBrand>[] = [
  { key: 'image', label: 'Image', width: 'var(--c-image)', phone: 'hide', cell: ({ logo }) => <Logo logo={logo} /> },
  {
    key: 'name', label: 'Brand', width: 'var(--c-brand)', isSortable: true, overflow: 'cut', phone: 'title',
    cell: ({ name, logo }) => <span class="b-name"><Logo logo={logo} class="b-name__logo" />{name}</span>,
  },
  {
    key: 'states', label: 'States', width: 'var(--c-states)',
    cell: ({ states }) => <span class="b-chips">{states.map((code) => <Pill key={code}>{code}</Pill>)}</span>,
  },
  { key: 'website', label: 'Website', width: 'var(--c-website)', overflow: 'cut', phone: 'hide', cell: ({ website }) => website },
  { key: 'description', label: 'Description', overflow: 'cut', phone: 'hide', cell: ({ description }) => description },
];

export function Curated({ list }: { list: readonly CuratedBrand[] }) {
  const [search, setSearch] = useState('');
  const [states, setStates] = useState<string[]>([]);
  const [sort, setSort] = useState<Sort>({ key: 'name', direction: 'ascending' });
  const query = search.trim().toLowerCase();
  const found = list.filter(
    (brand) => brand.name.toLowerCase().includes(query) && (states.length === 0 || brand.states.some((code) => states.includes(code))),
  );
  const { rows, page, count } = pageOf(sortRows(found, ({ name }) => name, sort.direction), 1, 20);

  return (
    <>
      <p class="b-about">Curated brands available by state. Load them into your catalog with "Load Curated Brands."</p>
      <div class="b-filters b-filters--curated">
        <Filter label="State" height={32} options={CURATED_STATES} chosen={states} onChange={setStates} />
      </div>
      <div class="k-table-tools b-tools">
        <span class="k-results k-results--black">{found.length} Curated Brands</span>
        <Search label="Search curated brands" isWide value={search} onChange={setSearch} />
      </div>
      <div class="b-list b-list--curated">
        <Table
          label="Curated brands"
          columns={COLUMNS}
          rows={rows}
          rowKey={({ name }) => name}
          rowName={({ name }) => name}
          sort={sort}
          onSort={setSort}
          look="short"
          empty={<Empty title="No brands found"><p>Try another name or another state.</p></Empty>}
        />
      </div>
      <div class="b-pages"><Pages page={page} count={count} onPage={() => {}} /></div>
    </>
  );
}
