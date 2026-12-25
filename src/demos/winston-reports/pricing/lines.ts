import { YOU, menuOf } from '../market/menus';
import { byName } from '../market/math';
import { pager, shown } from '../shared/chrome';
import { act, each } from '../shared/html';
import { icon } from '../shared/icons';
import { ENOUGH, ENOUGH_FOR_SIZE, categoryLines, fullCategories, fullSizes, isSplit, mostMatched, sizeLines, type FullRow, type LineRow, type Match, type SizeRow } from './compare';
import { biggestFirst, fullLabel } from './insights';
import type { LineColumn, SizeColumn, State } from './state';
import { aboveOrBelow, fullName, gapBar, gapText, money, side, signed, three } from './words';

const MINE = menuOf(YOU).length;

const chips = (names: readonly (readonly [value: string, label: string])[], chosen: string) =>
  `<div class="pr-chips" role="group" aria-label="Category">${each([['', 'All categories'] as const, ...names], ([value, label]) => `<button type="button" aria-pressed="${value === chosen}" ${act('line-category', value)}>${label}</button>`)}</div>`;

const COLUMNS: readonly (readonly [LineColumn, string])[] = [['key', 'Category'], ['matched', 'Matched'], ['yours', 'Your median'], ['market', 'Market median'], ['gap', 'vs market'], ['typical', 'Typical item']];
const sorted = <T>(rows: readonly T[], isUp: boolean, value: (row: T) => string | number) =>
  rows.toSorted((a, b) => {
    const [first, second] = [value(a), value(b)];
    return (isUp ? 1 : -1) * (typeof first === 'string' ? byName(first, String(second)) : first - Number(second));
  });

const splitMark = '<em class="pr-above">*</em>';
const lineRow = (row: LineRow, isOpen: boolean) => `<div class="wn-row wn-row--go${isOpen ? ' wn-row--you' : ''}" role="row" ${act('drill', row.key)}><div role="rowheader"><button class="wn-name" type="button" ${act('drill', row.key)}>${row.key}${row.matched < ENOUGH ? '<span class="pr-thin">thin</span>' : ''}</button></div>
  <div role="cell" class="pr-muted">${row.matched}</div><div role="cell"><span class="pr-strong">${money(row.yours)}</span></div><div role="cell" class="pr-muted">${money(row.market)}</div>
  <div role="cell" class="pr-gap"><span class="pr-gap__track">${gapBar(row.gap)}</span>${gapText(row.gap)}</div><div role="cell" class="pr-small">${gapText(row.typical)}${isSplit(row) ? ` ${splitMark}` : ''}</div><div role="cell" class="pr-small">${three(row.below, row.same, row.above, '<i class="pr-slash"> / </i>')}</div></div>`;

function drill(row: LineRow, isSizes: boolean): string {
  const split = isSplit(row);
  const typical = split
    ? `, but on a typical item you are ${aboveOrBelow(row.typical)} it`
    : `, and ${aboveOrBelow(row.typical)} it on a typical item`;
  const why = split ? ' The basket reads below because the products you undercut are the expensive ones.' : '';
  const story = `<p>${row.key} runs ${aboveOrBelow(row.gap)} the market median across ${row.matched} matched products${typical}: ${row.below} where you are cheaper, ${row.same} level, ${row.above} where you are pricier.${why} Too few matched products to read as a position.</p>`;
  const widest = row.products.toSorted((a, b) => Math.abs(b.exact) - Math.abs(a.exact)).slice(0, 8);
  const most = Math.max(...widest.map(({ gap }) => Math.abs(gap)), 1);
  const item = (match: Match) => `<div class="pr-drill__row"><span><button type="button" ${act('find', fullName(match))}>${fullName(match)}</button></span><span><b>${money(match.yours.price)}</b></span><span class="pr-muted">${match.others.length === 1 ? 'one rival' : money(match.market)}</span>
    <span class="pr-drill__gap"><i><b class="pr-fill--${side(match.gap)}" style="width:${Math.max(4, (Math.abs(match.gap) / most) * 100).toFixed(1)}%"></b></i><b class="pr-${side(match.gap)}">${signed(match.gap)}</b></span><span class="pr-muted">${match.others.length}</span></div>`;
  return `<div class="wn-card pr-drill"><div class="pr-drill__head"><b>${row.key}</b><small>${row.matched} matched · your median ${money(row.yours)} vs market ${money(row.market)} · typical item ${signed(row.typical)}${split ? ' *' : ''}</small>
    <button class="wn-button wn-button--small" type="button" ${act('explore', isSizes ? row.key : `${row.category} `)}>Open in explorer${icon('down', 14)}</button><button class="wn-quiet" type="button" ${act('drill', '')}>Clear</button></div>
    ${isSizes ? '' : story}<div class="wn-label">Widest gaps in this ${isSizes ? 'line' : 'category'}</div>
    <div class="wn-scroll"><div class="pr-drill__table"><div class="pr-drill__row pr-drill__row--head"><span>Product</span><span>You</span><span>Market median</span><span>Gap vs median</span><span>Stores</span></div>${each(widest, item)}</div></div></div>`;
}

