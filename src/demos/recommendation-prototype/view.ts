import { shopperOf } from './data';
import type { Board } from './engine/board';
import type { Context } from './engine/types';
import { guideFor, type Guide } from './guide';
import { each, esc } from './html';
import { DEMO_SHOPPERS, SWITCHES, boardOf, contextOf, isHeldOff, type AppState } from './state';
import { boardView } from './view-board';
import { panelView } from './view-panel';
import { cartView, menuView, tabsView, topView } from './view-register';

export interface Frame {
  state: AppState;
  ctx: Context;
  board: Board;
  guide: Guide;
}

export function frameOf(state: AppState): Frame {
  return { state, ctx: contextOf(state), board: boardOf(state), guide: guideFor(state, shopperOf(state.shopperId).startCart ?? []) };
}

export function shoppersView(state: AppState): string {
  return each(
    DEMO_SHOPPERS,
    ({ id, name }) => `<button type="button" class="g-pick" data-do="shopper" data-id="${id}" aria-pressed="${state.shopperId === id}">${name}</button>`,
  );
}

const HELD_NOTE = 'Part of the guardrails';

export function switchesView(state: AppState): string {
  return each(SWITCHES, ({ key, label, note }) => {
    const isHeld = isHeldOff(state.off, key);
    const said = esc(isHeld ? HELD_NOTE : note);
    const isOn = !isHeld && !state.off.includes(key);
    const hide = isHeld ? ' aria-hidden="true"' : '';
    return `<label class="g-switch" title="${said}"><input type="checkbox" role="switch" class="k-switch" data-do="switch" data-id="${key}"${isOn ? ' checked' : ''}${isHeld ? ' disabled' : ''} aria-describedby="note-${key}"/><span>${label}</span><span class="sr-only" id="note-${key}"${hide}>${said}</span></label>`;
  });
}

export function sayView({ guide }: Frame): string {
  const action = guide.action
    ? ` <button type="button" class="g-next" data-do="guide" data-act="${guide.action.do}" data-id="${guide.action.value}">${esc(guide.action.label)}</button>`
    : '';
  const { text, point } = guide;
  const at = point ? text.indexOf(point) : -1;
  const words =
    at < 0 ? esc(text) : `${esc(text.slice(0, at))}<strong class="g-point">${esc(point!)}</strong>${esc(text.slice(at + point!.length))}`;
  return `<span class="g-text">${words}</span>${action}`;
}

export function offCount(state: AppState): string {
  const on = SWITCHES.filter(({ key }) => !state.off.includes(key) && !isHeldOff(state.off, key));
  return `${on.length} of ${SWITCHES.length} on`;
}

export function partsOf(frame: Frame, isLoading = false): Record<string, string> {
  const { state, ctx, board } = frame;
  return {
    shoppers: shoppersView(state),
    switches: switchesView(state),
    'off-count': offCount(state),
    say: sayView(frame),
    top: topView(ctx),
    cart: cartView(ctx),
    tabs: tabsView(state, board, isLoading),
    board: boardView(ctx, board, state, isLoading),
    menu: menuView(ctx, board),
    panel: panelView(ctx, board, state),
  };
}
