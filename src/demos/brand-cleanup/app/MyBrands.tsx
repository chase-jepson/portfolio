import { useState } from 'preact/hooks';
import type { Brand } from '../data/brands';
import { FirstLogo } from '../logos';
import { actionsFor, plural, type RowAction } from '../logic/store';
import { AppliedFilter, Filter } from '../../kit/Filters';
import { IconBlock, IconChangeCircle, IconCheck, IconCheckCircle, IconDelete, IconEdit } from '../../kit/icons';
import { pageOf } from '../../kit/logic/pages';
import { sortRows, type Sort } from '../../kit/logic/sort';
import { RowMenu } from '../../kit/Menu';
import { Pages } from '../../kit/Pages';
import { Search } from '../../kit/Search';
import { Empty, Table, type Column } from '../../kit/Table';
import type { Tooltip } from '../../kit/Tooltip';

export const PAGE_SIZE = 20;
const STATUSES = ['Active', 'Inactive'];

const ACTIONS: Record<RowAction, { label: string; icon: preact.JSX.Element }> = {
  edit: { label: 'Edit', icon: <IconEdit /> },
  reassign: { label: 'Reassign', icon: <IconChangeCircle /> },
  deactivate: { label: 'Deactivate', icon: <IconBlock /> },
  activate: { label: 'Activate', icon: <IconCheckCircle /> },
  delete: { label: 'Delete', icon: <IconDelete /> },
};

const check = () => <span class="b-check" tabIndex={0} role="img" aria-label="Curated"><IconCheck /></span>;

interface MyBrandsProps {
  brands: readonly Brand[];
  tooltip?: typeof Tooltip;
  logo?: typeof FirstLogo;
  onAction: (action: RowAction, brands: readonly Brand[]) => void;
}

export function MyBrands({ brands, onAction, tooltip: Tip, logo: Logo = FirstLogo }: MyBrandsProps) {
  const [search, setSearch] = useState('');
  const [statuses, setStatuses] = useState<string[]>(['Active']);
  const [sort, setSort] = useState<Sort>({ key: 'name', direction: 'ascending' });
  const [page, setPage] = useState(1);
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());

  const query = search.trim().toLowerCase();
  const isShown = ({ name, isActive }: Brand) =>
    name.toLowerCase().includes(query) && (statuses.length === 0 || statuses.includes(isActive ? 'Active' : 'Inactive'));
  const found = sortRows(brands.filter(isShown), ({ name }) => name, sort.direction);
  const { rows, page: current, count } = pageOf(found, page, PAGE_SIZE);
  const picked = found.filter(({ id }) => checked.has(id));

  const columns: Column<Brand>[] = [
    {
      key: 'menu', label: 'Actions', isLabelHidden: true, width: '50px', phone: 'corner',
      cell: (brand) => (
        <RowMenu
          label={`More actions for ${brand.name}`}
          items={actionsFor(brand, brands.length).map((id) => ({ id, ...ACTIONS[id] }))}
          onSelect={(id) => onAction(id as RowAction, [brand])}
        />
      ),
    },
    { key: 'image', label: 'Image', width: 'var(--b-image)', phone: 'hide', cell: ({ logo }) => <Logo logo={logo} /> },
    {
      key: 'name', label: 'Brand', width: 'var(--b-brand)', isSortable: true, overflow: 'cut', phone: 'title',
      cell: ({ name, logo }) => <span class="b-name"><Logo logo={logo} class="b-name__logo" />{name}</span>,
    },
    { key: 'status', label: 'Status', width: 'var(--b-small)', phone: 'hide', cell: ({ isActive }) => (isActive ? 'Active' : 'Inactive') },
    { key: 'products', label: 'Products', width: 'var(--b-products)', cell: ({ products }) => products },
    { key: 'curated', label: 'Curated', width: 'var(--b-small)', align: 'center', phone: 'hide', cell: ({ isCurated }) => isCurated && (Tip ? <Tip text="Linked to a Treez curated brand">{check()}</Tip> : check()) },
    { key: 'website', label: 'Website', width: 'var(--b-website)', overflow: 'cut', phone: 'hide', cell: ({ website }) => website },
    { key: 'description', label: 'Description', overflow: 'cut', phone: 'hide', cell: ({ description }) => description },
  ];

  function change(apply: () => void) {
    apply();
    setPage(1);
  }

  return (
    <>
      <div class="b-filters">
        <Filter label="Status" height={32} options={STATUSES} chosen={statuses} onChange={(next) => change(() => setStatuses(next))} />
        <div class="b-filters__end">
          {statuses.map((status) => (
            <AppliedFilter key={status} label={status} onRemove={() => change(() => setStatuses(statuses.filter((each) => each !== status)))} />
          ))}
        </div>
      </div>
      <div class="k-table-tools b-tools">
        {picked.length === 0 ? <span class="k-results k-results--black">{found.length} Results</span> : (
          <div class="b-picked">
            <button type="button" onClick={() => setChecked(new Set())}>Clear selection</button>
            <span>
              <button type="button" onClick={() => onAction('deactivate', picked)}><IconBlock size={18} />Deactivate</button>
              <button type="button" onClick={() => onAction('delete', picked)}><IconDelete size={18} />Delete</button>
            </span>
          </div>
        )}
        <Search label="Search brands" isWide value={search} onChange={(text) => change(() => setSearch(text))} />
      </div>
      <div class="b-list">
        <Table
          label="My Brands"
          columns={columns}
          rows={rows}
          rowKey={({ id }) => id}
          rowName={({ name }) => name}
          checked={checked}
          onCheck={setChecked}
          sort={sort}
          onSort={setSort}
          empty={<Empty title="No brands found"><p>Try another name or another status.</p></Empty>}
        />
      </div>
      <div class="b-pages">{picked.length > 0 && <span>{plural(picked.length, 'row')} selected</span>}<Pages page={current} count={count} onPage={setPage} /></div>
    </>
  );
}
