import { STORES, isYou, menuOf, readTime, type Listing, type Store } from '../market/menus';
import { byName } from '../market/math';
import { pager, pagesOf } from '../shared/chrome';
import { act, each, esc, select, type Choice } from '../shared/html';
import { icon } from '../shared/icons';
import { swatch } from '../shared/stores';
import { ENOUGH_FOR_SIZE, categoryLines, cutOf, lineOf, matches, mostMatched, sizeLines, sizeOf, type Match } from './compare';
import { ALL_PRODUCTS, type Explorer, type State } from './state';
import { chartHueOf, fullName, gapText, hueOf, money } from './words';

const PAGE = 15;
const isInLine = ({ product }: Match, line: string) => !line || (line.endsWith(' ') ? `${product.category} ` === line : lineOf(product) === line);
const isAt = ({ yours, market }: Match, position: string) => !position || position === (yours.price > market ? 'above' : yours.price < market ? 'below' : 'tie');
const limitOf = (cap: string): number | null => (Number.parseFloat(cap) > 0 ? Number.parseFloat(cap) : null);
const isSold = ({ yours, others }: Match, store: string, most: number | null) =>
  (store ? others.filter((one) => one.store.id === store) : [yours, ...others]).some(({ price }) => most === null || price <= most);
const range = ({ others }: Match) => [Math.min(...others.map(({ price }) => price)), Math.max(...others.map(({ price }) => price))] as const;

const SORTS: Readonly<Record<string, (a: Match, b: Match) => number>> = {
  name: (a, b) => byName(fullName(a), fullName(b)),
  above: (a, b) => Number(a.others.length === 1) - Number(b.others.length === 1) || b.exact - a.exact,
  below: (a, b) => Number(a.others.length === 1) - Number(b.others.length === 1) || a.exact - b.exact,
  range: (a, b) => (range(b)[1] - range(b)[0]) / b.market - (range(a)[1] - range(a)[0]) / a.market,
};

export function foundProducts({ isTaxedIn, explorer: { search, line, store, position, cap, sort } }: Pick<State, 'isTaxedIn' | 'explorer'>): Match[] {
  const words = search.trim().toLowerCase();
  const most = limitOf(cap);
  return matches(isTaxedIn)
    .filter((match) => fullName(match).toLowerCase().includes(words) && isInLine(match, line) && isAt(match, position) && isSold(match, store, most))
    .toSorted(SORTS.name).toSorted(SORTS[sort]);
}

function dealNote({ store, regular, price, deal }: Listing): string {
  if (regular === price || !deal) return '';
  const cut = Math.round((1 - price / regular) * 100);
  if (deal.startsWith('STOREWIDE')) return `<small class="pr-below">${money(price)} (-${cut}%) on sale</small>`;
  const words = isYou(store) ? `storewide -${cut}% off its list price` : deal;
  return `<small class="pr-below">list ${money(regular)}, ${words} − compared at this price</small>`;
}

function everyStore(match: Match): string {
  const all = [match.yours, ...match.others].toSorted((a, b) => a.price - b.price || Number(isYou(a.store)) - Number(isYou(b.store)) || a.store.miles - b.store.miles);
  const [low, high] = [all[0]!.price, all.at(-1)!.price];
  const place = (price: number) => (high === low ? 50 : 4 + ((price - low) / (high - low)) * 92);
  const pin = ({ store, price }: Listing) => `<i class="${isYou(store) ? 'pr-pin--you' : ''}" style="left:${place(price).toFixed(2)}%;--hue:${chartHueOf(store) ?? 0}" title="${esc(store.name)} ${money(price)}"></i>`;
  const row = (one: Listing) => `<div><i class="pr-point${isYou(one.store) ? ' pr-pin--you' : ''}" style="--hue:${chartHueOf(one.store) ?? 0}"></i><span class="pr-listed__name${isYou(one.store) ? ' pr-listed__name--you' : ''}">${esc(one.store.name)}${isYou(one.store) ? ' (you)' : ''} <small>· read ${readTime(one.store)}</small></span><span class="pr-listed__price">${money(one.price)}${dealNote(one)}</span></div>`;
  return `<div class="pr-every"><div class="wn-label">Every store listing it · ${money(low)} to ${money(high)}</div><div class="pr-strip">${each(all, pin)}</div><div class="pr-listed">${each(all, row)}</div></div>`;
}

