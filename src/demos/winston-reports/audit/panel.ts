import { YOU } from '../market/menus';
import { pagesOf } from '../shared/chrome';
import { act, each, esc } from '../shared/html';
import { ROWS, checksOf, listed, statusOf, type AuditRow, type Finding } from './listings';
import { scope } from './overview';
import { photo } from './photos';
import { tags } from './products';
import type { Panel } from './state';
import { CAPTURED_AT, EMPTY, LABELS, NOT_CAPTURED, WHY, dollars, listings, stockText } from './words';

const PAGE = 25;
const SOURCE: Readonly<Record<string, string>> = { Flower: 'FLOWER', Vapes: 'CARTRIDGE', Topicals: 'TOPICAL', Edibles: 'EDIBLE', Drinks: 'BEVERAGE', 'Pre-rolls': 'PREROLL', Concentrates: 'EXTRACT' };
export const productOf = (id: string) => ROWS.find((row) => row.id === id)!;

export function listFound({ list, category, search }: Panel): AuditRow[] {
  const words = search.trim().toLowerCase();
  return listed(list, category).filter(({ product }) => `${product.name} ${product.brand} ${YOU.name}`.toLowerCase().includes(words));
}

const listRow = (row: AuditRow) => `<li><div><span class="au-brand">${esc(row.product.brand)}</span><button type="button" ${act('product', row.id)}>${esc(row.product.name)}</button><small>${YOU.name} · ${row.category} · ${row.size}</small>${row.findings.length ? `<div class="au-tags">${tags(row)}</div>` : `<span class="au-status">${statusOf(row)}</span>`}</div>
  <div class="au-worth">${stockText(row)}${row.value === null ? '' : `<small>${dollars(row.value)} listed value</small>`}</div></li>`;

export function panelRows(panel: Panel, store: string): string {
  const rows = listFound(panel);
  const last = pagesOf(rows.length, PAGE) - 1;
  const { page } = panel;
  const list = rows.length ? `<ul class="au-list">${each(rows.slice(page * PAGE, (page + 1) * PAGE), listRow)}</ul>` : '<p class="au-panel__none">No matching listings. Try another search.</p>';
  return `<p class="au-panel__count">${rows.length} matching listing${rows.length === 1 ? '' : 's'} · ${scope(store)}. This list follows Store selection and is independent of the product-table filters.</p>${list}
  <div class="au-panel__pager"><button class="wn-button wn-button--step au-button" type="button" ${act('panel-page', '-1')}${page === 0 ? ' disabled' : ''}>← Prev</button><span>Page ${page + 1} of ${last + 1}</span><button class="wn-button wn-button--step au-button" type="button" ${act('panel-page', '1')}${page === last ? ' disabled' : ''}>Next →</button></div>`;
}

const note = (row: AuditRow, ...findings: readonly Finding[]) => each(findings.filter((finding) => row.findings.includes(finding)), (finding) => `<div class="au-note"><h4>${LABELS[finding]}</h4><p>${WHY[finding]}</p></div>`);
const fact = (label: string, value: string) => `<div><small>${label}</small><strong>${value}</strong></div>`;
const part = (title: string, state: string, body: string) => `<section class="au-part"><div class="au-part__head"><h3>${title}</h3><span>${state}</span></div><div class="au-part__body">${body}</div></section>`;

