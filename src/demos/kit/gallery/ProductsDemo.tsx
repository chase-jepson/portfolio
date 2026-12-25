import { useMemo, useState } from 'preact/hooks';
import { Button } from '../Button';
import { Sizes } from '../Chips';
import '../css/page.css';
import { Drawer, Segments } from '../Drawer';
import { TextField } from '../Fields';
import { AppliedFilter, Filter, FilterRow, ResetFilters } from '../Filters';
import { Band, Frame } from '../Frame';
import { History } from '../History';
import { IconAdd, IconStorefront, IconVisibilityOff } from '../icons';
import { pageOf } from '../logic/pages';
import { sortRows, type Sort } from '../logic/sort';
import { Pages } from '../Pages';
import { Panel } from '../Panel';
import { Search } from '../Search';
import { Empty, Table, type Column } from '../Table';
import { history, products, type Product } from './data';

const TABS = ['Products', 'Pricing', 'Price Tiers', 'Collections', 'Manage'].map((label) => ({ id: label, label }));
const PAGE_SIZE = 10;
const dollars = (value: number) => `$${value.toFixed(2)}`;
const date = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const unique = (values: string[]) => [...new Set(values)].toSorted();
const FILTERS = [
  { key: 'category', label: 'Category', options: unique(products.map((product) => product.category)) },
  { key: 'subcategory', label: 'Subcategory', options: unique(products.map((product) => product.subcategory)) },
  { key: 'brand', label: 'Brand', options: unique(products.map((product) => product.brand)) },
  { key: 'type', label: 'Classification', options: unique(products.map((product) => product.type)) },
] as const;
type FilterKey = (typeof FILTERS)[number]['key'];
type Chosen = Record<FilterKey, string[]>;
const NOTHING: Chosen = { category: [], subcategory: [], brand: [], type: [] };
const SORT_VALUES: Record<string, (product: Product) => string | number> = { name: (row) => row.name, price: (row) => row.low, updated: (row) => row.updated };

