import { productOf } from './data';
import type { Board } from './engine/board';
import type { Context } from './engine/types';
import { whyNot } from './engine/why-not';
import { each, esc, laneKey } from './html';
import type { AppState } from './state';
import { ICON_CLOSE, priceHtml, productLine, productSketch, strengthOf } from './view-board';
import { detailLines, lineToSay, reasonLine } from './words';
import { whyText } from './words-why';

const closeButton = `<button type="button" class="k-icon-btn r-tool" data-do="close" aria-label="Close">${ICON_CLOSE}</button>`;

function cardPanel(ctx: Context, board: Board, lane: string): string {
  const slot = board.slots.find((other) => other.lane === lane);
  if (!slot) return '';
  const product = productOf(slot.pick.id);
  const { facts } = slot.pick;
  const otherSize = facts.lane === 'Buy Again' && facts.isOtherSize;
  return `<div class="r-panel r-lane-${laneKey(slot.lane)}" role="dialog" aria-labelledby="panel-title" data-open="card">
  <div class="r-panel-head"><h3 id="panel-title" tabindex="-1">Recommendation Details</h3>${closeButton}</div>
  <div class="r-detail">
    <div class="r-picture">${productSketch(product)}</div>
    <div class="r-detail-copy">
      <span class="r-lane">${slot.lane}</span>
      <span class="r-detail-brand">${esc(product.brand)}</span>
      <strong>${esc(product.name)}</strong>
      ${priceHtml(product)}
    </div>
  </div>
  <figure class="r-say"><figcaption>Talking point</figcaption><blockquote>${esc(lineToSay(slot.lane, product, otherSize))}</blockquote></figure>
  <h4>Why it matches</h4>
  <p class="r-fact">${esc(reasonLine(ctx, slot.pick.facts, product))}</p>
  ${each(detailLines(ctx, slot.pick.facts, product), (line) => `<p class="r-fact">${esc(line)}</p>`)}
  <h4>Product details</h4>
  <dl class="r-detail-spec">
    <div><dt>Category</dt><dd>${esc(product.category)}${product.subcategory ? ` · ${esc(product.subcategory)}` : ''}</dd></div>
    ${product.classification ? `<div><dt>Classification</dt><dd>${esc(product.classification)}</dd></div>` : ''}
    ${product.size ? `<div><dt>Size</dt><dd>${esc(product.size)}</dd></div>` : ''}
    ${strengthOf(product) ? `<div><dt>Cannabinoids</dt><dd>${strengthOf(product)}</dd></div>` : ''}
  </dl>
  <div class="r-panel-foot">
    <button type="button" class="r-dismiss" data-do="dismiss" data-lane="${slot.lane}" aria-label="Dismiss ${esc(product.name)} for this sale">Dismiss for this sale</button>
    <button type="button" class="r-add" data-do="add" data-id="${product.id}">Add to cart</button>
  </div>
</div>`;
}

function productPanel(ctx: Context, board: Board, id: string): string {
  const product = productOf(id);
  const { headline, lines } = whyText(ctx, whyNot(ctx, board, id), product);
  const isInCart = ctx.cart.includes(id);
  return `<div class="r-panel" role="dialog" aria-labelledby="panel-title" data-open="product">
  <div class="r-panel-head"><h3 id="panel-title" tabindex="-1">Why not this one?</h3>${closeButton}</div>
  <p class="r-added">Added for this site</p>
  <p class="r-product">${productLine(product)}${priceHtml(product)}</p>
  <p class="r-answer">${esc(headline)}</p>
  ${lines.length > 0 ? `<ul class="r-fates" role="list">${each(lines, (line) => `<li>${esc(line)}</li>`)}</ul>` : ''}
  <div class="r-panel-foot">${isInCart ? '' : `<button type="button" class="k-btn k-btn--small" data-do="add" data-id="${id}">Add to cart</button>`}</div>
</div>`;
}

export function panelView(ctx: Context, board: Board, state: AppState): string {
  if (!state.open) return '';
  return state.open.kind === 'card' ? cardPanel(ctx, board, state.open.lane) : productPanel(ctx, board, state.open.id);
}
