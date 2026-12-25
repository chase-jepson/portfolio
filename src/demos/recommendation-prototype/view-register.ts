import { MENU, productOf } from './data';
import type { Board } from './engine/board';
import { priceNow } from './engine/profile';
import type { Context, Product } from './engine/types';
import { each, esc } from './html';
import type { AppState } from './state';
import { ICON_CLOSE, priceHtml, productLine } from './view-board';
import { CATEGORY_HEADINGS, money } from './words';

const grams = (count: number) => `${Number(count.toFixed(1))} g`;

export function topView(ctx: Context): string {
  const kind = ctx.shopper.medical ? 'Medical' : 'Adult use';
  return `<span class="r-wordmark">Wickerby</span><span class="r-title">Register</span>
<span class="r-shopper"><span class="r-avatar" aria-hidden="true">${esc(ctx.shopper.name[0]!)}</span><span><b>${esc(ctx.shopper.name)}</b> <span class="r-kind">${kind}</span></span></span>`;
}

export function cartView(ctx: Context): string {
  const items = ctx.cart.map(productOf);
  const total = items.reduce((sum, product) => sum + priceNow(product), 0);
  const rows = each(
    items,
    (product) => `<li class="r-line">${productLine(product)}${priceHtml(product)}
<button type="button" class="k-icon-btn r-tool" data-do="remove" data-id="${product.id}" aria-label="Remove ${esc(product.name)}">${ICON_CLOSE}</button></li>`,
  );
  const list = items.length > 0 ? `<ul class="r-lines" role="list">${rows}</ul>` : '<p class="r-cart-empty">The cart is empty.</p>';
  return `<h2 class="r-head">Cart <span>${items.length} ${items.length === 1 ? 'item' : 'items'}</span></h2>${list}
<dl class="r-sums"><div><dt>Subtotal</dt><dd>${money(total)}</dd></div><div><dt>Limit left</dt><dd>${grams(ctx.limitLeft)}</dd></div></dl>`;
}

export function tabsView(state: AppState, board: Board, isLoading = false): string {
  const tab = (id: AppState['tab'], label: string) =>
    `<button type="button" role="tab" class="k-tab" id="tab-${id}" data-do="tab" data-id="${id}" aria-controls="panel-${id}" aria-selected="${state.tab === id}" tabindex="${state.tab === id ? 0 : -1}">${label}</button>`;
  return `<div class="k-tabs k-tabs--line" role="tablist" aria-label="Register">${tab('board', `Suggestions <span class="r-count">${isLoading ? '…' : board.slots.length}</span>`)}${tab('menu', 'Menu')}</div>`;
}

function statusOf(ctx: Context, board: Board, product: Product): string {
  if (ctx.cart.includes(product.id)) return '<span class="r-tag">In cart</span>';
  const slot = board.slots.find(({ pick }) => pick.id === product.id);
  if (slot) return `<span class="r-tag r-tag--board">${slot.lane}</span>`;
  if (product.stock === 0) return '<span class="r-tag r-tag--muted">Out of stock</span>';
  return '';
}

export function menuView(ctx: Context, board: Board): string {
  const listed = MENU.products.filter(({ hiddenFromMenu, category }) => !hiddenFromMenu && category !== 'NON-INV');
  return each(CATEGORY_HEADINGS, ([category, heading]) => {
    const products = listed.filter((product) => product.category === category);
    return `<h3 class="r-group">${heading}</h3><ul class="r-menu-list" role="list">${each(
      products,
      (product) => `<li><button type="button" class="r-menu-row" data-do="open-product" data-id="${product.id}">${productLine(product)}${priceHtml(product)}${statusOf(ctx, board, product)}</button></li>`,
    )}</ul>`;
  });
}
