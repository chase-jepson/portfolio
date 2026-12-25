import { NEARBY } from '../market/menus';
import { signedPercent } from '../market/math';
import { sectionHead } from '../shared/chrome';
import { act, each, esc, select, type Choice } from '../shared/html';
import {
  CATEGORIES, NOT_STATED, categoryCounts, needsType, packsOf, rangeCounts, sizesOf, typeCounts, typeSupport, typesOf, yourUnknowns, type Count, type Slice,
} from './counts';
import type { TypesView } from './state';
import { difference, isDosed, isUnknown, packLabel, rounded, sliceTitle } from './words';

const same = (names: readonly string[]): Choice[] => names.map((name) => [name, name]);
const counted = (kind: string, side: string, name: string, text: string | number, isNone = false) =>
  `<button class="wn-count" type="button" ${act(`${kind}-${side}`, name)}${isNone ? ' disabled' : ''}>${text}</button>`;
const carried = (kind: string, row: Count) => counted(kind, 'carry', row.name, `${row.carriers} of ${row.stores.length} stores`, row.carriers === 0);
const nameCell = (kind: string, name: string) => `<div role="rowheader"><button class="wn-name" type="button" ${act(`${kind}-all`, name)}>${esc(name)}</button></div>`;
const goCell = '<div class="wn-go" aria-hidden="true">›</div>';
const headRow = (labels: readonly string[]) =>
  `<div class="wn-row wn-row--head" role="row">${each(labels, (label) => `<div role="columnheader">${label}</div>`)}<div></div></div>`;

const COMPARE_HEAD = ['Your items', 'Typical competitor', 'Your selection', 'vs median', 'Competitors carrying it'];
function versus({ yours, typical }: Count): string {
  const share = typical === 0 ? (yours === 0 ? 0 : null) : (yours - typical) / typical;
  if (share === null) return '<span class="wn-gap">—</span>';
  const side = share > 0 ? ' wn-gap--more' : share < 0 ? ' wn-gap--fewer' : '';
  return `<span class="wn-gap${side}">${signedPercent(share)}</span>`;
}

const row = (kind: string, inner: string, name: string, extra = '') => `<div class="wn-row wn-row--go${extra}" role="row" ${act(`${kind}-all`, name)}>${inner}${goCell}</div>`;

const compareRow = (kind: string, item: Count, isMarked: boolean) => row(kind, `${nameCell(kind, item.name)}
  <div role="cell">${counted(kind, 'yours', item.name, item.yours, item.yours === 0)}</div>
  <div role="cell">${counted(kind, 'typical', item.name, rounded(item.typical))}</div>
  <div role="cell" class="wn-say">${difference(item.yours, item.typical)}</div><div role="cell">${versus(item)}</div>
  <div role="cell">${carried(kind, item)}</div>`, item.name, isMarked ? ' wn-row--you' : '');

const unsureRow = (item: Count, unknown: number) => row('type', `${nameCell('type', item.name)}
  <div role="cell">${counted('type', 'yours', item.name, item.yours, item.yours === 0)}${isUnknown(item.name) ? '' : '<small>known items</small>'}</div>
  <div role="cell">${isUnknown(item.name) ? '—' : counted('type', 'typical', item.name, rounded(item.typical))}</div>
  <div role="cell" class="wn-say">${isUnknown(item.name) ? 'Not benchmarked' : `${unknown} of your items unclassified`}</div>
  <div role="cell"><span class="wn-gap">—</span></div>
  <div role="cell">${carried('type', item)}${isUnknown(item.name) ? '<small>observed, not benchmarked</small>' : ''}</div>`, item.name);

const categoryPanel = (marked: string) => `<div class="wn-head"><b>Your menu, by category</b><span>${CATEGORIES.length} categories</span></div>
  <div class="wn-scroll"><div class="wn-table wn-table--compare" role="table" aria-label="Your menu, by category">${headRow(['Category', ...COMPARE_HEAD])}${each(categoryCounts(), (item) => compareRow('category', item, item.name === marked))}</div></div>
  <p class="wn-foot">Typical competitor is the median item count per eligible menu. Displayed medians are rounded; comparisons use precise values.</p>`;

function typesPanel(category: string): string {
  const unknown = yourUnknowns(category);
  const { stores, leftOut } = typeSupport(category);
  const left = leftOut.length;
  const rows = typeCounts(category);
  const support = `${stores.length} competitor menus support this subcategory comparison.${left ? ` ${left} have partial subcategory data and are left out of benchmarks.` : ''}`;
  const list = left && `<details class="wn-fold"><summary>See ${left} menus left out of this subcategory benchmark</summary><ul>${each(leftOut, (one) => `<li><b>${esc(one.store.name)}</b> · Partial subcategory data · ${one.unknown} unclassified items · left out of benchmark</li>`)}</ul></details>`;
  return `<div class="wn-filters">${select('type-category', 'Category', same(CATEGORIES), category)}<span class="wn-filters__note">Choose a subcategory to see its products.</span></div>
  <div class="wn-head"><b>${category} subcategories</b><span>${rows.length} subcategories · full menus</span></div>
  <div class="wn-scroll"><div class="wn-table wn-table--compare" role="table" aria-label="${category} subcategories">${headRow(['Subcategory', ...COMPARE_HEAD])}${each(rows, (item) => (unknown ? unsureRow(item, unknown) : compareRow('type', item, false)))}</div></div>
  <div class="wn-support"><div>${support}</div>${list || ''}<button class="wn-textlink wn-textlink--plain" type="button" ${act('browse', category)}>Browse all observed ${category.toLowerCase()} products</button></div>`;
}

