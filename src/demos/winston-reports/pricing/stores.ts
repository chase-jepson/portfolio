import { STORES, TOWN, YOU, isYou, readTime, type Store } from '../market/menus';
import { byName, median } from '../market/math';
import { pager, sectionHead, shown } from '../shared/chrome';
import { act, each, esc } from '../shared/html';
import { icon } from '../shared/icons';
import { dot, legend, mapCard, swatch } from '../shared/stores';
import { TAXED, markdowns, storeRows, type StoreRow } from './compare';
import type { State, StoreColumn } from './state';
import { chartHueOf, hueOf, money } from './words';

const MOST = Math.max(...storeRows(true).map(({ items }) => items));
const dotSize = (items: number) => Math.round(7 + 13 * Math.sqrt(items / MOST));

export function tipOf(id: string, isTaxedIn: boolean): string {
  const { store, items, index } = storeRows(isTaxedIn).find((row) => row.store.id === id)!;
  const where = isYou(store) ? 'You' : `${store.miles} mi away`;
  const status = store.menu === 'none' ? '0 items · menu not readable' : `${items} of ${items} items${index === null ? '' : ` · index ${index.toFixed(1)}`}`;
  return `<strong>${esc(store.name)}</strong><div>${where} · ${status}</div>`;
}
const spoken = ({ store, items, index }: StoreRow) => `${store.name}: ${store.menu === 'none' ? 'menu not readable' : `${items} menu items${index === null ? '' : `, price index ${index.toFixed(1)}`}`}`;
const yoursLast = (rows: readonly StoreRow[]) => rows.toSorted((a, b) => Number(isYou(a.store)) - Number(isYou(b.store)));

const [LEFT, WIDTH, TOP, HEIGHT] = [7, 86, 10, 80];
const BY_SIZE = 107.1;

function chart(): string {
  const placed = storeRows(true).filter(({ store }) => store.menu !== 'none')
    .map((row) => ({ row, level: row.index ?? BY_SIZE }));
  const levels = placed.map(({ level }) => level);
  const [low, high] = [Math.min(...levels), Math.max(...levels)];
  const across = (level: number) => LEFT + ((level - low) / (high - low)) * WIDTH;
  const down = (items: number) => TOP + (1 - Math.sqrt(items / MOST)) * HEIGHT;
  const place = new Map(placed.map(({ row, level }) => [row, [across(level), down(row.items)] as const]));
  return `<div class="wn-card wn-plot"><div class="wn-plot__head"><b>Where they choose to sit</b><span>different positions, not scores</span></div>
    <div class="wn-scatter wn-scatter--pricing" role="group" aria-label="Stores by price level, from cheaper to pricier, and by menu size, from smaller to larger.">
      <i class="wn-scatter__v" style="left:${across(median(levels)).toFixed(2)}%"></i><i class="wn-scatter__h" style="top:${down(median(placed.map(({ row }) => row.items))).toFixed(2)}%"></i>
      <span class="wn-corner">BROAD &amp; VALUE</span><span class="wn-corner wn-corner--right">BROAD &amp; PREMIUM</span><span class="wn-corner wn-corner--low">FOCUSED &amp; VALUE</span><span class="wn-corner wn-corner--low wn-corner--right">FOCUSED &amp; PREMIUM</span>
      ${each(yoursLast(placed.map(({ row }) => row)), (row) => dot(row.store, dotSize(row.items), place.get(row)!, spoken(row), '', chartHueOf(row.store)))}
    </div><p class="wn-plot__note pr-ends"><span>← cheaper on identical products</span><span>pricier on identical products →</span></p><p class="wn-plot__note pr-ends pr-ends--next"><span>↑ broad = more menu items</span><span>↓ focused = fewer</span></p></div>`;
}