export const lineRows = ({ isTaxedIn, lines }: Pick<State, 'isTaxedIn' | 'lines'>): LineRow[] => {
  const all = lines.isSizes ? sizeLines(isTaxedIn).filter(({ matched, category }) => matched >= ENOUGH_FOR_SIZE && (!lines.category || category === lines.category)) : categoryLines(isTaxedIn);
  return sorted(all, lines.isUp, (row) => row[lines.column]);
};

function identicalView(state: State): string {
  const { lines, isTaxedIn } = state;
  const rows = lineRows(state);
  const sizes = sizeLines(isTaxedIn);
  const small = sizes.filter(({ matched }) => matched < ENOUGH_FOR_SIZE);
  const big = mostMatched(categoryLines(isTaxedIn)).filter(({ key }) => sizes.some(({ category, matched }) => category === key && matched >= ENOUGH_FOR_SIZE));
  const title = lines.isSizes ? `${rows.length} ${rows.length === 1 ? 'category' : 'categories'} by size with ${ENOUGH_FOR_SIZE}+ matched products` : `${rows.length} categories · every matched product`;
  const hidden = lines.isSizes ? `<span class="pr-hidden">Below the ${ENOUGH_FOR_SIZE}-product floor and folded into the category totals: ${small.map(({ key, matched }) => `${key} (${matched})`).join(', ')}. They remain in the product explorer.</span>` : '<span class="pr-hidden"></span>';
  const split = rows.filter(isSplit).map(({ key }) => key);
  const note = split.length ? ` ${splitMark} They point opposite ways on ${split.join(', ')} — you undercut the market on the products that carry the basket, and sit above it on most of the rest.` : '';
  const head = ([column, label]: (typeof COLUMNS)[number]) => `<div role="columnheader" aria-sort="${lines.column === column ? (lines.isUp ? 'ascending' : 'descending') : 'none'}"><button type="button"${column === 'typical' ? ' class="pr-hint" title="The middle gap of the products where you and the market differ."' : ''} ${act('line-sort', column)}>${column === 'key' && lines.isSizes ? 'Category by size' : label}${lines.column === column ? ` ${lines.isUp ? '▲' : '▼'}` : ''}</button></div>`;
  const open = rows.find(({ key }) => key === lines.open);
  return `${lines.isSizes ? chips(big.map(({ key }) => [key, key]), lines.category) : ''}<div class="wn-card"><div class="wn-head pr-lines__head"><b>${title}</b><button class="wn-button wn-button--small wn-head__first" type="button" ${act('line-csv')}>${icon('download', 14)}Export CSV</button>${hidden}</div>
    <div class="wn-scroll"><div class="wn-table pr-table--lines" role="table" aria-label="${title}"><div class="wn-row wn-row--head" role="row">${each(COLUMNS, head)}<div role="columnheader">Below / same / above</div></div>${each(rows, (row) => lineRow(row, row === open))}</div></div>
    <p class="wn-foot pr-foot">VS MARKET is the basket index: it is dollar-weighted, so the expensive products move it most. TYPICAL ITEM is the median gap where you and the market differ, with every product counting once. They answer different questions and need not agree.${note}</p></div>${open ? drill(open, lines.isSizes) : ''}`;
}

const FULL_NOTE = '<p class="wn-foot pr-foot">Compared by category and size, not product for product. A category holds different qualities of the same thing — 1g concentrate spans live rosin and distillate — so read the market range, not the single figure. <b>approx</b> marks a size too few stores price to state a number; <b>capped</b> marks a gap too large for the bucket to state.</p>';
const fullRow = (row: FullRow) => `<div class="wn-row wn-row--go" role="row" ${act('sizes-of', row.category)}><div role="rowheader"><button class="wn-name" type="button" ${act('sizes-of', row.category)}>${fullLabel(row.category)}</button></div><div role="cell">${row.items}</div><div role="cell" class="pr-faint">${row.sizes.length}</div><div role="cell" class="pr-faint">${row.stores}</div>
  <div role="cell" class="pr-wide">${three(row.below, row.same, row.above, ' / ')}</div><div role="cell" class="pr-strong">${gapText(row.gap)}</div></div>`;
const cents = (value: number) => {
  const isHalf = Number.isInteger(value * 8) && !Number.isInteger(value * 4);
  return money(isHalf ? (2 * Math.round(value * 50)) / 100 : Number(value.toFixed(2)));
};
const sizeName = (category: string) => (category === 'Concentrates' ? 'Extract' : category);
const sizeRow = (row: SizeRow) => `<div class="wn-row" role="row"><div role="rowheader">${sizeName(row.category)}</div><div role="cell">${row.size.replaceAll(' ', '')}</div><div role="cell">${cents(row.yours)}</div><div role="cell">${cents(row.market)}</div><div role="cell" class="pr-faint">${cents(row.range[0])}–${cents(row.range[1])}</div><div role="cell" class="pr-faint">${row.stores}</div>
  <div role="cell" class="pr-strong">${gapText(row.gap)}<small><span class="wn-pill pr-approx">approx</span></small></div></div>`;

