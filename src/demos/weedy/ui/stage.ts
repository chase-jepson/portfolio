import type { Html } from '../../salesforce/html';
import type { Flow } from '../engine/flow';
import { boxId } from './panel';

export const WEEDY = 'weedy-panel';
export const CONTACTS = 'contacts-panel';

const NARROW = '(max-width: 999.98px)';
const PHONE = '(max-width: 639.98px)';
const UTILITY_BAR = 40;
const GAP = 8;
const MIN_PANEL = 240;
const MIN_GIF = 60;
const MIN_CARD = 220;
const CARD_PEEK = 64;
const LINE_START_MS = 220;
const LINE_STEP_MS = 170;
const SPINNER = `<div class="sf-spinner" role="status"><span class="sf-only-read">Loading</span>${'<i></i>'.repeat(8)}</div>`;

export const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export const put = (place: HTMLElement, markup: Html) => {
  const pressed = document.activeElement instanceof HTMLElement && place.contains(document.activeElement) ? document.activeElement : null;
  const same = Object.entries(pressed?.dataset ?? {}).map(([name, value]) => `[data-${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}="${CSS.escape(value ?? '')}"]`).join('');
  place.innerHTML = markup.markup;
  if (same) place.querySelector<HTMLElement>(same)?.focus({ preventScroll: true });
};

export function reveal(container: HTMLElement, item: HTMLElement) {
  const top = container.getBoundingClientRect().top + container.clientTop;
  const box = item.getBoundingClientRect();
  if (box.top < top || box.height > container.clientHeight) container.scrollTop += Math.floor(box.top - top);
  else if (box.bottom > top + container.clientHeight) container.scrollTop += Math.ceil(box.bottom - top - container.clientHeight);
}