function deals(store: Store): string {
  const { share, down, items, depth } = markdowns().find((row) => row.store === store)!;
  if (down === 0) return 'no advertised markdowns observed';
  return share === 1 ? `storewide promotion: ${depth}% off on 100% of items` : `${(share * 100).toFixed(1)}% of menu on advertised markdown (${down} of ${items})`;
}
const alike = (rows: readonly StoreRow[]) => rows.filter(({ store }) => !isYou(store)).toSorted((a, b) => b.shared - a.shared).slice(0, 3);
const alikeCard = ({ store, shared, index }: StoreRow) => `<div class="wn-card pr-alike"><div class="pr-alike__name">${swatch(store, 10, hueOf(store))}<span>${esc(store.name)}</span></div>
  <div class="pr-alike__facts"><b>${shared}</b> matched products<br>Price index ${index!.toFixed(1)} · ${store.miles} mi<br>${deals(store)}<small>read ${readTime(store)}</small></div></div>`;

export const marketSection = (state: State) => `<section id="market">${sectionHead('Your market', `${STORES.length} licensed stores, mapped two ways`, `Every store keeps one colour across the report. <span class="wn-always"><i></i><span>${YOU.name}</span> is always navy.</span>`)}<div data-part="market">${marketView(state)}</div></section>`;

export function marketView(state: State): string {
  const rows = storeRows(state.isTaxedIn);
  const map = each(yoursLast(rows), (row) => dot(row.store, dotSize(row.items), row.store.map, spoken(row), '', chartHueOf(row.store)));
  return `<div class="wn-two">${mapCard('dot size = menu size', map, legend())}${chart()}</div>
  <div class="wn-label wn-label--top">Highest product overlap</div><p class="wn-sub">The three menus most similar to yours, by shared matched products. Overlap measures pricing evidence, not customer preference.</p>
  <div class="wn-three">${each(alike(storeRows(true)), alikeCard)}</div>
  <div class="wn-label wn-label--next">The full field</div><p class="wn-sub">Distance, menu size, overlap with you, and price index. Every store we read a menu for; those we could not are one click away.</p>
  <div class="wn-card" data-part="field">${fieldView(state)}</div>`;
}

export function sortedStores({ stores: { column, isUp, isAll }, isTaxedIn }: State): StoreRow[] {
  const rows = storeRows(isTaxedIn).filter(({ store }) => isAll || store.menu !== 'none').toSorted((a, b) => byName(a.store.name, b.store.name));
  const way = isUp ? 1 : -1;
  if (column === 'name') return isUp ? rows : rows.toReversed();
  const value = (row: StoreRow) => ({ miles: row.store.miles, items: row.items, index: row.index })[column];
  return rows.toSorted((a, b) => {
    const [first, second] = [value(a), value(b)];
    if (first === null || second === null) return Number(first === null) - Number(second === null);
    return way * (first - second);
  });
}

function indexCell({ store, index }: StoreRow, low: number, high: number): string {
  if (store.menu === 'none') return '<span class="pr-quiet">not read</span>';
  if (index === null) return `<span class="pr-quiet${store === TAXED ? '' : ' pr-index--none'}">${store === TAXED ? 'left out' : 'too few for an index'}</span>`;
  const width = Math.max(4, ((index - low) / (high - low)) * 100);
  return `<span class="pr-index"><span class="pr-index__bar"><i class="${isYou(store) ? 'pr-index--you' : ''}" style="--hue:${chartHueOf(store) ?? 0};width:${width.toFixed(1)}%"></i></span>${index.toFixed(1)}</span>`;
}
function versusCell({ store, index, shared, versusYou: { below, same, above } }: StoreRow): string {
  if (isYou(store)) return '<span class="pr-baseline">baseline</span>';
  if (store.menu === 'none') return '<span class="pr-quiet">menu not captured</span>';
  if (index === null) return `<span class="pr-quiet">${store === TAXED ? 'tax-inclusive menu · left out' : `menu read · only ${shared} shared products`}</span>`;
  return `${below} cheaper · ${same} same · ${above} pricier`;
}

const HEADS: readonly (readonly [label: string, column: StoreColumn | null])[] = [['Store', 'name'], ['Distance', 'miles'], ['Menu items', 'items'], ['Matched w/ you', null], ['Price index', 'index'], ['Median price', null], ['vs you (identical items)', null]];
const WORDS: Readonly<Record<StoreColumn, string>> = { name: 'store name', miles: 'distance', items: 'menu items', index: 'price index' };

