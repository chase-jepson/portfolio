import { STORES, isYou, type Listing } from '../market/menus';
import { byName, money, unique } from '../market/math';
import { pager, pagesOf, shown } from '../shared/chrome';
import { act, each, esc, select, type Choice } from '../shared/html';
import type { ListView } from './state';
import { packageOf } from './words';

const PAGE = 25;

const sorted = (listings: readonly Listing[]) =>
  listings.toSorted((a, b) => a.price - b.price || byName(a.product.name, b.product.name) || byName(a.store.name, b.store.name));

export function found({ listings, search, store }: Pick<ListView, 'listings' | 'search' | 'store'>): Listing[] {
  const words = search.trim().toLowerCase();
  return sorted(listings).filter((one) => (!store || one.store.id === store) && `${one.product.name} ${one.product.brand}`.toLowerCase().includes(words));
}

function storeChoices({ listings, stores = [] }: ListView): Choice[] {
  const shownStores = STORES.filter((store) => stores.includes(store.id) || listings.some((one) => one.store === store));
  return [['', 'All stores in this selection'], ...shownStores.map((store): Choice => [store.id, `${store.name}${isYou(store) ? ' (you)' : ''} · ${listings.filter((one) => one.store === store).length} items`])];
}

const row = ({ store, product, price }: Listing) => `<div class="wn-row${isYou(store) ? ' wn-row--you' : ''}" role="row"><div role="rowheader"><b>${esc(product.name)}</b><small>${esc(product.brand)}</small></div><div role="cell">${esc(store.name)}${isYou(store) ? ' <span class="wn-pill wn-pill--you">YOU</span>' : ''}</div><div role="cell" class="wn-say">${packageOf(product)}</div><div role="cell"><b>${money(price)}</b></div></div>`;

export function listRows(view: ListView): string {
  const rows = found(view);
  const stores = unique(rows.map((one) => one.store)).length;
  const page = rows.slice(view.page * PAGE, (view.page + 1) * PAGE);
  const heads = each(['Product', 'Store', 'Package', 'Posted price'], (label) => `<div role="columnheader">${label}</div>`);
  const table = rows.length === 0
    ? '<p class="wn-empty">No captured listings match this selection.</p>'
    : `<div class="wn-scroll"><div class="wn-table wn-table--list" role="table" aria-label="Product listings"><div class="wn-row wn-row--head" role="row">${heads}</div>${each(page, row)}</div></div>`;
  return `<div class="wn-head wn-head--list"><b>${rows.length} product listings · ${stores} store${stores === 1 ? '' : 's'}</b><span>Prices as posted</span></div>
  ${table}
  ${pager('list', shown(view.page, PAGE, rows.length), view.page === 0, view.page >= pagesOf(rows.length, PAGE) - 1)}`;
}

export const listView = (view: ListView) => `<div class="wn-list__top"><div><div class="wn-eyebrow">Products behind the count</div><h2 id="list-title">${esc(view.title)}</h2><p class="wn-sub">${esc(view.context)}</p></div>
  <button class="wn-button wn-button--small" type="button" ${act('list-close')} aria-label="Close the product list" autofocus>Close</button></div>
  <div class="wn-filters wn-filters--list"><div class="wn-field wn-field--wide"><label for="list-search">Search these products</label><input id="list-search" data-input="list" type="text" autocomplete="off" placeholder="Product or brand" value="${esc(view.search)}"></div>${select('list-store', 'Store', storeChoices(view), view.store)}</div>
  <div data-part="list-rows">${listRows(view)}</div>`;
