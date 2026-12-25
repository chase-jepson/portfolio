import { CAPTURED, LISTINGS, NEARBY, STORES, TOWN, YOU, menuOf } from '../market/menus';
import { median } from '../market/math';
import { act, each } from '../shared/html';
import { TAXED, fullRank, fullSizes, indexOf, matches, priceRank, storeRows, weighted } from './compare';
import type { State } from './state';
import { signed } from './words';

const MINE = menuOf(YOU).length;
const READ = STORES.filter(({ menu }) => menu !== 'none');
const RANKS = [
  ['#1', 'of 8 · assortment depth', '', "1.43 times the typical store's product count per category"],
  ['#1=', 'of 8 · assortment breadth', '(tied with 5)', '7 of 7 categories the widest menu carries'],
  ['#7', 'of 8 · brand coverage', '', '7 of 10 market-standard brands'],
] as const;

const tile = (value: string, unit: string, label: string, notes: readonly string[] = []) =>
  `<div class="wn-card wn-tile"><b>${value}${unit && ` <em>${unit}</em>`}</b><span>${label}</span>${each(notes, (note) => `<small>${note}</small>`)}</div>`;

const versusMedian = (index: number) => `${Math.abs(index - 100).toFixed(1)}% ${index > 100 ? 'above' : 'below'} market`;

function tiles({ isFull, isTaxedIn }: State): string {
  const matched = matches(isTaxedIn).length;
  const share = `${Math.round((matched / MINE) * 100)}%`;
  const index = indexOf(YOU, isTaxedIn)!;
  const { rank, of } = priceRank(storeRows(isTaxedIn));
  const sizes = fullSizes(isTaxedIn);
  const fullIndex = 100 + weighted(sizes);
  const full = fullRank(isTaxedIn);
  const own = isFull
    ? tile(fullIndex.toFixed(1), '', `full-menu price index · ${versusMedian(fullIndex)}, by type and size`, [`Covers ${MINE} of your ${MINE} products (100%) · rank ${full.rank} of ${full.of} stores · median size line ${signed(median(sizes.map(({ gap }) => gap)))}`])
      + tile(String(MINE), `of ${MINE}`, 'your products compared by type and size', [`${matched} identical products also matched`])
    : tile(index.toFixed(1), '', `overall price index · ${versusMedian(index)} median${isTaxedIn ? '' : ' · tax-inclusive menus left out'}`, [
      `Based on ${matched} of your ${MINE} products (${share}) · rank ${rank} of ${of} measurable stores`,
      `Full menu: <b>${fullIndex.toFixed(1)}</b> - ${versusMedian(fullIndex)} by type and size, across ${MINE} of your ${MINE} products · <a class="pr-seefull" href="#snapshot" ${act('compare', 'full')}>see full menu</a>`,
    ]) + tile(String(matched), '', 'identical products matched across stores', [`${share} of your menu`]);
  return `${own}${tile(String(READ.length), `of ${STORES.length}`, 'licensed stores with readable menus · 1 too thin to place on the index')}${tile(String(LISTINGS.length), '', `menu items captured · ${CAPTURED} · ${NEARBY.length + 1} competitor menus read after yours`)}`;
}

function ranks({ isFull, isTaxedIn }: State): string {
  const { rank, of } = isFull ? fullRank(isTaxedIn) : priceRank(storeRows(isTaxedIn));
  const leftOut = isTaxedIn ? '' : ', tax-inclusive menus left out';
  const why = isFull
    ? `Full-menu price index ${(100 + weighted(fullSizes(isTaxedIn))).toFixed(1)} by type and size (100 = market)`
    : `Price index ${indexOf(YOU, isTaxedIn)!.toFixed(1)} on ${matches(isTaxedIn).length} shared products${leftOut} (100 = market)`;
  const denominators = of === 8 ? '8 for price competitiveness and assortment depth and assortment breadth and brand coverage' : `${of} for price competitiveness, 8 for assortment depth and assortment breadth and brand coverage`;
  const all = [[`#${rank}`, `of ${of} · price competitiveness`, '', why] as const, ...RANKS];
  return `${each(all, ([place, label, tie, note]) => `<div class="pr-rank"><b>${place}</b> ${label}${tie && ` <small>${tie}</small>`}<p>${note}</p></div>`)}<p class="pr-ranks__note">Market positions, not performance targets. Denominators differ by what is measurable: ${denominators}.</p>`;
}

function switchNote({ isFull, isTaxedIn }: State): string {
  if (isFull) return `Full menu: every product you sell against competitors' products of the same type and size - where your menu sits in its market. On listed prices. Tax-inclusive menus ${isTaxedIn ? 'included as posted' : 'left out'}.`;
  return `Identical products: the same product at you and at competitors. 1 store posts prices with tax already in (${TAXED.name.replace('&', '&amp;')})${isTaxedIn ? ', so as posted it reads dearer than a shopper pays; you can leave them out.' : ' - left out of every comparison.'}`;
}

const pair = (name: string, label: string, options: readonly (readonly [value: string, text: string, isOn: boolean])[]) =>
  `<div class="wn-tabs" role="group" aria-label="${label}">${each(options, ([value, text, isOn]) => `<button type="button" aria-pressed="${isOn}" ${act(name, value)}>${text}</button>`)}</div>`;

export const snapshotView = (state: State) => `<div class="wn-eyebrow">Snapshot · ${TOWN}</div><h1>How ${YOU.name} prices against every readable menu around ${TOWN}</h1><div class="wn-store">${TOWN}</div>
  <p class="wn-intro">Winston reads every public menu around you and matches identical products by brand, form and size. Price basis: posted menu prices as published by each store; not out-the-door.${state.isTaxedIn ? '' : ' Stores whose posted prices include tax (1) are left out of every comparison, as you chose.'}</p>
  <div class="wn-tiles">${tiles(state)}</div><div class="pr-ranks">${ranks(state)}</div>
  <div class="pr-switches">${pair('compare', 'Compare', [['identical', 'Identical products', !state.isFull], ['full', 'Full menu', state.isFull]])}${pair('tax', 'Tax-inclusive menus', [['in', 'Include tax-inclusive menus', state.isTaxedIn], ['out', 'Leave them out', !state.isTaxedIn]])}<p>${switchNote(state)}</p></div>`;

