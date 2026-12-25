import type { Lane } from './engine/types';
import { esc } from './html';
import {
  START,
  addToCart,
  closeOpen,
  dismiss,
  openCard,
  openProduct,
  pickShopper,
  refreshCard,
  removeFromCart,
  showTab,
  toggleSwitch,
  type AppState,
  type SwitchKey,
} from './state';
import { coverControls } from './cover';
import { revealCard, revealControl } from './scroll';
import { frameOf, partsOf } from './view';

const READ_MS = 400;
const NOTICE_MS = 3000;

export function startDemo(root: HTMLElement): void {
  const part = (name: string) => root.querySelector<HTMLElement>(`[data-part="${name}"]`)!;
  const panes = { board: root.querySelector<HTMLElement>('#panel-board')!, menu: root.querySelector<HTMLElement>('#panel-menu')! };
  const toast = part('toast');
  const drawn = new Map<string, string>();
  let state: AppState = START;
  let isLoading = false;
  let readTimer = 0;
  let noticeTimer = 0;
  let opener = '';
  let shownPanel = '';

  function draw() {
    const active = document.activeElement as HTMLElement | null;
    const { do: action = '', id = '', lane = '' } = (active && root.contains(active) && active.dataset) || {};
    const parts = partsOf(frameOf(state), isLoading);
    for (const [name, html] of Object.entries(parts)) {
      if (drawn.get(name) === html) continue;
      part(name).innerHTML = html;
      drawn.set(name, html);
    }
    panes.board.hidden = state.tab !== 'board';
    panes.menu.hidden = state.tab !== 'menu';
    drawToast();
    coverControls(root);
    const panel = JSON.stringify(state.open);
    const isNew = panel !== shownPanel;
    shownPanel = panel;
    if (state.open && isNew) {
      root.querySelector<HTMLElement>('#panel-title')?.focus({ preventScroll: true });
    } else if (action && !root.contains(active)) {
      const same = `[data-do="${action}"]${id ? `[data-id="${CSS.escape(id)}"]` : ''}${lane ? `[data-lane="${CSS.escape(lane)}"]` : ''}`;
      (root.querySelector<HTMLElement>(same) ?? root.querySelector<HTMLElement>(state.open ? '#panel-title' : '[role="tab"][aria-selected="true"]'))?.focus({ preventScroll: true });
    }
  }

  function drawToast() {
    const { notice } = state;
    const html = notice ? `<p class="r-toast r-toast--${notice.kind}">${esc(notice.text)}</p>` : '';
    if (toast.innerHTML !== html) toast.innerHTML = html;
    clearTimeout(noticeTimer);
    if (notice) noticeTimer = window.setTimeout(() => go({ ...state, notice: null }), NOTICE_MS);
  }

  function go(next: AppState) {
    state = next;
    draw();
  }

  function showChanges() {
    const changed = root.querySelector<HTMLElement>('.r-card.is-changed');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (changed) revealCard(root, changed, reduce ? 'auto' : 'smooth');
  }

  function chooseShopper(id: string) {
    if (id === state.shopperId && !isLoading) return;
    clearTimeout(readTimer);
    isLoading = true;
    go(pickShopper(state, id));
    readTimer = window.setTimeout(() => {
      isLoading = false;
      draw();
      showChanges();
    }, READ_MS);
  }

  function flip(key: SwitchKey) {
    go(toggleSwitch(state, key));
    showChanges();
  }

  function flipOnBoard(key: SwitchKey) {
    state = showTab(state, 'board');
    flip(key);
  }

  function close() {
    go(closeOpen(state));
    const from = opener ? root.querySelector<HTMLElement>(opener) : null;
    if (!from) return;
    from.focus({ preventScroll: true });
    revealControl(from);
  }

  root.addEventListener('click', (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-do]');
    if (!target || target.matches('input') || (target as HTMLButtonElement).disabled) return;
    const { do: action, id = '', lane = '', act } = target.dataset;
    if (action === 'shopper') return chooseShopper(id);
    if (action === 'guide' && act === 'shopper') return chooseShopper(id);
    if (action === 'guide' && act === 'switch') return flipOnBoard(id as SwitchKey);
    if (action === 'guide' && act === 'tab') return go(showTab(state, 'menu'));
    if (action === 'tab') return go(showTab(state, id as AppState['tab']));
    if (action === 'add') {
      go(addToCart(state, id));
      return showChanges();
    }
    if (action === 'remove') return go(removeFromCart(state, id));
    if (action === 'refresh') return go(refreshCard(state, lane as Lane));
    if (action === 'dismiss') {
      go(dismiss(state, lane as Lane));
      root.querySelector<HTMLElement>(opener)?.focus({ preventScroll: true });
      return;
    }
    if (action === 'close') return close();
    if (action === 'open-card') {
      opener = `[data-do="open-card"][data-lane="${lane}"]`;
      return go(openCard(state, lane as Lane));
    }
    if (action === 'open-product') {
      opener = `[data-do="open-product"][data-id="${CSS.escape(id)}"]`;
      return go(openProduct(state, id));
    }
  });

  root.addEventListener('change', (event) => {
    const input = event.target as HTMLInputElement;
    if (input.dataset.do === 'switch') flip(input.dataset.id as SwitchKey);
  });

  root.addEventListener('keydown', (event) => {
    const tab = (event.target as HTMLElement).closest('[role="tab"]');
    if (!tab || (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft')) return;
    event.preventDefault();
    go(showTab(state, state.tab === 'board' ? 'menu' : 'board'));
    root.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus({ preventScroll: true });
  });

  document.addEventListener('keydown', ({ key }) => {
    if (key === 'Escape' && state.open && !document.querySelector('dialog[open]')) close();
  });

  new ResizeObserver(() => coverControls(root)).observe(root.querySelector('.r-main')!);

  for (const [name, html] of Object.entries(partsOf(frameOf(state)))) drawn.set(name, html);
  root.dataset.ready = 'true';
}
