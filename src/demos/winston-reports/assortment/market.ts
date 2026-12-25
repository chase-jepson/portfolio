import { NEARBY, STORES, YOU, isYou, menuOf, readTime, type Store } from '../market/menus';
import { byName, median, unique } from '../market/math';
import { pager, sectionHead, shown } from '../shared/chrome';
import { act, each, esc } from '../shared/html';
import { icon } from '../shared/icons';
import { dot, legend, mapCard, swatch } from '../shared/stores';
import type { Column, MarketView } from './state';

interface Row {
  store: Store;
  items: number | null;
  categories: number | null;
  brands: number | null;
}
const isRead = (store: Store) => store.menu === 'full';
export const ROWS: readonly Row[] = STORES.map((store) => {
  const menu = menuOf(store);
  if (!isRead(store)) return { store, items: null, categories: null, brands: null };
  return { store, items: menu.length, categories: unique(menu.map(({ product }) => product.category)).length, brands: unique(menu.map(({ product }) => product.brand)).length };
});
const rowOf = (id: string) => ROWS.find(({ store }) => store.id === id)!;
const DEEPEST = Math.max(...ROWS.map(({ items }) => items ?? 0));
const BY_ITEMS = ROWS.filter(({ items }) => items !== null).toSorted((a, b) => b.items! - a.items!);
export const dotSize = (items: number | null) => Math.round(7 + 13 * Math.sqrt((items ?? 0) / DEEPEST));

const spoken = ({ store, items }: Row) =>
  `${store.name}: ${items ?? '—'} menu items. ${items === null ? 'Menu not readable. Show capture details.' : 'Open captured products.'}`;
const YOURS_LAST = [...ROWS.slice(1), ROWS[0]!];
const dots = (rows: readonly Row[], place: (row: Row) => readonly [number, number]) =>
  each(rows, (row) => dot(row.store, dotSize(row.items), place(row), spoken(row), act('store', row.store.id)));

const TOP = 80;
const upFrom = (items: number) => 10 + 80 * (1 - items / TOP);
const compared = YOURS_LAST.filter(({ items }) => items !== null);
const near = compared.filter(({ store }) => !isYou(store));

const chart = `<div class="wn-card wn-plot">
  <div class="wn-plot__head"><b>Where they choose to sit</b><span>Ranked menu coverage</span></div>
  <div class="wn-scatter" role="group" aria-label="Assortment scatter: ranked menu coverage increases from left to right; total menu items increase from bottom to top.">
    <i class="wn-scatter__v" style="left:${median(near.map(({ store }) => store.across!)).toFixed(2)}%"></i><i class="wn-scatter__h" style="top:${upFrom(median(near.map(({ items }) => items!)))}%"></i>
    <span class="wn-corner">NARROW &amp; DEEP</span><span class="wn-corner wn-corner--right">WIDE &amp; DEEP</span><span class="wn-corner wn-corner--low">NARROW &amp; SHALLOW</span><span class="wn-corner wn-corner--low wn-corner--right">WIDE &amp; SHALLOW</span>
    ${dots(compared, ({ store, items }) => [store.across!, upFrom(items!)])}
  </div>
  <p class="wn-plot__note">Stores toward the top right have larger menus and a wider selection across categories. Stores toward the bottom left have smaller menus and a more limited selection across categories.</p>
</div>`;

const closest = NEARBY.toSorted((a, b) => a.miles - b.miles)[0]!;
const deepest = BY_ITEMS.find(({ store }) => !isYou(store))!.store;
const widestPlace = Math.max(...near.map(({ store }) => store.across!));
const [widest, ...tied] = near.filter(({ store }) => store.across === widestPlace).map(({ store }) => store);

function card(role: string, store: Store, ties: readonly Store[] = []): string {
  const { items, categories } = rowOf(store.id);
  const tie = ties.length === 0 ? '' : `<details class="wn-tie"><summary>Tied with ${ties.length} other store${ties.length > 1 ? 's' : ''}</summary>${each(ties, ({ id, name }) => `<button class="wn-quiet" type="button" ${act('store', id)}>${esc(name)}</button>`)}</details>`;
  return `<div class="wn-card wn-best"><div class="wn-label">${role}</div><div class="wn-best__name">${swatch(store, 10)}<span>${esc(store.name)}</span></div>
    <div class="wn-best__facts">${store.miles} mi · ${items} menu items · ${categories} categories<small>read ${readTime(store)}</small></div>${tie}
    <button class="wn-textlink" type="button" ${act('store', store.id)}>View menu</button></div>`;
}

const COLUMNS: readonly (readonly [Column, string])[] = [['name', 'Store'], ['miles', 'Distance'], ['items', 'Menu items'], ['categories', 'Categories'], ['brands', 'Brands']];
const valueOf = (row: Row, column: Exclude<Column, 'name'>) => (column === 'miles' ? row.store.miles : row[column]);

export function sortedRows({ column, isUp, isAll }: MarketView): Row[] {
  const rows = ROWS.filter(({ items }) => isAll || items !== null).toSorted((a, b) => byName(a.store.name, b.store.name));
  const way = isUp ? 1 : -1;
  if (column === 'name') return isUp ? rows : rows.toReversed();
  return rows.toSorted((a, b) => {
    const [first, second] = [valueOf(a, column), valueOf(b, column)];
    if (first === null || second === null) return Number(first === null) - Number(second === null);
    return way * (first - second);
  });
}