export const compareView = ({ isTypes, category }: TypesView) => `<div class="wn-tabs"><button type="button" aria-pressed="${!isTypes}" ${act('view', 'categories')}>Categories</button><button type="button" aria-pressed="${isTypes}" ${act('view', 'types')}>Subcategories</button><button type="button" ${act('types-reset')}>Reset filters</button></div>
  <div class="wn-card">${isTypes ? typesPanel(category) : categoryPanel(category)}</div>`;

export const compareSection = (view: TypesView) => `<section id="categories">
  ${sectionHead('Assortment', 'Compare categories and subcategories', 'See how many items you carry beside a typical competitor. Select a category to explore the types within it, or open a count to see its products.')}
  <div data-part="types">${compareView(view)}</div></section>`;

const bar = (label: string, value: number, most: number, kind: string) =>
  `<div class="wn-bars__line"><span>${label}</span><div><i class="wn-bars__${kind}" style="width:${(value / most) * 100}%"></i></div></div>`;

function rangeRow(item: Count, most: number, isUnsure: boolean): string {
  const words = difference(item.yours, item.typical, isUnsure ? 'fewer identified items · not a confirmed gap' : 'fewer items');
  return row('range', `${nameCell('range', item.name)}
  <div role="cell">${counted('range', 'yours', item.name, item.yours, item.yours === 0)}</div><div role="cell">${counted('range', 'typical', item.name, rounded(item.typical))}</div>
  <div role="cell"><div class="wn-bars" role="img" aria-label="Your items: ${item.yours}. Typical competitor: ${rounded(item.typical)}.">${bar('You', item.yours, most, 'you')}${bar('Typical', item.typical, most, 'typical')}<small>${words}</small></div></div>
  <div role="cell">${carried('range', item)}</div>`, item.name);
}

function rangesNote(slice: Slice): string {
  const { category, type } = slice;
  const unknown = type ? yourUnknowns(category) : 0;
  const yours = categoryCounts().find(({ name }) => name === category)!.yours;
  const unsure = unknown ? `${unknown} of your ${yours} ${category.toLowerCase()} have no identified subcategory, and some may belong here: a lower count than a typical competitor is not a confirmed gap. ` : '';
  const stores = type ? typeSupport(category).stores.length : NEARBY.length;
  const doses = isDosed(category) ? ' Doses are the total in the package, not per piece.' : '';
  return `${unsure}${stores} of ${NEARBY.length} competitor menus support this comparison: those with a readable size and price on nearly all of their items in this ${type ? 'subcategory' : 'category'}. Only their readable items are counted.${doses} A range includes its lower price and excludes its upper price. Typical competitor includes supporting stores with no items in that range.`;
}

const sizeLabel = (category: string, { size, stores, yours }: ReturnType<typeof sizesOf>[number]) =>
  `${size}${isDosed(category) ? ' total' : ''} (${stores} store${stores === 1 ? '' : 's'}${yours ? ', you' : ''})`;

export function rangesView(slice: Slice): string {
  const isWaiting = needsType(slice);
  const rows = rangeCounts(slice);
  const most = Math.max(1, ...rows.flatMap(({ yours, typical }) => [yours, typical]));
  const isUnsure = slice.type !== '' && yourUnknowns(slice.category) > 0;
  const sizes: Choice[] = isWaiting ? [['', 'Choose a pre-roll type first']] : sizesOf(slice).map((one) => [one.size, sizeLabel(slice.category, one)]);
  const packs: Choice[] = isWaiting ? [] : packsOf(slice).map((pack) => [String(pack ?? NOT_STATED), packLabel(pack)]);
  const table = isWaiting
    ? '<p class="wn-empty">Choose infused or non-infused pre-rolls to compare package sizes and price ranges.</p>'
    : `<div class="wn-scroll"><div class="wn-table wn-table--ranges" role="table" aria-label="Items by price range">${headRow(['Posted price range', 'Your items', 'Typical competitor', 'Items by price range', 'Competitors carrying it'])}${each(rows, (item) => rangeRow(item, most, isUnsure))}</div></div>`;
  return `<div class="wn-filters wn-filters--four">${select('range-category', 'Category', same(CATEGORIES), slice.category)}${select('range-type', 'Subcategory', [['', 'All subcategories'], ...same(typesOf(slice.category))], slice.type)}${select('range-size', 'Package size', sizes, slice.size, isWaiting ? ' disabled' : '')}${select('range-pack', 'Pack count', [['', 'All pack counts'], ...packs], slice.pack, isWaiting ? ' disabled' : '')}
    <button class="wn-quiet" type="button" ${act('range-reset')}>Reset filters</button><div class="wn-filters__note">${sliceTitle(slice)}</div></div>
  ${table}
  <p class="wn-foot">${isWaiting ? 'All pre-roll items remain visible in the category and subcategory counts above.' : rangesNote(slice)}</p>`;
}

export const rangesSection = (slice: Slice) => `<section id="price-ranges">
  ${sectionHead('Price ranges', 'Assortment by price range', 'Choose a category, subcategory, package size and, if you like, a pack count to compare item counts at each posted price. The paired bars show your selection beside a typical competitor.')}
  <div class="wn-card" data-part="ranges">${rangesView(slice)}</div></section>`;
