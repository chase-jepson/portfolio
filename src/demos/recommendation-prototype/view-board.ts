import { productOf } from './data';
import type { Board, Slot } from './engine/board';
import { priceNow, isOnSale } from './engine/profile';
import type { Context, Product } from './engine/types';
import { each, esc, laneKey, swatch } from './html';
import type { AppState } from './state';
import { money, reasonLine } from './words';

export const priceHtml = (product: Product) =>
  isOnSale(product)
    ? `<span class="r-price"><s aria-label="Regular price">${money(product.price)}</s> ${money(priceNow(product))}</span>`
    : `<span class="r-price">${money(product.price)}</span>`;

export const productLine = (product: Product) =>
  `${swatch(product.look)}<span class="r-names"><b>${esc(product.name)}</b><span>${esc(product.brand)} · ${esc(product.size)}</span></span>`;

export const strengthOf = (product: Product) => product.thcPercent != null ? `${product.thcPercent}% THC`
  : product.thcMg != null ? `${product.thcMg} MG THC` : '';

const sketches: Record<string, string> = {
  FLOWER: 'M16 29V17M16 18C9 14 10 6 16 3C22 6 23 14 16 18ZM16 22C8 24 4 20 3 14C10 13 14 16 16 22ZM16 22C24 24 28 20 29 14C22 13 18 16 16 22Z',
  PREROLL: 'M6 25 20 5 27 12 7 26ZM16 11l5 5M21 6l-2-2M24 5V2M27 7l2-2',
  EDIBLE: 'M10 13C13 6 21 7 23 14C26 22 15 26 11 20ZM10 13 3 10v10l8-2M22 13l7-3v10l-6-2',
  CARTRIDGE: 'M13 4h6v5h2v17H11V9h2ZM11 10h10M11 21h10M14 26v3h4v-3M16 14v4',
  TOPICAL: 'M5 10h22v5H5ZM7 15v11h18V15M12 20h8',
};
export function productSketch(product: Product): string {
  const path = sketches[product.category];
  return path ? `<svg class="sw" viewBox="0 0 32 32" aria-hidden="true"><path d="${path}"/></svg>` : swatch(product.look);
}

function productFacts(product: Product): string {
  const strength = strengthOf(product);
  return `<span class="r-facts">
    ${strength ? `<span>${strength}</span>` : ''}
    ${product.classification ? `<span class="r-class">${esc(product.classification)}</span>` : ''}
    ${product.size ? `<span class="r-size">${esc(product.size)}</span>` : ''}
  </span>`;
}

function ring({ lane, poolSize }: Slot, state: AppState): string {
  const position = 1 + (state.refresh[lane] ?? 0) % poolSize;
  const canRefresh = poolSize > 1;
  const label = canRefresh ? `Refresh ${lane}, ${position} of ${poolSize}` : `Refresh ${lane}, only one suggestion`;
  return `<button type="button" class="r-ring" data-do="refresh" data-lane="${lane}" aria-label="${label}"${canRefresh ? '' : ' disabled'}>
    <svg viewBox="0 0 22 22" aria-hidden="true" fill="none" stroke-width="2.4">
      <circle cx="11" cy="11" r="9" stroke="currentColor"/>
      ${canRefresh ? `<circle cx="11" cy="11" r="9" pathLength="100" transform="rotate(-90 11 11)" stroke="#467d24" stroke-dasharray="${(position * 100) / poolSize} 100"/>` : ''}
    </svg>
  </button>`;
}

function card(ctx: Context, slot: Slot, state: AppState): string {
  const { pick, lane } = slot;
  const product = productOf(pick.id);
  const key = laneKey(lane);
  return `<li class="r-card r-lane-${key}${state.changed.includes(lane) ? ' is-changed' : ''}" data-lane="${key}" data-id="${pick.id}">
  <div class="r-card-head"><span class="r-names"><b>${esc(product.name)}</b></span>${ring(slot, state)}</div>
  <div class="r-card-body">
    <div class="r-picture"><span class="r-lane">${lane}</span>${productSketch(product)}</div>
    <div class="r-info">
      <div class="r-brand"><span>${esc(product.brand)}</span>${priceHtml(product)}</div>
      ${productFacts(product)}
      <span class="r-why">${esc(reasonLine(ctx, pick.facts, product))}</span>
    </div>
    <div class="r-card-foot">
      <button type="button" class="r-card-main" data-do="open-card" data-lane="${lane}" aria-label="View details for ${esc(product.name)}">View details <span aria-hidden="true">›</span></button>
      <button type="button" class="r-add" data-do="add" data-id="${pick.id}" aria-label="Add to cart">Add</button>
    </div>
  </div>
</li>`;
}

export const ICON_CLOSE = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z"/></svg>`;

const SKELETON = each([1, 2, 3], () => '<li class="r-card r-skeleton" aria-hidden="true"><span></span><span></span><span></span></li>');

export function boardView(ctx: Context, board: Board, state: AppState, isLoading: boolean): string {
  if (isLoading) {
    return `<p class="r-board-note" role="status">Finding the best matches...<span class="sr-only"> Reading ${esc(ctx.shopper.name)}’s history, the menu and today’s prices…</span></p><ul class="r-cards" role="list">${SKELETON}</ul>`;
  }
  if (board.slots.length === 0) {
    return `<div class="r-empty"><p><b>No recommendations to show right now.</b></p><p>Nothing passed the rules, so every lane stays empty. Add something from the Menu, and the board looks again.</p></div>`;
  }
  return `<span class="sr-only" role="status">${board.slots.length} recommendations available.</span><ul class="r-cards" role="list">${each(board.slots, (slot) => card(ctx, slot, state))}</ul>`;
}