function fullView({ isTaxedIn, lines }: State): string {
  const all = fullSizes(isTaxedIn);
  const categories = fullCategories(all).toSorted((a, b) => byName(fullLabel(a.category), fullLabel(b.category)));
  if (!lines.isSizes) {
    return `<div class="wn-card"><div class="wn-head"><b>${categories.length} categories</b><span>full menu · ${MINE} of your ${MINE} products (100%)</span></div>
    <div class="wn-scroll"><div class="wn-table pr-table--full" role="table" aria-label="Your full menu, by category"><div class="wn-row wn-row--head" role="row">${each(['Category', 'Your products', 'Sizes', 'Stores', 'Sizes below / at / above', 'Gap'], (label) => `<div role="columnheader"${label.startsWith('Sizes ') ? ' class="pr-wide"' : ''}>${label}</div>`)}</div>${each(categories, fullRow)}</div></div>${FULL_NOTE}</div>`;
  }
  const value = (row: SizeRow) => ({ category: `${sizeName(row.category)} ${row.size}`, size: Number.parseFloat(row.size), stores: row.stores, gap: row.gap })[lines.sizeColumn];
  const rows = sorted(all.filter(({ category }) => !lines.category || category === lines.category), lines.isSizeUp, value);
  const head = (label: string, column?: SizeColumn) => (column ? `<div role="columnheader"><button type="button" ${act('size-sort', column)}>${label}${lines.sizeColumn === column ? ` ${lines.isSizeUp ? '▲' : '▼'}` : ''}</button></div>` : `<div role="columnheader">${label}</div>`);
  return `${chips(biggestFirst(categories).map(({ category }) => [category, fullLabel(category)]), lines.category)}<div class="wn-card"><div class="wn-head"><b>${rows.length} sizes</b><span>by product type and package size · ${MINE} of your ${MINE} products (100%)</span></div>
    <div class="wn-scroll"><div class="wn-table pr-table--full pr-table--sizes" role="table" aria-label="Your full menu, by size"><div class="wn-row wn-row--head" role="row">${head('Category', 'category')}${head('Size', 'size')}${head('You')}${head('Market')}${head('Market range')}${head('Stores', 'stores')}${head('Gap', 'gap')}</div>${each(rows, sizeRow)}</div></div>
    ${pager('size', shown(0, 25, rows.length), true, true)}${FULL_NOTE}</div>`;
}

export function linesView(state: State): string {
  const { isFull, isTaxedIn, lines } = state;
  const leftOut = isTaxedIn ? '' : ' Tax-inclusive menus left out.';
  const basis = isFull ? `Prices: <b>listed</b> · compared across <b>full menus</b> by type and package size.${leftOut}` : `Prices: <b>listed</b> (each store's menu price, before tax).${leftOut}`;
  const lede = isFull
    ? "Every product you sell against every competitor's products of the same <b>type and package size</b> - not only the ones you both carry. It shows where your menu sits in its market (price level); for what the same product costs elsewhere, switch the snapshot to <b>Identical products</b> or use the product explorer below."
    : 'Categories give the broad read; categories by size (category × package size) are the fair fight, since a 1g cart and a half-gram pre-roll compete in different games. Two readings sit side by side: <b>vs market</b> is the basket index, so the expensive products move it most, and <b>typical item</b> is the median gap with every product counting once. Both compare identical products, so either can differ from comparing the two medians — and where they point opposite ways the row is marked. Click a row to drill in.';
  return `<div class="wn-eyebrow">${isFull ? 'Categories &amp; package sizes · full menu' : 'Categories &amp; categories by size'}</div><h2>Where you sit above and below</h2><p class="pr-basis">${basis}</p><p class="wn-lede">${lede}</p>
  <div class="wn-tabs"><button type="button" aria-pressed="${!lines.isSizes}" ${act('line-view', 'categories')}>Categories</button><button type="button" aria-pressed="${lines.isSizes}" ${act('line-view', 'sizes')}>Categories by size</button></div>
  ${isFull ? fullView(state) : identicalView(state)}`;
}

export const linesCsv = (state: State): (string | number)[][] => [
  ['Category', 'Matched products', 'Your median', 'Market median', 'Index vs market', 'Typical item gap %', 'Products behind typical item', 'You below', 'At', 'You above'],
  ...lineRows(state).map((row) => [row.key, row.matched, row.yours, Number(row.market.toFixed(2)), Number((100 + row.gap).toFixed(1)), row.typical, row.typicalOf, row.below, row.same, row.above]),
];
