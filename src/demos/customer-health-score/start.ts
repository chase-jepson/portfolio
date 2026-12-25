import { doublePressCheck } from '../double-press';
import type { Series } from './model';
import { stepOf } from './guide';
import { START, STEPS, type State, type StepId } from './state';
import { stepMarkup } from './views';

const ROWS_ABOVE = 2;
const isStep = (action: string): action is StepId => STEPS.some(({ id }) => id === action);

export function startDemo(root: HTMLElement): void {
  const part = (name: string) => root.querySelector<HTMLElement>(`[data-part="${name}"]`)!;
  let state: State = START;
  const isSecondHalf = doublePressCheck();

  function drawGuide() {
    const { title, text, go } = stepOf(state);
    part('title').textContent = title;
    part('text').textContent = text;
    part('go').textContent = go.label;
    part('go').dataset.action = go.action;
  }

  function showTheFall() {
    const box = root.querySelector<HTMLElement>('[data-part="scroll"]');
    const row = box?.querySelector<HTMLElement>('.is-start');
    if (box && row) box.scrollTop = row.offsetTop - row.offsetHeight * ROWS_ABOVE;
  }

  function drawProduct(isOpening: boolean) {
    const active = document.activeElement as HTMLElement | null;
    const { control, partId, series } = part('product').contains(active) ? active!.dataset : {};
    part('product').classList.toggle('is-opening', isOpening);
    part('product').innerHTML = stepMarkup(state).markup;
    const same = control ? `[data-control="${control}"]` : partId ? `[data-part-id="${partId}"]` : series ? `[data-series="${series}"]` : '';
    if (same) root.querySelector<HTMLElement>(same)?.focus({ preventScroll: true });
  }

  function change(next: Partial<State>, isOpening = false) {
    state = { ...state, ...next };
    drawGuide();
    drawProduct(isOpening);
  }

  function openStep(step: StepId) {
    const wasInside = part('product').contains(document.activeElement);
    change({ step, samePart: null, picked: null, isFlagged: false }, true);
    for (const { id } of STEPS) {
      const tab = root.querySelector<HTMLElement>(`#tab-${id}`)!;
      tab.setAttribute('aria-selected', String(id === step));
      tab.tabIndex = id === step ? 0 : -1;
    }
    root.querySelector('#stage')!.setAttribute('aria-labelledby', `tab-${step}`);
    part('product').scrollTop = 0;
    showTheFall();
    if (wasInside) part('title').focus({ preventScroll: true });
  }

  function restart() {
    state = START;
    openStep(START.step);
  }

  function clearFilters(from: HTMLElement) {
    change({ tier: '', isBelowLine: false });
    if (from === part('go')) return;
    root.querySelector<HTMLElement>('[data-control="tier"]')!.focus({ preventScroll: true });
  }

  root.addEventListener('click', (event) => {
    const isSecond = isSecondHalf(event);
    const from = (event.target as Element).closest<HTMLElement>('[data-action], [role="tab"]');
    if (!from) return;
    if (isSecond && from.getAttribute('role') !== 'tab') return;
    const { action = from.dataset.tab!, partId, series } = from.dataset;
    if (isStep(action)) openStep(action);
    else if (action === 'same') change({ samePart: partId! });
    else if (action === 'pick') change({ picked: series === state.picked ? null : (series as Series) });
    else if (action === 'flag') change({ isFlagged: true });
    else if (action === 'clear') clearFilters(from);
    else if (action === 'restart') restart();
  });

  root.addEventListener('change', (event) => {
    const control = event.target as HTMLInputElement | HTMLSelectElement;
    if (control.dataset.control === 'tier') change({ tier: control.value as State['tier'] });
    if (control.dataset.control === 'line') change({ isBelowLine: control.value !== '' });
    if (control.dataset.control === 'flag') change({ isFlagged: (control as HTMLInputElement).checked });
  });

  root.addEventListener('keydown', (event) => {
    const tab = (event.target as Element).closest<HTMLElement>('[role="tab"]');
    const move = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!tab || !move) return;
    event.preventDefault();
    const now = STEPS.findIndex(({ id }) => id === tab.dataset.tab);
    const { id } = STEPS[(now + move + STEPS.length) % STEPS.length]!;
    openStep(id);
    root.querySelector<HTMLElement>(`#tab-${id}`)!.focus({ preventScroll: true });
  });

  root.dataset.ready = '';
}
