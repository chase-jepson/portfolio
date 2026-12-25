import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useState } from 'preact/hooks';
import { Button } from '../kit/Button';
import { Sizes } from '../kit/Chips';
import { AppliedFilter, Filter, FilterRow, ResetFilters } from '../kit/Filters';
import { Band, Frame } from '../kit/Frame';
import { IconStorefront } from '../kit/icons-controls';
import { Pages } from '../kit/Pages';
import { Search } from '../kit/Search';
import { Empty, Table, type Column } from '../kit/Table';
import '../kit/css/page.css';
import './catalog.css';
import { dollars, hasStorePrice, listDate, priceText, sizeLabel, statusText } from './format';
import { FILTERS } from './list';
import type { Product } from './types';
import { useProductList } from './useProductList';

const TABS = ['Products', 'Pricing', 'Price Tiers', 'Collections', 'Manage'].map((label) => ({ id: label, label }));
const PAGE_SIZE = 20;

interface ProductListProps {
  products: readonly Product[];
  openId?: string;
  onOpen: (id: string) => void;
  onExport?: () => void;
  onAdd?: () => void;
  extraColumns?: readonly Column<Product>[];
  isBehind?: boolean;
}

const nameColumn = (openId: string | undefined, onOpen: (id: string) => void): Column<Product> => ({
  key: 'name', label: 'Product', width: 199, isSortable: true, phone: 'title',
  cell: (product) => (
    <button type="button" class="k-name pc-name" aria-expanded={product.id === openId} onClick={() => onOpen(product.id)}>{product.name}</button>
  ),
});

const OTHER_COLUMNS: readonly Column<Product>[] = [
  { key: 'sizes', label: 'Size / Amount', width: 166, isSortable: true, cell: (product) => <Sizes sizes={product.skus.map(sizeLabel)} /> },
  { key: 'brand', label: 'Brand', width: 83, isSortable: true, isBig: true, cell: (product) => product.brand },
  { key: 'category', label: 'Category', width: 83, isSortable: true, isBig: true, phone: 'hide', cell: (product) => product.category },
  { key: 'subcategory', label: 'Subcategory', width: 83, isSortable: true, isBig: true, phone: 'hide', cell: (product) => product.subcategory },
  { key: 'classification', label: 'Classification', width: 116, isSortable: true, isBig: true, phone: 'hide', cell: (product) => product.classification },
  { key: 'status', label: 'Status', width: 82, isSortable: true, isBig: true, phone: 'hide', cell: statusText },
  {
    key: 'price', label: 'Price', width: 166, isSortable: true,
    cell: (product) => (
      <>
        <span class="k-price">{priceText(product)}</span>
        {hasStorePrice(product) && <><IconStorefront /><span class="k-hidden">A store has its own price</span></>}
      </>
    ),
  },
  { key: 'updated', label: 'Last Update', width: 206, isSortable: true, isBig: true, phone: 'hide', cell: (product) => listDate(product.updated) },
];

const Details = ({ product }: { product: Product }) => (
  <ul class="pc-details" role="list">
    {product.skus.map((sku) => (
      <li key={sku.id}>
        <span>{sizeLabel(sku)}</span>
        <span>{sku.tier || (sku.price ? dollars(sku.price) : '-')}</span>
        <span>{statusText(sku)}</span>
      </li>
    ))}
  </ul>
);

export function ProductList({ products, openId, onOpen, onExport, onAdd, extraColumns = [], isBehind }: ProductListProps) {
  const list = useProductList(products, { pageSize: PAGE_SIZE, startStatus: 'Active' });
  const [isNarrow, setNarrow] = useState(false);
  useLayoutEffect(() => {
    const query = matchMedia('(max-width: 760px)');
    const update = () => setNarrow(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const buttons: ComponentChildren = (onExport || onAdd) && (
    <>
      {onExport && <Button look="outline" onClick={onExport}>Export Catalog</Button>}
      {onAdd && <Button onClick={onAdd}>Add Product</Button>}
    </>
  );

  return (
    <div class="pc-page" inert={isBehind || (isNarrow && openId !== undefined)}>
      <Frame tabs={TABS} tab="Products" label="Products">
        <Band>{buttons}</Band>
        <div class="k-body">
          <div class="k-body__filters">
            <FilterRow>
              {FILTERS.map((name) => (
                <Filter key={name} label={name} options={list.optionsOf(name)} chosen={list.chosen[name] ?? []} onChange={(options) => list.choose(name, options)} />
              ))}
            </FilterRow>
            <div class="k-body__applied pc-applied">
              <div>
                {list.applied.map(({ filter, option }) => (
                  <AppliedFilter
                    key={`${filter} ${option}`}
                    label={option}
                    onRemove={filter === 'Status' ? undefined : () => list.choose(filter, list.chosen[filter]!.filter((each) => each !== option))}
                  />
                ))}
              </div>
              <ResetFilters isDisabled={list.isAtStart} onReset={list.reset} />
            </div>
          </div>
          <div class="k-table-tools k-body__tools pc-tools">
            <span class="k-results" role="status">{list.found} Results</span>
            <Search label="Search products" value={list.query} onChange={list.search} />
          </div>
          <div class="pc-table">
            <Table
              label="Products"
              columns={[nameColumn(openId, onOpen), ...extraColumns, ...OTHER_COLUMNS]}
              rows={list.rows}
              rowKey={(product) => product.id}
              rowName={(product) => product.name}
              checked={checked}
              onCheck={setChecked}
              openKey={openId}
              sort={list.sort}
              onSort={list.setSort}
              detail={(product) => <Details product={product} />}
              expanded={expanded}
              onExpand={setExpanded}
              empty={<Empty title="No products found">Change the filters or the search.</Empty>}
              minWidth={1284}
              height="var(--pc-table-height)"
            />
          </div>
          <div class="k-body__pages"><Pages page={list.page} count={list.count} onPage={list.setPage} /></div>
        </div>
      </Frame>
    </div>
  );
}
