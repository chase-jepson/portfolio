import { YOU } from '../market/menus';
import { pagesOf } from '../shared/chrome';
import { act, each, esc, select, type Choice } from '../shared/html';
import { CATEGORIES, ROWS, TAB_FINDINGS, filtered, statusOf, type AuditRow, type Tab } from './listings';
import { scope } from './overview';
import type { State } from './state';
import { EMPTY, FINDING_CHOICES, NOT_CAPTURED, TABS, dollars, isGapTag, listings, stockText, tagText } from './words';

export const PAGE = 25;

export const tags = (row: AuditRow, tab: Tab = 'all') => each(row.findings.filter((finding) => TAB_FINDINGS[tab].includes(finding)), (finding) => `<span class="au-tag${isGapTag(finding) ? ' au-tag--gap' : ''}">${tagText(finding)}</span>`);

function ownCell(tab: Tab, { price, effects, classification, description, photos }: AuditRow): string {
  if (tab === 'all') return '';
  const [main, note] = {
    details: [dollars(price), 'Regular listed price'],
    attributes: [effects === null ? NOT_CAPTURED : effects.join(', ') || 'No effects captured', classification ?? 'Classification not captured'],
    descriptions: [description === null ? NOT_CAPTURED : esc(description) || EMPTY, description ? 'Full text in Details' : ''],
    images: [`${photos === 'category' ? 0 : photos} product photos`, photos === 'category' ? 'Category image also captured' : ''],
  }[tab] as [string, string];
  return `<td class="au-own au-own--${tab}">${main}${note && `<small>${note}</small>`}</td>`;
}

function row(one: AuditRow, tab: Tab): string {
  const { product, category, size, id, findings } = one;
  const found = tags(one, tab) || `<small>${findings.length ? 'No findings in this tab; other findings in Details' : statusOf(one)}</small>`;
  return `<tr><td><span class="au-brand">${esc(product.brand)}</span><button class="au-name" type="button" ${act('product', id)}>${esc(product.name)}</button><small>${YOU.name}</small></td><td>${category}<small>${size}</small></td><td>${stockText(one)}</td>${ownCell(tab, one)}<td><div class="au-tags">${found}</div></td>
    <td><button class="wn-button wn-button--small au-button au-button--row" type="button" ${act('product', id)} aria-label="Details for ${esc(product.name)}">Details</button></td></tr>`;
}

export function rowsView({ filter, page, store }: State): string {
  const rows = filtered(filter);
  const { column } = TABS[filter.tab];
  const last = pagesOf(rows.length, PAGE) - 1;
  const shown = rows.slice(page * PAGE, (page + 1) * PAGE);
  const table = `<div class="wn-scroll" tabindex="0" role="region" aria-label="Captured product listings"><table class="au-table au-table--products"><thead><tr><th>Product / store</th><th>Category / size</th><th>Availability</th>${column ? `<th>${column}</th>` : ''}<th>${filter.isAll ? 'Assessment / findings' : 'Reported finding'}</th><th>Review</th></tr></thead><tbody>${each(shown, (one) => row(one, filter.tab))}</tbody></table></div>
    <div class="wn-pager au-pager"><span role="status">${page * PAGE + 1}–${page * PAGE + shown.length} of ${rows.length} · Page ${page + 1} of ${last + 1}</span><span class="wn-pager__steps"><button class="wn-button wn-button--step au-button" type="button" ${act('page', '-1')}${page === 0 ? ' disabled' : ''}>← Prev</button><button class="wn-button wn-button--step au-button" type="button" ${act('page', '1')}${page === last ? ' disabled' : ''}>Next →</button></span></div>`;
  const none = `<div class="au-none"><strong>No matching listings</strong><p>${filter.isAll ? 'No captured listings match these filters. Try another search or reset this view.' : 'No captured listings match these findings and filters. Choose All products to inspect listings without findings, or reset this view.'}</p><button class="wn-button wn-button--small au-button" type="button" ${act('filters-reset')}>Reset product filters</button></div>`;
  return `<div class="au-result"><div><div><b role="status">${listings(rows.length)}</b><span>${filter.isAll ? 'All products' : 'Needs review'} · ${scope(store)}</span></div><p>Report population: ${ROWS.length} menu listings · ${scope(store)}. Reset filters keeps this store selection. Effect tags are enrichment opportunities.</p></div><button class="wn-button wn-button--small au-button" type="button" ${act('export')}${rows.length ? '' : ' disabled'}>Export this view</button></div>${rows.length ? table : none}`;
}

const STOCK: readonly Choice[] = [['', 'All'], ['in', 'In stock'], ['out', 'Out of stock'], ['unknown', 'Unknown']];
const SORTS: readonly Choice[] = [['priority', 'Priorities first'], ['name', 'Product name'], ['on-hand', 'Most on hand'], ['findings', 'Most findings']];

export function reviewView(state: State): string {
  const { tab, isAll, search, category, finding, stock, sort } = state.filter;
  const findings = FINDING_CHOICES.filter(([, , tabs]) => tabs.includes(tab)).map(([value, label]): Choice => [value, label]);
  return `<div class="wn-tabs au-tabs" role="group" aria-label="Product review views">${each(Object.entries(TABS), ([id, { label }]) => `<button type="button" aria-pressed="${id === tab}" ${act('tab', id)}>${label}</button>`)}</div>
  <div class="wn-card"><div class="au-filters"><div class="wn-field"><label for="audit-search">Search</label><input id="audit-search" data-input="audit-search" type="search" autocomplete="off" placeholder="Product or brand" value="${esc(search)}"></div>${select('audit-show', 'Show', [['', 'Needs review'], ['all', 'All products']], isAll ? 'all' : '')}${select('audit-category', 'Category', [['', 'All categories'], ...CATEGORIES.map((name): Choice => [name, name])], category)}${select('audit-finding', 'Finding', findings, finding)}${select('audit-stock', 'Availability', STOCK, stock)}${select('audit-sort', 'Sort', SORTS, sort)}<button class="wn-quiet" type="button" ${act('filters-reset')}>Reset filters</button></div>
    <div class="au-about"><p>${TABS[tab].about}</p>${TABS[tab].more ? `<p>${TABS[tab].more}</p>` : ''}</div><div data-part="rows">${rowsView(state)}</div></div>`;
}

export const productsCsv = (rows: readonly AuditRow[]): (string | number)[][] => [
  ['Store', 'Product', 'Brand', 'Category', 'Classification', 'Package size', 'On hand', 'Regular listed price USD', 'Inventory value at regular listed prices USD', 'Assessment', 'Findings', 'Full captured description', 'Effects', 'THC', 'CBD', 'Captured at'],
  ...rows.map((one) => [YOU.name, one.product.name, one.product.brand, one.category, one.classification ?? '', one.size, one.stock ?? '', one.price, one.value ?? '', statusOf(one), one.findings.map(tagText).join('; '), one.description ?? '', one.effects?.join('; ') ?? '', one.thc ?? '', one.cbd ?? '', '2026-03-13T09:37:00Z']),
];
