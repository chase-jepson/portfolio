import { useState } from 'preact/hooks';
import { IconDataUsage, IconFolderCopy, IconHome, IconInventory, IconPayments, IconPerson, IconSettings, IconShoppingCart, IconStorefront } from '../../kit/icons';
import { listDate, priceText, sizeLabel, statusText } from '../../product-catalog/format';
import type { FilterName } from '../../product-catalog/list';
import type { Product } from '../../product-catalog/types';
import { useProductList } from '../../product-catalog/useProductList';
import { Top } from './Bars';
import './drawer.css';
import { Dots, Down, Glass, Plus } from './icons';
import { Button, CheckBox, FirstFilter, Pager } from './parts';

const PAGE_FILTERS: readonly FilterName[] = ['Category', 'Subcategory', 'Brand', 'Classification', 'Status'];
const HEADS = ['Product', 'Size / Amount', 'Brand', 'Category', 'Subcategory', 'Classification', 'Status', 'Price', 'Last Updated'];
const PAGE_SIZE = 7;

interface DrawerPageProps {
  products: readonly Product[];
  onOpen: (id: string) => void;
  onAdd: () => void;
  onCopy: (id: string) => void;
  isBehind: boolean;
}

const SideBar = () => (
  <div class="f-side" aria-hidden="true">
    <span class="is-framed"><IconStorefront size={16} /></span>
    <span><IconDataUsage size={18} /></span>
    <span><Dots size={18} /></span>
    <span class="is-lit"><IconFolderCopy size={18} /></span>
    <span class="is-framed"><IconStorefront size={16} /></span>
    <span><IconPerson size={18} /></span>
    <span><IconShoppingCart size={18} /></span>
    <span><IconInventory size={18} /></span>
    <span><IconPayments size={18} /></span>
    <span class="is-low"><IconHome size={16} /></span>
    <span><IconSettings size={16} /></span>
  </div>
);

export function DrawerPage({ products, onOpen, onAdd, onCopy, isBehind }: DrawerPageProps) {
  const list = useProductList(products, { pageSize: PAGE_SIZE });
  const [checked, setChecked] = useState<readonly string[]>([]);
  const [opened, setOpened] = useState<string>();
  const areAllOn = list.rows.length > 0 && list.rows.every(({ id }) => checked.includes(id));

  return (
    <div class="f f-drawer pc-page" inert={isBehind}>
      <Top tabs={['Products', 'Pricing', 'Price Tiers', 'Collections']}>
        <div class="f-top__end"><span class="f-face" aria-hidden="true"><IconPerson size={20} /></span></div>
      </Top>
      <SideBar />
      <main class="f-main" tabIndex={0} aria-label="Products">
        <div class="f-band"><Button class="f-add" onClick={onAdd}><Plus />Add Product</Button></div>
        <div class="f-filters">
          {PAGE_FILTERS.map((name) => (
            <FirstFilter key={name} label={name} options={list.optionsOf(name)} chosen={list.chosen[name] ?? []} onChange={(options) => list.choose(name, options)} />
          ))}
        </div>
        <div class="f-drawer__tools">
          <span role="status">{list.found} Results</span>
          <label class="f-search"><Glass /><input type="search" placeholder="Search..." aria-label="Search products" value={list.query} onInput={(event) => list.search(event.currentTarget.value)} /></label>
        </div>
        {checked.length > 0 && (
          <div class="f-drawer__bar">
            <span>{checked.length} selected</span>
            {checked.length === 1 && <button type="button" onClick={() => onCopy(checked[0]!)}>Duplicate</button>}
          </div>
        )}
        <div class="f-scroll">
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
                    <button type="button" class="f-arrow" aria-label={`Show sizes of ${product.name}`} aria-expanded={opened === product.id} onClick={() => setOpened(opened === product.id ? undefined : product.id)}><Down size={18} /></button>
                  </td>
                  <td>
                    <button type="button" class="f-name" onClick={() => onOpen(product.id)}>{product.name}</button>
                    {opened === product.id && product.skus.map((sku) => <small key={sku.id}>{sizeLabel(sku)}: {sku.tier || `$${sku.price}`}</small>)}
                  </td>
                  <td>{product.skus.map(sizeLabel).join(', ')}</td>
                  <td class="f-more">{product.brand}</td>
                  <td class="f-more">{product.category}</td>
                  <td class="f-more">{product.subcategory}</td>
                  <td class="f-more">{product.classification}</td>
                  <td class="f-more"><span class={product.isActive ? 'f-state' : 'f-state is-off'}>{statusText(product)}</span></td>
                  <td>{priceText(product)}</td>
                  <td class="f-more">{listDate(product.updated)}</td>
                </tr>
              ))}
              {list.rows.length === 0 && <tr><td colSpan={11}>No products found.</td></tr>}
            </tbody>
          </table>
        </div>
        <Pager page={list.page} count={list.count} onPage={list.setPage} previous="<" next=">" />
      </main>
    </div>
  );
}