function productRow(match: Match, open: string): string {
  const { product, yours, others, market, gap } = match;
  const isOpen = product.id === open;
  const onDeal = [yours, ...others].filter((one) => one.regular !== one.price).length;
  const [low, high] = range(match);
  const tag = onDeal ? ` <span class="wn-pill pr-deal">ON DEAL AT ${onDeal} STORE${onDeal > 1 ? 'S' : ''}</span>` : '';
  const list = yours.regular === yours.price ? '' : `<small class="pr-below">${money(yours.regular)} list (-${cutOf(yours)}%)</small>`;
  return `<div class="wn-row wn-row--go${isOpen ? ' wn-row--you' : ''}" role="row" ${act('product', product.id)}><div role="rowheader" class="pr-product"><button type="button" aria-expanded="${isOpen}" ${act('product', product.id)}>${esc(fullName(match))}</button>${tag}<small>${esc(product.brand)}</small></div>
    <div role="cell" class="wn-say">${lineOf(product)}</div><div role="cell" class="pr-you">${money(yours.price)}${list}</div><div role="cell" class="pr-muted">${others.length === 1 ? 'one rival' : money(market)}</div><div role="cell" class="pr-you">${gapText(gap)}</div>
    <div role="cell" class="wn-say">${money(low)}${others.length > 1 ? `–${money(high)}` : ''}</div><div role="cell" class="pr-muted">${others.length}</div><div role="cell" class="pr-more">${icon(isOpen ? 'less' : 'more', 18)}</div></div>${isOpen ? everyStore(match) : ''}`;
}

const POSITIONS: readonly Choice[] = [['', 'All'], ['above', "You're above market"], ['below', "You're below market"], ['tie', 'At market']];
const SORT_NAMES: readonly Choice[] = [['name', 'Product name (A-Z)'], ['above', 'Biggest gap above market'], ['below', 'Biggest gap below market'], ['range', 'Widest market range']];
const lineChoices = (isTaxedIn: boolean): Choice[] => [
  ['', 'All categories'],
  ...mostMatched(categoryLines(isTaxedIn)).map(({ key, matched }): Choice => [`${key} `, `${key} · all sizes (${matched})`]),
  ...mostMatched(sizeLines(isTaxedIn)).filter(({ matched }) => matched >= ENOUGH_FOR_SIZE).map(({ key, matched }): Choice => [key, `${key} (${matched})`]),
];
const rivals = (isTaxedIn: boolean): Choice[] => [['', 'Any store'], ...STORES.filter((store) => !isYou(store) && matches(isTaxedIn).some(({ others }) => others.some((one) => one.store === store))).map(({ id, name }): Choice => [id, name])];

const HEAD = ['Product', 'Category by size', 'You', 'Market median', 'vs market', 'Market range', 'Stores', ''];
export function productsView(state: State): string {
  const { explorer, isTaxedIn } = state;
  const rows = foundProducts(state);
  const last = pagesOf(rows.length, PAGE) - 1;
  const cap = limitOf(explorer.cap);
  const seller = STORES.find(({ id }) => id === explorer.store)?.name ?? 'someone';
  const table = rows.length === 0
    ? '<p class="wn-empty">Nothing matches those filters. Clear the search or pick a different line.</p>'
    : `<div class="wn-scroll"><div class="wn-table pr-table--products" role="table" aria-label="Matched products"><div class="wn-row wn-row--head" role="row">${each(HEAD, (label) => `<div role="columnheader">${label}</div>`)}</div>${each(rows.slice(explorer.page * PAGE, (explorer.page + 1) * PAGE), (match) => productRow(match, explorer.open))}</div></div>`;
  return `<div class="wn-head pr-found"><span>${rows.length} of ${matches(isTaxedIn).length} matched products${cap === null ? '' : ` · ${esc(seller)} sells at ≤ ${money(cap)}`}</span><button class="wn-button wn-button--small wn-head__first" type="button" ${act('product-csv')}>${icon('download', 14)}Export CSV</button></div>
  ${table}${pager('product', `Page ${explorer.page + 1} of ${last + 1}`, explorer.page === 0, explorer.page >= last)}`;
}

const text = (id: string, label: string, value: string, hint: string, kind = '', extra = '') => `<div class="wn-field ${kind}"><label for="${id}">${label}</label><input id="${id}" data-input="${id}" type="text" autocomplete="off" placeholder="${hint}" value="${esc(value)}"${extra}></div>`;
const NUMBER = ' inputmode="decimal"';
const productFilters = ({ explorer, isTaxedIn }: State) => `<div class="wn-filters pr-filters">${text('explorer-search', 'Search', explorer.search, 'Product or brand', 'wn-field--wide')}${select('explorer-line', 'Category by size', lineChoices(isTaxedIn), explorer.line)}${select('explorer-store', 'Competitor', rivals(isTaxedIn), explorer.store)}${select('explorer-position', 'Position', POSITIONS, explorer.position)}${text('explorer-cap', 'Max price $', explorer.cap, 'e.g. 20', '', NUMBER)}${select('explorer-sort', 'Sort', SORT_NAMES, explorer.sort)}<button class="wn-quiet" type="button" ${act('explorer-reset')}>Reset</button></div>`;

const PRESETS = ['5', '10', '15', '20'];
const ENOUGH_ITEMS = 10;
const cheap = (store: Store, cap: number) => menuOf(store).filter(({ price }) => price <= cap).toSorted((a, b) => a.price - b.price);

export const sharedBelow = (isTaxedIn: boolean, store: string, cap: string) => foundProducts({ isTaxedIn, explorer: { ...ALL_PRODUCTS, store, cap } }).length;

