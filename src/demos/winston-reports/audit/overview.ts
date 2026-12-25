import { CAPTURED, YOU } from '../market/menus';
import { sum } from '../market/math';
import { act, each, select } from '../shared/html';
import { CATEGORIES, EXCLUDED, ROWS, isGap, isInStock, listed, statusOf } from './listings';
import { dollars } from './words';

export const scope = (store: string) => (store ? YOU.name : 'All 1 stores');

const CARDS = [
  ['photos', 'Product photo gaps', 'Product photos', 'Content gap', 'Missing photos or category images'],
  ['text', 'Missing description', 'Descriptions', 'Content gap', 'Empty captured descriptions'],
  ['review', 'Descriptions to review', 'Description review', 'Review cue', 'Short or reused across brands'],
  ['effects', 'Effect tags not set', 'Effect tags', 'Enrichment', 'Add useful tags where appropriate'],
] as const;

const tile = (value: number, label: string, note: string) => `<div class="wn-card wn-tile"><b>${value}</b><span>${label}</span><small>${note}</small></div>`;

const opens = (list: string, title: string, category = '') => act('list', [list, category, title].join('|'));

const COLUMNS = [['all', 'Listings', 'All listings'], ['findings', 'With findings', 'with findings'], ['priority', 'In-stock gaps', 'In-stock content gaps'], ['photos', 'Photo gaps', 'Photo gaps'], ['text', 'Description gaps', 'Missing description'], ['effects', 'Effect tags not set', 'Effect tags not set']] as const;
const cell = (category: string) => ([list, label, title]: (typeof COLUMNS)[number]) => {
  const count = listed(list, category).length;
  return `<td>${count ? `<button type="button" ${opens(list, `${category} · ${title}`, category)} aria-label="${category}, ${label}: ${count}">${count}</button>` : '<span>0</span>'}</td>`;
};

export function overviewView(store: string): string {
  const where = scope(store);
  const first = listed('priority');
  const worth = sum(first.map(({ value }) => value ?? 0));
  const reach = store ? 'Counts cover this store’s captured menu.' : 'The same product at two stores counts twice.';
  return `<div class="wn-eyebrow">Snapshot · ${store ? YOU.name : '1 stores'}</div><h1>E-Commerce Catalog Audit</h1><div class="wn-store">${YOU.name} · ${where}</div>
  <p class="wn-intro">Winston reviews your ecommerce product information for missing photos and descriptions, details that need review, and opportunities to add useful effect tags. Compare the findings across your stores, then open any product to see its captured content and supporting evidence.</p>
  <div class="au-store">${select('store', 'Store', [['', 'All stores'], [YOU.id, YOU.name]], store)}<p>Applies to the whole report. Changing stores clears the product filters.</p></div>
  <div class="wn-tiles au-tiles">${tile(ROWS.length, 'Menu listings reviewed', `${ROWS.filter(isInStock).length} in stock · ${where}`)}${tile(ROWS.filter(isGap).length, 'Photo or description gaps', 'Missing content or category-only photos')}${tile(ROWS.filter((row) => statusOf(row) === 'Effect-tag enrichment only').length, 'Enrichment only', 'Effect tags not set; no other findings')}</div>
  <div class="au-dot"><i></i><p>Captured ${CAPTURED}. ${EXCLUDED} merchandise or gift-card listings excluded; ${ROWS.filter(({ category }) => category === 'Unknown').length} uncategorized listings kept under Unknown. ${reach}</p></div>
  <div class="au-cards">${each(CARDS, ([list, title, name, kind, note]) => `<button type="button" class="wn-card au-card" ${opens(list, title)}><span class="au-card__name">${name}<i aria-hidden="true">↗</i></span><span class="au-card__kind">${kind}</span><span class="au-card__count">${listed(list).length} <i>listings</i></span><span class="au-card__note">${note}</span></button>`)}</div>
  <div class="au-first"><div><strong>Start with ${first.length} in-stock content gaps</strong><p>Ranked by inventory value at regular listed prices: ${dollars(worth)} across ${first.length} listings with a calculated value. Review the captured content before making changes.</p></div><button class="wn-button wn-button--small au-button" type="button" ${opens('priority', 'In-stock content gaps')}>Review priorities <span aria-hidden="true">→</span></button></div>
  <div class="au-focus"><div class="wn-eyebrow">Where to focus</div><h2>Your menu, at a glance</h2></div>
  <p class="wn-lede">See which categories have missing content or content that needs review, and which photo or description gaps affect products currently listed in stock. Select a count to review those products without leaving this section.</p>
  <div class="wn-card"><div class="wn-head"><b>By category</b><span>${CATEGORIES.length} categories · ${ROWS.length} listings · ${where}</span></div>
    <div class="wn-scroll" tabindex="0" role="region" aria-label="Category findings"><table class="au-table au-table--categories"><thead><tr><th>Category</th>${each(COLUMNS, ([, label]) => `<th>${label}</th>`)}</tr></thead>
    <tbody>${each(CATEGORIES, (category) => `<tr><th scope="row">${category}${category === 'Unknown' ? '<small>Category needs review</small>' : ''}</th>${each(COLUMNS, cell(category))}</tr>`)}</tbody></table></div>
    <p class="wn-foot au-foot">Each listing counts once in a total. In-stock gaps covers photo or description gaps; category images do not count as product photos. Effect tags are enrichment opportunities. Unknown categories stay visible for review.</p></div>`;
}