function photosPart(row: AuditRow): string {
  const count = row.photos === 'category' ? 1 : row.photos;
  const body = count ? `<div class="au-photos">${each(Array.from({ length: count }), (_, index) => photo(row, index))}</div>` : '<p>No image URL was present in the captured source field.</p>';
  return part('Product photos', count ? 'Captured' : EMPTY, body + note(row, 'missing-image', 'category-image'));
}
function descriptionPart(row: AuditRow): string {
  const [state, text] = row.description === null
    ? [NOT_CAPTURED, 'A full description was not captured. This does not establish whether the live listing has a description.']
    : row.description === '' ? [EMPTY, 'The captured description field was empty.'] : ['Full captured text', esc(row.description)];
  return part('Description', state, `<p>${text}</p>${note(row, 'missing-description', 'short-description', 'duplicate-description')}`);
}
function attributesPart(row: AuditRow): string {
  const effects = row.effects === null ? NOT_CAPTURED : row.effects.join(', ') || EMPTY;
  const other = each(['Cannabinoids', 'Terpenes', 'Potency measurements'], (label) => `<small>${label}</small><p>${NOT_CAPTURED}</p>`);
  const known = (value: string | null) => value ?? NOT_CAPTURED;
  return part('Attributes', 'Values as captured', `<div class="au-facts">${fact('Effects', effects)}${fact('Classification', known(row.classification))}${fact('THC', known(row.thc))}${fact('CBD', known(row.cbd))}${fact('Tags', NOT_CAPTURED)}${fact('Subcategory', NOT_CAPTURED)}</div><div class="au-more">${other}</div>${note(row, 'missing-effects')}`);
}
const moneyPart = (row: AuditRow) => `<section class="au-money"><h3>Availability and financial context</h3><div class="au-facts">${fact('Availability', stockText(row))}${fact('Regular listed price', dollars(row.price))}${fact('Inventory value at regular listed prices', row.value === null ? NOT_CAPTURED : dollars(row.value))}${fact('Reported units sold · period unknown', NOT_CAPTURED)}</div>
  <div class="au-sizes"><table><thead><tr><th>Size</th><th>Quantity</th><th>Regular price</th><th>Promotional price</th></tr></thead><tbody><tr><td>${row.size}</td><td>${row.stock ?? 'Unknown'}</td><td>${dollars(row.price)}</td><td>${row.promo === null ? '—' : dollars(row.promo)}</td></tr></tbody></table></div>
  <p>Inventory value uses captured quantities × regular listed prices for this store’s listing. It is not a forecast. The source does not establish the period for reported units sold.</p></section>`;

function productBody(row: AuditRow, hasList: boolean): string {
  const checked = [row.description === null ? '' : 'description', 'images', row.effects === null ? '' : 'effects', 'brand', 'price'].filter(Boolean).join(', ');
  return `${hasList ? `<button class="au-back" type="button" ${act('panel-back')}>← Back to listings</button>` : ''}<p class="au-link">Product link not verified</p><p class="au-when">Captured ${CAPTURED_AT}</p>
  <div class="au-verdict"><strong>${statusOf(row)}</strong><p>${checksOf(row)} source-field checks completed. This is a review of captured source fields; the rendered storefront and visual content quality were not verified.</p>${row.findings.length ? `<div class="au-tags">${tags(row)}</div>` : ''}</div>
  <div class="au-facts">${fact('Store', YOU.name)}${fact('Brand', esc(row.product.brand))}${fact('Category', row.category)}${fact('Package size', row.size)}</div>${note(row, 'category-review')}
  ${photosPart(row)}${descriptionPart(row)}${attributesPart(row)}${moneyPart(row)}
  <details class="wn-fold"><summary>Source identity and completed checks</summary><div class="au-facts">${fact('Source product ID', row.id)}${fact('Source category', row.category === 'Unknown' ? 'NONE' : SOURCE[row.product.category]!)}${fact('Global product ID', NOT_CAPTURED)}${fact('Store listing ID', `${YOU.id}:${row.id}`)}</div><p>${checked}</p></details>
  <div class="au-source">Source: Treez POS ecommerce fields (via the Treez connector) · ${YOU.name}<br>${CAPTURED_AT}</div>`;
}

export function panelView(panel: Panel, store: string): string {
  const row = panel.product ? productOf(panel.product) : null;
  const [eyebrow, title, under] = row
    ? ['Product details', row.product.name, `${row.product.brand} · ${YOU.name}`]
    : ['Captured listings', panel.title, `${listings(listed(panel.list, panel.category).length)} · ${scope(store)}`];
  const body = row
    ? productBody(row, panel.list !== '')
    : `<div class="au-panel__tools"><div class="au-panel__search"><label for="panel-search">Search these listings</label><input id="panel-search" data-input="panel-search" type="search" autocomplete="off" placeholder="Product, brand, or store" value="${esc(panel.search)}"></div><button class="wn-button wn-button--small au-button" type="button" ${act('panel-export')}>Export this list</button></div><div data-part="panel-rows">${panelRows(panel, store)}</div>`;
  return `<div class="au-panel__head"><div><div class="wn-eyebrow">${eyebrow}</div><h2 id="panel-title" tabindex="-1">${esc(title)}</h2><div>${esc(under)}</div></div><button class="wn-button wn-button--small au-button" type="button" ${act('panel-close')} aria-label="Close details">Close <span aria-hidden="true">×</span></button></div><div class="au-panel__body">${body}</div><div class="wn-toast" role="status"></div>`;
}