function shelf(store: Store, cap: number, isTaxedIn: boolean): string {
  const items = cheap(store, cap);
  const both = isYou(store) || cap === 0 ? 0 : sharedBelow(isTaxedIn, store.id, String(cap));
  const row = ({ product, price }: Listing) => `<span><b>${esc(`${product.brand} ${product.name} ${sizeOf(product)}`)}</b></span><span>${esc(product.brand.toLowerCase())}</span><span>${product.category}</span><span>${sizeOf(product)}</span><span><b>${money(price)}</b></span>`;
  return `<div class="pr-shelf"><div class="wn-head"><b>${esc(store.name)} · ${items.length} products at or below ${money(cap)}</b><span>whole menu, listed prices, cheapest first</span><span class="pr-shelf__buttons">${both ? `<button class="wn-button wn-button--small" type="button" ${act('shelf-both', store.id)}>Compare the ${both} you both carry</button>` : ''}<button class="wn-button wn-button--small" type="button" ${act('shelf', '')}>Close</button></span></div>
    <div class="wn-scroll pr-shelf__scroll"><div class="pr-shelf__list">${each(['Product', 'Brand', 'Category', 'Size', 'Price'], (label) => `<span class="wn-label">${label}</span>`)}${each(items, row)}</div></div></div>`;
}

export function lowRows({ low, isTaxedIn }: State): string {
  const cap = limitOf(low.cap) ?? 0;
  const rows = STORES.filter((store) => menuOf(store).length >= ENOUGH_ITEMS).map((store) => ({ store, count: cheap(store, cap).length, share: cheap(store, cap).length / menuOf(store).length })).toSorted((a, b) => b.count - a.count || b.share - a.share);
  const most = Math.max(1, ...rows.map(({ count }) => count));
  const row = ({ store, count, share }: (typeof rows)[number]) => `<button type="button" class="pr-who${isYou(store) ? ' pr-who--you' : ''}" ${act('shelf', store.id)}>${swatch(store, 9, hueOf(store))}<span>${esc(store.name)}${isYou(store) ? ' (you)' : ''}</span></button><span class="pr-share"><i class="${isYou(store) ? 'pr-pin--you' : ''}" style="--hue:${chartHueOf(store) ?? 0};width:${((count / most) * 100).toFixed(2)}%"></i></span><b>${count}</b><span class="pr-muted">${(share * 100).toFixed(1)}%</span>`;
  const open = STORES.find(({ id }) => id === low.store);
  return `<div class="pr-low"><div class="wn-scroll"><div class="pr-shares pr-shares--low">${each(['Store', `At or below ${money(cap)}`, 'Count', 'Share'], (label) => `<span class="wn-label">${label}</span>`)}${each(rows, row)}</div></div></div>
  <p class="wn-foot wn-foot--tight">Share = the store's products at or below the threshold ÷ all the products we read on its menu (accessories, merch and items with no product category left out), at listed prices. Partial reads are marked; stores with fewer than 10 products are left out. Click a store to list those products.</p>${open ? shelf(open, cap, isTaxedIn) : ''}`;
}
export const presets = (cap: string) => each(PRESETS, (value) => `<button type="button" aria-pressed="${value === cap}" ${act('low-cap', value)}>$${value}</button>`);
const lowFilters = ({ low }: State) => `<div class="wn-filters">${text('low-cap', 'Price threshold $', low.cap, '10', 'pr-cap', NUMBER)}<div class="pr-chips pr-chips--in" role="group" aria-label="Price threshold" data-part="presets">${presets(low.cap)}</div></div>`;

export function explorerView(state: State): string {
  const { isFull, isTaxedIn, isLow } = state;
  const basis = `Prices: <b>listed</b>${isFull ? '' : " (each store's menu price, before tax)"}.${!isFull && !isTaxedIn ? ' Tax-inclusive menus left out.' : ''} The explorer always compares <b>identical products</b>.`;
  return `<div class="wn-eyebrow">Product explorer</div><h2>Same products, side by side</h2><p class="pr-basis">${basis}</p><p class="wn-lede">Every product you and at least one competitor both sell. Market median and range cover competitor prices only, so your price can sit outside the range.</p>
  <div class="wn-tabs"><button type="button" aria-pressed="${!isLow}" ${act('explorer-view', 'products')}>Compare products</button><button type="button" aria-pressed="${isLow}" ${act('explorer-view', 'low')}>Low-price availability</button></div>
  <div class="wn-card">${isLow ? `${lowFilters(state)}<div data-part="low">${lowRows(state)}</div>` : `${productFilters(state)}<div data-part="found">${productsView(state)}</div>`}</div>`;
}

export const productsCsv = (state: { isTaxedIn: boolean; explorer: Explorer }): (string | number)[][] => [
  ['Product', 'Brand', 'Category by size', 'Your price', 'Market median', 'Diff %', 'Market min', 'Market max', 'Competing stores'],
  ...foundProducts(state).map((match) => [fullName(match), match.product.brand, lineOf(match.product), match.yours.price, Number(match.market.toFixed(2)), match.gap, ...range(match), match.others.length]),
];