export function createStage(root: HTMLElement) {
  const part = (name: string) => root.querySelector<HTMLElement>(`[data-part="${name}"]`)!;
  const panel = (id: string) => document.getElementById(id)!;
  const inPanel = (id: string, name: 'body' | 'buttons') => panel(id).querySelector<HTMLElement>(`[data-part="${name}"]`)!;
  const boxOf = (field: string) => inPanel(WEEDY, 'body').querySelector<HTMLElement>(`[data-box="${field}"]`);

  function coverPage() {
    const open = [WEEDY, CONTACTS].map(panel).find(({ hidden }) => !hidden);
    const sheet = open && matchMedia(PHONE).matches ? open.getBoundingClientRect() : null;
    const nav = part('nav').getBoundingClientRect();
    const covered = { page: Boolean(sheet), nav: Boolean(sheet && sheet.top < (nav.top + nav.bottom) / 2) };
    const hadFocus = (['page', 'nav'] as const).some((name) => covered[name] && part(name).contains(document.activeElement));
    part('page').inert = covered.page;
    part('nav').inert = covered.nav;
    if (open && hadFocus) inPanel(open.id, 'body').focus({ preventScroll: true });
  }

  function openPanel(id: string | null, hasFocus = false) {
    for (const one of [WEEDY, CONTACTS]) {
      panel(one).hidden = one !== id;
      root.querySelector(`[data-panel="${one}"]`)!.setAttribute('aria-expanded', String(one === id));
    }
    coverPage();
    if (id && hasFocus) inPanel(id, 'body').focus({ preventScroll: true });
  }

  function markError(box: HTMLElement, words: string | undefined) {
    box.classList.toggle('has-error', Boolean(words));
    const line = box.querySelector('.sf-error');
    if (line) line.textContent = words ?? '';
    box.querySelectorAll('[data-control]').forEach((control) => {
      if (words) control.setAttribute('aria-invalid', 'true');
      else control.removeAttribute('aria-invalid');
    });
  }

  function showErrors({ errors, screen }: Flow) {
    const body = inPanel(WEEDY, 'body');
    body.querySelectorAll<HTMLElement>('[data-box]').forEach((box) => markError(box, errors[box.dataset.box!]));
    const [first] = Object.keys(errors);
    if (!first) return;
    const box = boxOf(first);
    const wrong = document.getElementById(boxId(screen, first)) ?? box?.querySelector('input');
    if (wrong) {
      reveal(body, box && box.offsetHeight <= body.clientHeight ? box : wrong);
      wrong.focus({ preventScroll: true });
    }
  }

  function clearError(field: string) {
    const box = boxOf(field);
    if (box) markError(box, undefined);
  }

  function showSpinner(isOn: boolean) {
    panel(WEEDY).setAttribute('aria-busy', String(isOn));
    const body = inPanel(WEEDY, 'body');
    body.querySelector('.sf-spinner')?.remove();
    if (isOn) body.insertAdjacentHTML('beforeend', SPINNER);
  }

  function showCard(markup: Html) {
    const card = part('card');
    put(card, markup);
    card.hidden = false;
    if (matchMedia(NARROW).matches) inPanel(WEEDY, 'body').append(card);
    if (isCalm()) return;
    card.querySelectorAll('li').forEach((line, index) => {
      line.classList.add('is-coming');
      setTimeout(() => line.classList.remove('is-coming'), LINE_START_MS + index * LINE_STEP_MS);
    });
  }

  function closeCard() {
    const card = part('card');
    card.hidden = true;
    part('org').append(card);
  }

  function stageOf() {
    const page = part('page');
    return page.querySelector('.sf-path') ?? page.querySelector('.sf-record') ?? page.querySelector('.sf-list tbody tr:nth-child(3)');
  }

  function fitCard() {
    const card = part('card');
    card.style.removeProperty('max-height');
    const stage = stageOf();
    if (card.hidden || inPanel(WEEDY, 'body').contains(card) || !stage) return;
    const room = card.getBoundingClientRect().bottom - stage.getBoundingClientRect().bottom - GAP;
    card.style.maxHeight = `${Math.max(MIN_CARD, Math.floor(room))}px`;
  }

  function fitPanel(isDone: boolean) {
    const frame = panel(WEEDY);
    frame.style.removeProperty('max-height');
    frame.style.removeProperty('--gif-room');
    fitCard();
    if (!isDone || frame.hidden || frame.classList.contains('is-popped')) return;
    if (matchMedia(PHONE).matches) return fitSheet();
    const stage = stageOf();
    if (!stage) return;
    const org = part('org').getBoundingClientRect();
    const height = Math.max(MIN_PANEL, org.bottom - UTILITY_BAR - stage.getBoundingClientRect().bottom - GAP);
    frame.style.maxHeight = `${height}px`;
    const body = inPanel(WEEDY, 'body');
    const figure = body.querySelector<HTMLElement>('.w-gif');
    if (!figure) return;
    const card = body.querySelector<HTMLElement>('.g-card:not([hidden])');
    const cardSpace = card ? card.offsetHeight + parseFloat(getComputedStyle(card).marginTop) - CARD_PEEK : 0;
    const others = body.scrollHeight - figure.offsetHeight - cardSpace;
    const room = height - (frame.offsetHeight - body.clientHeight) - others;
    frame.style.setProperty('--gif-room', `${Math.max(MIN_GIF, Math.floor(room))}px`);
  }

  function fitSheet() {
    const body = inPanel(WEEDY, 'body');
    const figure = body.querySelector<HTMLElement>('.w-gif');
    const end = body.querySelector('.g-card:not([hidden]) ul') ?? body.querySelector('.g-card:not([hidden]) h2');
    if (!figure || !end) return;
    const top = body.getBoundingClientRect().top - body.scrollTop;
    const reach = () => end.getBoundingClientRect().bottom - top;
    const room = body.clientHeight - (reach() - figure.offsetHeight);
    panel(WEEDY).style.setProperty('--gif-room', `${Math.max(MIN_GIF, Math.floor(room))}px`);
    const over = Math.ceil(reach() - body.clientHeight);
    if (over > 0 && over <= figure.getBoundingClientRect().top - top) body.scrollTop = over;
  }

  coverPage();
  const sizes = new ResizeObserver(coverPage);
  [part('org'), panel(WEEDY), panel(CONTACTS)].forEach((element) => sizes.observe(element));

  root.addEventListener('click', ({ target }) => {
    root.querySelectorAll<HTMLDetailsElement>('.sf-menu[open]').forEach((menu) => {
      if (!menu.contains(target as Node)) menu.open = false;
    });
  });

  return { part, inPanel, boxOf, fitPanel, openPanel, showErrors, clearError, showSpinner, showCard, closeCard };
}
