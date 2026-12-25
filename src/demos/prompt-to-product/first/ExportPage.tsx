import { useState } from 'preact/hooks';
import { hasStorePrice, listDate, priceText, sizeLabel, statusText } from '../../product-catalog/format';
import { FILTERS } from '../../product-catalog/list';
import type { Product } from '../../product-catalog/types';
import { useProductList } from '../../product-catalog/useProductList';
import { Rail, Top } from './Bars';
import './export.css';
import { Box, Calendar, Cross, Down, Gear, Glass, Grid, House, Left, Page, Person, Question, Right, Screen, Tag, Turn } from './icons';
import { Button, CheckBox, FirstFilter, Pager } from './parts';

const TABS = ['Products', 'Pricing', 'Price Tiers', 'Collections', 'Manage'];
const HEADS = ['Product', 'Size / Amount', 'Brand', 'Category', 'Subcategory', 'Classification', 'Status', 'Price'];
const PAGE_FILTERS = FILTERS.filter((name) => name !== 'Size / Amount');
const PAGE_SIZE = 11;

interface ExportPageProps {
  products: readonly Product[];
  onExport: () => void;
  onPicture: (name: string) => void;
  isBehind: boolean;
}

const toggled = (set: ReadonlySet<string>, id: string) => (set.has(id) ? new Set([...set].filter((each) => each !== id)) : new Set([...set, id]));

function Row({ product, isChecked, isOpen, onCheck, onOpen }: { product: Product; isChecked: boolean; isOpen: boolean; onCheck: () => void; onOpen: () => void }) {
  return (
    <>
      <tr>
        <td><CheckBox label={`Select ${product.name}`} isOn={isChecked} onChange={onCheck} /></td>
        <td><button type="button" class="f-arrow" aria-label={`Show sizes of ${product.name}`} aria-expanded={isOpen} onClick={onOpen}>{isOpen ? <Down /> : <Right />}</button></td>
        <td class="is-name">{product.name}</td>
        <td><span class="f-sizes">{product.skus.map((sku) => <span key={sku.id}>{sizeLabel(sku)}</span>)}</span></td>
        <td class="f-more">{product.brand}</td>
        <td class="f-more">{product.category}</td>
        <td class="f-more">{product.subcategory}</td>
        <td class="f-more">{product.classification}</td>
        <td class="f-more"><span class="f-state">{statusText(product)}</span></td>
        <td><span class="f-money"><span>{priceText(product)}</span>{hasStorePrice(product) && <Calendar />}</span></td>
        <td class="f-more is-date">{listDate(product.updated)}</td>
      </tr>
      {isOpen && product.skus.map((sku) => (
        <tr key={sku.id} class="f-sub"><td /><td /><td colSpan={2}>{sizeLabel(sku)}</td><td colSpan={7}>{sku.tier || (sku.price && `$${sku.price}`)}</td></tr>
      ))}
    </>
  );
}

export function ExportPage({ products, onExport, onPicture, isBehind }: ExportPageProps) {
  const list = useProductList(products, { pageSize: PAGE_SIZE, startStatus: 'Active' });
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  const areAllOn = list.rows.length > 0 && list.rows.every(({ id }) => checked.has(id));

  return (
    <div class="f f-export pc-page" inert={isBehind}>
      <Top tabs={TABS}>
        <div class="f-top__end">
          <Button look="outline" onClick={onExport}>Export Catalog</Button>
          <Button onClick={() => onPicture('Add Product')}>Add Product</Button>
          <span class="f-help" aria-hidden="true"><Question size={20} /></span>
          <span class="f-org">Wickerby</span>
          <span class="f-face" aria-hidden="true"><Person /></span>
        </div>
      </Top>
      <Rail icons={[Grid, Turn, Page, Screen, Tag, Gear, Box]} lit={2} bottom={[House, Gear]} />
      <main class="f-main" tabIndex={0} aria-label="Products">
        <div class="f-strip">
          <div class="f-filters">
            {PAGE_FILTERS.map((name) => (
              <FirstFilter key={name} label={name} options={list.optionsOf(name)} chosen={list.chosen[name] ?? []} onChange={(options) => list.choose(name, options)} />
            ))}
          </div>
          <div class="f-strip__end">
            {list.applied.map(({ filter, option }) => (
              <button key={`${filter} ${option}`} type="button" class="f-filter is-on" aria-label={`Remove filter: ${option}`} onClick={() => list.choose(filter, list.chosen[filter]!.filter((each) => each !== option))}>
                {option}<Cross size={14} />
              </button>
            ))}
            <button type="button" class="f-reset" onClick={list.reset}>Reset Filters<Cross size={14} /></button>
            <label class="f-search"><Glass /><input type="search" placeholder="Search..." aria-label="Search products" value={list.query} onInput={(event) => list.search(event.currentTarget.value)} /></label>
          </div>
        </div>
        <p class="f-count" role="status">{list.found} Results</p>
        <div class="f-scroll">
          <table class="f-table">
            <thead>
              <tr>
                <th><CheckBox label="Select all" isOn={areAllOn} onChange={(isOn) => setChecked(new Set(isOn ? list.rows.map(({ id }) => id) : []))} /></th>
                <th><span class="k-hidden">Sizes</span></th>
                {HEADS.map((head, index) => <th key={head} scope="col" class={index > 1 && index < 7 ? 'f-more' : undefined}>{head}</th>)}
                <th scope="col" class="f-more" aria-sort={list.sort.direction}>
                  <button type="button" class="f-sort" onClick={() => list.setSort({ key: 'updated', direction: list.sort.direction === 'descending' ? 'ascending' : 'descending' })}>Last Update<Down /></button>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.rows.map((product) => (
                <Row
                  key={product.id}
                  product={product}
                  isChecked={checked.has(product.id)}
                  isOpen={opened.has(product.id)}
                  onCheck={() => setChecked(toggled(checked, product.id))}
                  onOpen={() => setOpened(toggled(opened, product.id))}
                />
              ))}
              {list.rows.length === 0 && <tr><td colSpan={11}>No products found.</td></tr>}
            </tbody>
          </table>
        </div>
        <Pager page={list.page} count={list.count} onPage={list.setPage} previous={<Left />} next={<Right />} />
      </main>
    </div>
  );
}