const count = (value: number | null) => value ?? '—';
const tableRow = (row: Row) => {
  const { store, items } = row;
  const open = items === null ? '—' : `<button class="wn-count" type="button" ${act('store', store.id)}>${items}</button>`;
  const pill = isYou(store) ? '<span class="wn-pill wn-pill--you">YOU</span>' : '';
  const note = items === null ? '<span class="wn-pill">Menu not readable</span>' : '';
  return `<div class="wn-row${isYou(store) ? ' wn-row--you' : ''}" role="row"><div role="cell" class="wn-row__store">${swatch(store, 11)}<div>${pill ? `<p>${esc(store.name)}${pill}</p>` : `<span>${esc(store.name)}</span>`}${note}</div></div>
    <div role="cell">${isYou(store) ? '—' : `${store.miles} mi`}</div><div role="cell">${open}</div><div role="cell">${count(row.categories)}</div><div role="cell">${count(row.brands)}</div></div>`;
};

const SORT_WORDS: Readonly<Record<Column, string>> = { name: 'store', miles: 'distance', items: 'menu items', categories: 'categories', brands: 'brands' };
export function fieldTable(view: MarketView): string {
  const rows = sortedRows(view);
  const hidden = ROWS.filter(({ items }) => items === null).length;
  const mark = (column: Column) => (view.column === column ? ` ${view.isUp ? '▲' : '▼'}` : '');
  const sortOf = (column: Column) => (view.column === column ? (view.isUp ? 'ascending' : 'descending') : 'none');
  const letters = view.column === 'name' ? (view.isUp ? ' (A–Z)' : ' (Z–A)') : '';
  return `<div class="wn-head"><b>${rows.length} storefronts</b><span>sorted by ${SORT_WORDS[view.column]}${letters}</span>
    <button class="wn-button wn-button--small wn-head__first" type="button" ${act('unreadable')}>${view.isAll ? 'Hide unreadable menus' : `Show ${hidden} unreadable menus`}</button>
    <button class="wn-quiet" type="button" ${act('market-reset')}>Reset filters</button>
    <button class="wn-button wn-button--small" type="button" ${act('market-csv')}>${icon('download', 14)}Export CSV</button></div>
  <div class="wn-scroll" tabindex="0" role="region" aria-label="All stores"><div class="wn-table wn-table--market" role="table">
    <div class="wn-row wn-row--head" role="row">${each(COLUMNS, ([column, label]) => `<div role="columnheader" aria-sort="${sortOf(column)}"><button type="button" ${act('sort', column)}>${label}${mark(column)}</button></div>`)}</div>
    ${each(rows, tableRow)}</div></div>
  ${pager('market', shown(0, 10, rows.length, 'stores'), true, true)}
  <p class="wn-foot wn-foot--tight">Every storefront stays visible. Competitor menus below 30 distinct items, incomplete menus, and unavailable menus are left out of comparisons and ranks. Your store is always retained. Unclassified items stay visible as Other and do not count as additional variety.</p>`;
}

export const marketCsv = (view: MarketView): (string | number)[][] => [
  ['Store', 'Distance (mi)', 'Menu items', 'Recognized categories', 'Brands', 'Coverage', 'Read time'],
  ...sortedRows(view).map(({ store, items, categories, brands }) => [
    store.name, store.miles, items ?? '', categories ?? '', brands ?? '',
    items === null ? 'Menu not readable' : 'Menu read', store.read && items !== null ? `2026-03-13T${store.read}:00+00:00` : '',
  ]),
];

export function tipOf(id: string): string {
  const { store, items, categories } = rowOf(id);
  const rank = BY_ITEMS.findIndex((row) => row.store === store) + 1;
  const place = items === null ? 'Not benchmarked: incomplete or unavailable menu' : `Depth rank #${rank} of ${BY_ITEMS.length}`;
  const status = items === null ? 'Menu not readable' : 'Menu read';
  return `<strong>${esc(store.name)}${isYou(store) ? ' (you)' : ''}</strong><div><b>${count(items)} menu items</b><br>${count(categories)} categories carried</div><div>${place}</div><div>${status} · ${items === null && !store.read ? 'Read time unavailable' : readTime(store)}</div>`;
}

export const marketSection = (view: MarketView) => `<section id="market">
  ${sectionHead('Your market', `${STORES.length} nearby stores, mapped two ways`, `Every store keeps one colour across the report. <span class="wn-always"><i></i><span>${YOU.name}</span> is always navy.</span>`)}
  <div class="wn-two">${mapCard('dot size = menu items', dots(YOURS_LAST, ({ store }) => store.map), legend())}${chart}</div>
  <div class="wn-label wn-label--top">Competitor benchmarks</div><p class="wn-sub">Three views of ${NEARBY.length} usable competitor menus with at least 30 distinct items. A store can lead more than one measure.</p>
  <div class="wn-three">${card('Closest readable menu', closest)}${card('Deepest assortment', deepest)}${card('Widest assortment', widest!, tied)}</div>
  <div class="wn-label wn-label--next">The full field</div><p class="wn-sub">Distance, menu items, categories, and brands for every nearby storefront.</p>
  <div class="wn-card" data-part="market">${fieldTable(view)}</div>
</section>`;