export function ProductsDemo() {
  const [chosen, setChosen] = useState(NOTHING);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<Sort>({ key: 'updated', direction: 'descending' });
  const [page, setPage] = useState(1);
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set(['p5']));
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [openKey, setOpenKey] = useState<string>();
  const [segment, setSegment] = useState('SKU');
  const [isLogOpen, setLogOpen] = useState(false);
  const open = products.find((product) => product.id === openKey);

  const found = useMemo(() => {
    const isIn = (product: Product) =>
      FILTERS.every(({ key }) => chosen[key].length === 0 || chosen[key].includes(product[key])) && product.name.toLowerCase().includes(search.toLowerCase());
    return sortRows(products.filter(isIn), SORT_VALUES[sort.key]!, sort.direction);
  }, [chosen, search, sort]);
  const shown = pageOf(found, page, PAGE_SIZE);
  const applied = FILTERS.flatMap(({ key }) => chosen[key].map((value) => ({ key, value })));

  const columns: Column<Product>[] = [
    {
      key: 'name', label: 'Product', width: '15.5%', isSortable: true, phone: 'title',
      cell: (row) => <button type="button" class="k-name" onClick={() => setOpenKey(row.id)}>{row.name}</button>,
    },
    { key: 'sizes', label: 'Size / Amount', width: '12.9%', cell: (row) => <Sizes sizes={row.sizes} /> },
    { key: 'brand', label: 'Brand', width: '6.5%', isBig: true, cell: (row) => row.brand },
    { key: 'category', label: 'Category', width: '6.5%', isBig: true, cell: (row) => row.category },
    { key: 'subcategory', label: 'Subcategory', width: '6.5%', isBig: true, phone: 'hide', cell: (row) => row.subcategory },
    { key: 'type', label: 'Classification', width: '9%', isBig: true, phone: 'hide', cell: (row) => row.type },
    { key: 'status', label: 'Status', width: '6.5%', isBig: true, phone: 'hide', cell: () => 'Active' },
    {
      key: 'price', label: 'Price', width: '12.9%', isSortable: true,
      cell: (row) => (
        <span>
          <span class="k-price">{row.low === row.high ? dollars(row.low) : `${dollars(row.low)} - ${dollars(row.high)}`}</span>
          {row.hasStorePrice && <IconStorefront />}
        </span>
      ),
    },
    { key: 'updated', label: 'Last Update', width: '16.1%', isBig: true, isSortable: true, cell: (row) => date.format(new Date(row.updated)) },
  ];

  return (
    <Frame tabs={TABS} tab="Products" hasNeedHelpTab label="Products page">
      <Band>
        <Button look="outline">Export Catalog</Button>
        <Button>Add Product</Button>
      </Band>
      <div class="k-body">
        <div class="k-body__filters">
          <FilterRow>
            {FILTERS.map(({ key, label, options }) => (
              <Filter
                key={key}
                label={label}
                options={options}
                chosen={chosen[key]}
                onChange={(values) => {
                  setChosen({ ...chosen, [key]: values });
                  setPage(1);
                }}
              />
            ))}
          </FilterRow>
          <div class="k-body__applied">
            <FilterRow>
              <AppliedFilter label="Active" />
              {applied.map(({ key, value }) => (
                <AppliedFilter key={`${key} ${value}`} label={value} onRemove={() => setChosen({ ...chosen, [key]: chosen[key].filter((each) => each !== value) })} />
              ))}
            </FilterRow>
            <ResetFilters isDisabled={applied.length === 0} onReset={() => setChosen(NOTHING)} />
          </div>
        </div>
        <div class="k-table-tools k-body__tools">
          <span class="k-results" role="status">{found.length} Results</span>
          <Search
            label="Search products"
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
          />
        </div>
        <Table
          label="Product list"
          columns={columns}
          rows={shown.rows}
          rowKey={(row) => row.id}
          rowName={(row) => row.name}
          checked={checked}
          onCheck={setChecked}
          openKey={openKey}
          sort={sort}
          onSort={setSort}
          detail={(row) => <p style={{ margin: 0, padding: '12px 20px 12px 110px' }}>{row.sizes.length} sizes of {row.name}.</p>}
          expanded={expanded}
          onExpand={setExpanded}
          minWidth={1100}
          height={430}
          empty={<Empty title="No products found"><p>Try another word, or reset the filters.</p></Empty>}
        />
        <div class="k-body__pages">
          <Pages page={shown.page} count={shown.count} onPage={setPage} />
        </div>
      </div>

      <Drawer
        isOpen={Boolean(open)}
        onClose={() => setOpenKey(undefined)}
        title={open?.name ?? ''}
        sub={open?.category}
        segments={<Segments label="Product sections" tabs={['Product', 'SKU', 'Pricing'].map((label) => ({ id: label, label }))} value={segment} onChange={setSegment} panelId="gallery-drawer-panel" />}
        foot={
          <>
            <Button look="text" onClick={() => setLogOpen(true)}>View History Log</Button>
            <Button size="save" onClick={() => setOpenKey(undefined)}>Save</Button>
          </>
        }
      >
        <div id="gallery-drawer-panel" role="tabpanel" aria-label={segment} class="k-drawer__section">
          <h3 class="k-h-section" style={{ margin: '13px 0 14px' }}>{segment}</h3>
          <div class="k-card k-card--10 g-drawer-card">
            <div class="g-end">
              <Button look="outline" size="small"><IconVisibilityOff />Deactivate</Button>
            </div>
            <h4 class="k-h-caps">Size definition</h4>
            <div class="k-grid-2">
              <div class="is-wide"><TextField label="Name" value={`${open?.name} - ${open?.sizes[0]}`} isDisabled /></div>
              <TextField label="Total Amount" value={open?.sizes[0] ?? ''} isRequired />
              <TextField label="Unit Count" value="1" isRequired />
            </div>
            <Button look="text"><IconAdd />Add SKU</Button>
          </div>
        </div>
      </Drawer>
      <Panel isOpen={isLogOpen} onClose={() => setLogOpen(false)} title="Catalog History Log" width={866} foot={<Button onClick={() => setLogOpen(false)}>Close</Button>}>
        <History entries={history} />
      </Panel>
    </Frame>
  );
}
