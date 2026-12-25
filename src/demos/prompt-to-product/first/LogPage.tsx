import { useState } from 'preact/hooks';
import { listDate, priceText, sizeLabel, statusText } from '../../product-catalog/format';
import type { FilterName } from '../../product-catalog/list';
import type { Product } from '../../product-catalog/types';
import { useProductList } from '../../product-catalog/useProductList';
import { HERO } from '../store';
import { Rail, Top } from './Bars';
import { Bars, Box, Clock, Cross, Down, Eye, Gear, Glass, House, Page, Person, Question, Right, Tag } from './icons';
import './log.css';
import { Button, CheckBox, FirstFilter, Pager } from './parts';

const PAGE_FILTERS: readonly FilterName[] = ['Category', 'Subcategory', 'Brand', 'Classification', 'Status'];
const HEADS = ['Product', 'Size / Amount', 'Brand', 'Category', 'Subcategory', 'Classification', 'Status', 'Price', 'Last Update'];
const PAGE_SIZE = 5;
const OFF_HERE = [HERO, 'harbor-fog', 'small-step-mints', 'night-porter'];

interface LogPageProps {
  products: readonly Product[];
  onHistory: (id: string) => void;
  onPicture: (name: string) => void;
  isBehind: boolean;
}

export function LogPage({ products, onHistory, onPicture, isBehind }: LogPageProps) {
  const [changed, setChanged] = useState<Readonly<Record<string, boolean>>>({});
  const list = useProductList(
    products.map((product) => ({ ...product, isActive: changed[product.id] ?? (product.isActive && !OFF_HERE.includes(product.id)) })),
    { pageSize: PAGE_SIZE, startStatus: 'Deactivated' },
  );
  const [checked, setChecked] = useState<readonly string[]>([HERO]);
  const [opened, setOpened] = useState<string>();
  const areAllOn = list.rows.length > 0 && list.rows.every(({ id }) => checked.includes(id));

  return (
    <div class="f f-log pc-page" inert={isBehind}>
      <Rail icons={[House, Clock, Eye, Bars, Box, Tag, Page, Gear]} lit={4} />
      <Top tabs={['Products', 'Pricing', 'Price Tiers', 'Collections']}>
        <i class="f-log__line" />
        <div class="f-top__end">
          <span class="f-org f-button f-button--outline f-button--small"><Question />Wickerby</span>
          <span class="f-face" aria-hidden="true"><Person /></span>
        </div>
      </Top>
      <main class="f-main" tabIndex={0} aria-label="Products">
        <div class="f-log__search"><Button onClick={() => onPicture('Add Product')}>Add Product</Button><label class="f-search"><Glass /><input type="search" placeholder="Search..." aria-label="Search products" value={list.query} onInput={(event) => list.search(event.currentTarget.value)} /></label></div>
        <div class="f-filters">
          {PAGE_FILTERS.map((name) => (
            <FirstFilter key={name} label={name} options={list.optionsOf(name)} chosen={list.chosen[name] ?? []} onChange={(options) => list.choose(name, options)} />
          ))}
          {list.applied.map(({ filter, option }) => (
            <button key={`${filter} ${option}`} type="button" class="f-log__chip" aria-label={`Remove filter: ${option}`} onClick={() => list.choose(filter, list.chosen[filter]!.filter((each) => each !== option))}>
              {option}<Cross size={12} />
            </button>
          ))}
          <button type="button" class="f-filter f-log__clear" onClick={list.clear}>Clear Filters<Cross /></button>
        </div>
        {checked.length > 0 && (
          <div class="f-log__bar">
            <span>{checked.length} Selected</span>
            <Button look="outline" isSmall onClick={() => onPicture('Add to product collection')}>Add to product collection</Button>
            <Button
              look="outline"
              isSmall
              onClick={() => {
                setChanged({ ...changed, ...Object.fromEntries(checked.map((id) => [id, true])) });
                setChecked([]);
              }}
            >
              Activate
            </Button>
            {checked.length === 1 && <Button look="outline" isSmall onClick={() => onHistory(checked[0]!)}>View History Log</Button>}
          </div>
        )}
        <div class="f-scroll f-log__box">
          <table class="f-table">
            <thead>
              <tr>
                <th><CheckBox label="Select all" isOn={areAllOn} onChange={(isOn) => setChecked(isOn ? list.rows.map(({ id }) => id) : [])} /></th>
                <th><span class="k-hidden">Sizes</span></th>
                {HEADS.map((head, index) => <th key={head} scope="col" class={index > 1 && index !== 7 ? 'f-more' : undefined}>{head}</th>)}
              </tr>
            </thead>
            <tbody>
              {list.rows.map((product) => (
                <tr key={product.id}>
                  <td><CheckBox label={`Select ${product.name}`} isOn={checked.includes(product.id)} onChange={(isOn) => setChecked(isOn ? [...checked, product.id] : checked.filter((id) => id !== product.id))} /></td>
                  <td>
                    <button type="button" class="f-arrow" aria-label={`Show sizes of ${product.name}`} aria-expanded={opened === product.id} onClick={() => setOpened(opened === product.id ? undefined : product.id)}>
                      {opened === product.id ? <Down /> : <Right />}
                    </button>
                  </td>
                  <td>{product.name}{opened === product.id && product.skus.map((sku) => <small key={sku.id}>{sizeLabel(sku)}: {sku.tier || `$${sku.price}`}</small>)}</td>
                  <td>{product.skus.map(sizeLabel).join(', ')}</td>
                  <td class="f-more">{product.brand}</td>
                  <td class="f-more">{product.category}</td>
                  <td class="f-more">{product.subcategory}</td>
                  <td class="f-more">{product.classification}</td>
                  <td class="f-more"><span class="f-state">{statusText(product)}</span></td>
                  <td>{priceText(product)}</td>
                  <td class="f-more is-date">{listDate(product.updated)}</td>
                </tr>
              ))}
              {list.rows.length === 0 && <tr><td colSpan={11}>No products found.</td></tr>}
            </tbody>
          </table>
        </div>
        <div class="f-log__end"><span>{checked.length} rows selected</span><Pager page={list.page} count={list.count} onPage={list.setPage} next={<Right />} /></div>
      </main>
    </div>
  );
}