export function fieldView(state: State): string {
  const { column, isUp, isAll } = state.stores;
  const rows = sortedStores(state);
  const indexes = rows.flatMap(({ index }) => (index === null ? [] : [index]));
  const [low, high] = [Math.min(...indexes), Math.max(...indexes)];
  const letters = column === 'name' ? (isUp ? ' (A–Z)' : ' (Z–A)') : '';
  const head = ([label, own]: (typeof HEADS)[number]) => (own
    ? `<div role="columnheader" aria-sort="${column === own ? (isUp ? 'ascending' : 'descending') : 'none'}"><button type="button"${own === 'index' ? ' class="pr-hint" title="100 is the market median. Lower is cheaper."' : ''} ${act('store-sort', own)}>${label}${column === own ? ` ${isUp ? '▲' : '▼'}` : ''}</button></div>`
    : `<div role="columnheader">${label}</div>`);
  const line = (row: StoreRow) => {
    const { store, items, shared, middle } = row;
    const isRead = store.menu !== 'none';
    return `<div class="wn-row${isYou(store) ? ' wn-row--you' : ''}" role="row"><div role="rowheader" class="pr-store">${swatch(store, 10, hueOf(store))}<span>${esc(store.name)}</span>${isYou(store) ? '<span class="wn-pill wn-pill--you">YOU</span>' : ''}</div>
      <div role="cell" class="pr-muted">${isYou(store) ? '—' : `${store.miles} mi`}</div><div role="cell">${isRead ? items : '—'}</div><div role="cell" class="pr-muted">${isYou(store) || !isRead ? '—' : shared}</div><div role="cell">${indexCell(row, low, high)}</div><div role="cell">${isRead ? money(middle) : '—'}</div><div role="cell" class="wn-say">${versusCell(row)}</div></div>`;
  };
  return `<div class="wn-head wn-head--tall"><b>${isAll ? `All ${rows.length} stores` : `${rows.length} stores with a menu`}</b><span>sorted by ${WORDS[column]}${letters}</span>
    <button class="wn-button wn-button--small wn-head__first" type="button" ${act('no-menu')}>${icon(isAll ? 'eyeOff' : 'eye', 14)}${isAll ? 'Hide stores with no menu' : 'Show 1 store with no menu'}</button><button class="wn-button wn-button--small" type="button" ${act('store-csv')}>${icon('download', 14)}Export CSV</button></div>
  <div class="wn-scroll"><div class="wn-table pr-table--stores" role="table" aria-label="All stores"><div class="wn-row wn-row--head" role="row">${each(HEADS, head)}</div>${each(rows, line)}</div></div>
  ${pager('store', shown(0, 10, rows.length, 'stores'), true, true)}
  <p class="wn-foot wn-foot--tight">Index 100 = market median. Rows marked <b>by category</b> compare product type and package size, not identical products — a category holds different qualities of the same thing, so read them as a ranking and treat differences under ~10 points as noise. A store with no index is not necessarily unread — hover the reason. Stores we read no menu at all for are hidden by default; the button above lists them. They remain counted in the licensed cohort and stay on the map.</p>`;
}

export const storesCsv = (state: State): (string | number)[][] => [
  ['Store', 'Address', 'Distance (mi)', 'Menu items', 'Matched with you', 'Price index', 'Capture status', 'Cheaper than you', 'At your price', 'Pricier than you'],
  ...sortedStores({ ...state, stores: { ...state.stores, isAll: true } }).map(({ store, items, shared, index, versusYou: { below, same, above } }) => {
    const isRead = store.menu !== 'none';
    const isOther = isRead && !isYou(store);
    return [store.name, TOWN, isYou(store) ? '' : store.miles, items, isOther ? shared : '', index ?? '', isRead ? 'ok' : 'failed', isOther ? below : '', isOther ? same : '', isOther ? above : ''];
  }),
];
