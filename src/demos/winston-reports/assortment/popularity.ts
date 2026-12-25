import { money, short } from '../market/math';
import { pager, pagesOf, sectionHead, shown } from '../shared/chrome';
import { act, each, esc, select, type Choice } from '../shared/html';
import { CATEGORIES } from './counts';
import { BRANDS, brandRows, productRows, type Popular, type PopularProduct } from './popular';
import type { PopularView } from './state';
import { packageOf } from './words';

const PAGE = 15;
const percent = (share: number) => `${short(share * 100)}%`;
const go = '<div class="wn-go" aria-hidden="true">›</div>';
const head = (labels: readonly string[]) => `<div class="wn-row wn-row--head" role="row">${each(labels, (label) => `<div role="columnheader">${label}</div>`)}<div></div></div>`;

const brandRow = ({ name, carriers, share, nearby, yours }: Popular) => `<div class="wn-row wn-row--go" role="row" ${act('brand', name)}>
  <div role="rowheader"><button class="wn-name" type="button" ${act('brand', name)}>${esc(name)}</button></div><div role="cell">${carriers}</div><div role="cell">${percent(share)}</div><div role="cell">${nearby}</div>
  <div role="cell"><button class="wn-count" type="button" ${act('brand-yours', name)}${yours.length ? '' : ' disabled'}>${yours.length}</button></div>${go}</div>`;

const productRow = ({ product, carriers, share, yours }: PopularProduct) => `<div class="wn-row wn-row--go" role="row" ${act('product', product.id)}>
  <div role="rowheader"><button class="wn-name" type="button" ${act('product', product.id)}>${esc(product.name)}</button><small>${esc(product.brand)} · ${product.category}</small></div><div role="cell" class="wn-say">${packageOf(product)}</div><div role="cell">${carriers}</div><div role="cell">${percent(share)}</div>
  <div role="cell" class="${yours[0] ? 'wn-carried' : 'wn-none'}">${yours[0] ? `Carried<small>${money(yours[0].price)}</small>` : 'No confirmed match'}</div>${go}</div>`;

export const brandChoices = (search: string) => {
  const found = BRANDS.filter((brand) => brand.toLowerCase().includes(search.trim().toLowerCase()));
  return found.length === 0
    ? '<div class="wn-picker__none" role="status">No captured brands match.</div>'
    : each(found, (brand) => `<button type="button" role="option" aria-selected="false" tabindex="-1" ${act('brand', brand)}>${esc(brand)}</button>`);
};

const brandPicker = ({ search, isOpen }: PopularView) => `<div class="wn-field wn-field--wide"><label for="popular-search">Brand</label><div class="wn-picker">
  <input id="popular-search" data-input="popular" type="text" role="combobox" autocomplete="off" aria-expanded="${isOpen}" aria-controls="brand-choices" placeholder="Type or select a brand" value="${esc(search)}">
  <button class="wn-picker__clear" type="button" ${act('brand-clear')} aria-label="Clear the brand"${search ? '' : ' hidden'}>×</button><button class="wn-picker__toggle" type="button" ${act('brand-list')} aria-label="Show the brand list"><span>⌄</span></button>
  <div class="wn-picker__list" id="brand-choices" role="listbox" aria-label="Brands"${isOpen ? '' : ' hidden'}>${brandChoices(search)}</div></div></div>`;

const YOURS: readonly Choice[] = [['', 'All products'], ['yes', 'Confirmed on your menu'], ['no', 'No confirmed match']];
const productFilters = ({ search, category, yours }: PopularView) => `<div class="wn-field wn-field--wide"><label for="popular-search">Search</label><input id="popular-search" data-input="popular" type="text" autocomplete="off" placeholder="Product or brand" value="${esc(search)}"></div>
  ${select('popular-category', 'Category', [['', 'All categories'], ...CATEGORIES.map((name): Choice => [name, name])], category)}${select('popular-yours', 'Your menu', YOURS, yours)}`;

export function popularRows(view: PopularView): string {
  const rows = view.isProducts ? productRows(view) : brandRows(view.search);
  const page = rows.slice(view.page * PAGE, (view.page + 1) * PAGE);
  const isEmpty = rows.length === 0;
  const noun = view.isProducts ? 'products' : 'brands';
  const none = view.isProducts ? 'No products match these filters. Clear a filter to see more of the captured menus.' : 'No brands match this search.';
  const tag = view.isProducts && view.brand ? `<button class="wn-chip" type="button" ${act('brand-off')} aria-label="Show every brand, not only ${esc(view.brand)}">${esc(view.brand)}<span>×</span></button>` : '';
  const labels = view.isProducts ? ['Product', 'Package', 'Competitors carrying it', 'Share of stores', 'Your menu'] : ['Brand', 'Competitors carrying it', 'Share of stores', 'Competitor listings', 'Your items'];
  const lines = view.isProducts ? each(page as PopularProduct[], productRow) : each(page, brandRow);
  return `<div class="wn-head"><b>${rows.length} ${noun}${view.isProducts && view.brand ? ` · ${esc(view.brand)}` : ''}</b><span>Most competitor stores first</span>${tag}</div>
  ${isEmpty ? `<p class="wn-empty">${none}</p>` : `<div class="wn-scroll"><div class="wn-table wn-table--${noun}" role="table" aria-label="Most carried ${noun}">${head(labels)}${lines}</div></div>`}
  ${pager('popular', shown(view.page, PAGE, rows.length), view.page === 0, view.page >= pagesOf(rows.length, PAGE) - 1)}
  <p class="wn-foot">${view.isProducts
    ? 'Products are grouped conservatively by shared source product ID and package. Unconfirmed matches across menu providers remain separate. “No confirmed match” means a match was not established on your captured menu; it does not confirm that you do not carry the product. Open a row to see the source listings and posted prices.'
    : "Competitors carrying it counts each store once. Product listings is the sum of that brand's listings across competitor menus. Choose a brand to see its products."}</p>`;
}

export const popularView = (view: PopularView) => `<div class="wn-tabs"><button type="button" aria-pressed="${!view.isProducts}" ${act('popular', 'brands')}>Brands</button><button type="button" aria-pressed="${view.isProducts}" ${act('popular', 'products')}>Products</button></div>
  <div class="wn-card"><div class="wn-filters">${view.isProducts ? productFilters(view) : brandPicker(view)}<button class="wn-quiet" type="button" ${act('popular-reset')}>Reset filters</button></div>
  <div data-part="popular-rows">${popularRows(view)}</div></div>`;

export const popularSection = (view: PopularView) => `<section id="popularity">
  ${sectionHead('Popularity', 'What nearby stores carry most', 'Ranked by the number of competitor stores carrying each brand or product. Menu presence shows how widely it is carried, not how much it sells.')}
  <div data-part="popular">${popularView(view)}</div></section>`;
