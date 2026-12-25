import { addDays, addMonths, monthGrid, monthName, parseDate, boxDate } from './dates';
import { html, type Html } from './html';
import { icon, tile } from './icons';
import type { Row } from './controls';

export interface PopupOptions {
  root: HTMLElement;
  today: () => string;
  find: (source: string, words: string) => readonly Row[];
  onPick: (control: HTMLElement, value: string | null) => void;
}

const GAP = 2;
const EDGE = 4;
const LAYER_ID = 'sf-layer';
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const results = (rows: readonly Row[], active: number): Html =>
  rows.length === 0
    ? html`<p class="sf-layer__empty" role="status">No results. Try other words.</p>`
    : html`<ul role="listbox" aria-label="Results">${rows.map(
        (row, index) => html`<li role="option" id="${LAYER_ID}-${index}" data-pick="${row.id}" aria-selected="${index === active ? 'true' : 'false'}">
          ${tile(row.icon)}<span>${row.number ? html`<b>${row.number}</b>` : ''}<span>${row.name}</span></span></li>`,
      )}</ul>`;

const calendar = (shown: string, chosen: string | null, today: string): Html => html`<div class="sf-calendar" role="dialog" aria-label="Choose a date">
  <header>
    <button type="button" data-month="-1" aria-label="Previous month">${icon('back', 14)}</button>
    <strong aria-live="polite">${monthName(shown)} ${shown.slice(0, 4)}</strong>
    <button type="button" data-month="1" aria-label="Next month" class="is-next">${icon('back', 14)}</button>
  </header>
  <table role="grid"><thead><tr>${DAYS.map((day) => html`<th scope="col">${day}</th>`)}</tr></thead>
    <tbody>${monthGrid(shown).map(
      (week) => html`<tr>${week.map((day) => {
        const isOther = day.slice(0, 7) !== shown.slice(0, 7);
        return html`<td><button type="button" data-day="${day}" tabindex="${day === shown ? 0 : -1}" aria-label="${boxDate(day)}"
          ${day === chosen ? html`aria-pressed="true"` : ''} ${day === today ? html`aria-current="date"` : ''} class="${isOther ? 'is-other' : ''}">${Number(day.slice(8))}</button></td>`;
      })}</tr>`,
    )}</tbody></table>
  <button type="button" class="sf-link" data-day="${today}" data-today>Today</button>
</div>`;

export function addPopups({ root, today, find, onPick }: PopupOptions): { close: () => void } {
  const layer = document.createElement('div');
  layer.id = LAYER_ID;
  layer.className = 'sf-layer';
  layer.hidden = true;
  root.append(layer);

  let anchor: HTMLInputElement | null = null;
  let rows: readonly Row[] = [];
  let active = -1;
  let shownDay = '';

  function place() {
    const box = anchor!.getBoundingClientRect();
    const isCalendar = anchor!.hasAttribute('data-date');
    layer.style.width = isCalendar ? '' : `${box.width}px`;
    const { offsetHeight: height, offsetWidth: width } = layer;
    const below = innerHeight - box.bottom - GAP - EDGE;
    const isBelow = height <= below || below >= box.top;
    layer.style.top = `${Math.max(EDGE, isBelow ? Math.min(box.bottom + GAP, innerHeight - height - EDGE) : box.top - GAP - height)}px`;
    layer.style.left = `${Math.max(EDGE, Math.min(box.left, innerWidth - width - EDGE))}px`;
  }

  function close() {
    if (!anchor) return;
    anchor.setAttribute('aria-expanded', 'false');
    anchor.removeAttribute('aria-activedescendant');
    if (anchor.hasAttribute('data-date')) anchor.removeAttribute('aria-expanded');
    anchor = null;
    layer.hidden = true;
    layer.replaceChildren();
  }

  function showResults(input: HTMLInputElement) {
    if (anchor !== input) close();
    anchor = input;
    rows = find(input.dataset.search!, input.value);
    active = Math.min(active, rows.length - 1);
    layer.innerHTML = results(rows, active).markup;
    layer.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    input.setAttribute('aria-controls', LAYER_ID);
    if (active >= 0) input.setAttribute('aria-activedescendant', `${LAYER_ID}-${active}`);
    else input.removeAttribute('aria-activedescendant');
    place();

    const selected = layer.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!selected) layer.scrollTop = 0;
    else if (selected.offsetTop < layer.scrollTop) layer.scrollTop = selected.offsetTop;
    else if (selected.offsetTop + selected.offsetHeight > layer.scrollTop + layer.clientHeight) {
      layer.scrollTop = selected.offsetTop + selected.offsetHeight - layer.clientHeight;
    }
  }

  function showCalendar(input: HTMLInputElement, day?: string) {
    if (anchor !== input) close();
    anchor = input;
    const chosen = parseDate(input.value);
    shownDay = day ?? chosen ?? today();
    layer.innerHTML = calendar(shownDay, chosen, today()).markup;
    layer.hidden = false;
    place();
    layer.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true });
  }

  function pick(value: string | null) {
    const control = anchor!;
    close();
    onPick(control, value);
  }

  root.addEventListener('focusin', ({ target }) => {
    const input = (target as HTMLElement).closest<HTMLInputElement>('[data-search]');
    if (input) {
      active = -1;
      showResults(input);
    } else if (anchor && !layer.contains(target as Node) && target !== anchor) close();
  });

  root.addEventListener('input', ({ target }) => {
    const input = (target as HTMLElement).closest<HTMLInputElement>('[data-search]');
    if (!input) return;
    active = input.value ? 0 : -1;
    showResults(input);
  });

  root.addEventListener('pointerdown', (event) => {
    const target = event.target as HTMLElement;
    if (target.closest('[data-pick]')) event.preventDefault();
    else if (anchor && !layer.contains(target) && target !== anchor && !target.closest('[data-calendar]')) close();
  });

  root.addEventListener('click', ({ target }) => {
    const element = target as HTMLElement;
    const search = element.closest<HTMLInputElement>('[data-search]');
    if (search && layer.hidden) showResults(search);
    const result = element.closest<HTMLElement>('[data-pick]');
    if (result) return pick(result.dataset.pick!);
    const opener = element.closest<HTMLElement>('[data-calendar]');
    if (opener) {
      const input = document.getElementById(opener.dataset.calendar!) as HTMLInputElement;
      return anchor === input ? close() : showCalendar(input);
    }
    const month = element.closest<HTMLElement>('[data-month]');
    if (month) return showCalendar(anchor!, addMonths(shownDay, Number(month.dataset.month)));
    const day = element.closest<HTMLElement>('[data-day]');
    if (day) {
      const input = anchor!;
      pick(day.dataset.day!);
      input.focus({ preventScroll: true });
    }
  });

  root.addEventListener('change', ({ target }) => {
    const input = (target as HTMLElement).closest<HTMLInputElement>('[data-date]');
    if (input) onPick(input, input.value.trim() ? (parseDate(input.value) ?? input.value) : null);
  });

  const DAY_KEYS: Record<string, (day: string) => string> = {
    ArrowLeft: (day) => addDays(day, -1),
    ArrowRight: (day) => addDays(day, 1),
    ArrowUp: (day) => addDays(day, -7),
    ArrowDown: (day) => addDays(day, 7),
    PageUp: (day) => addMonths(day, -1),
    PageDown: (day) => addMonths(day, 1),
  };

  root.addEventListener('keydown', (event) => {
    const target = event.target as HTMLElement;
    if (event.key === 'Escape' && anchor) {
      const input = anchor;
      event.stopPropagation();
      close();
      return input.focus({ preventScroll: true });
    }
    const day = target.dataset.day;
    if (day && !('today' in target.dataset) && DAY_KEYS[event.key]) {
      event.preventDefault();
      return showCalendar(anchor!, DAY_KEYS[event.key]!(day));
    }
    if (target.hasAttribute('data-date') && event.key === 'ArrowDown') {
      event.preventDefault();
      return showCalendar(target as HTMLInputElement);
    }
    if (!target.hasAttribute('data-search')) return;
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (step !== 0) {
      event.preventDefault();
      active = rows.length === 0 ? -1 : (active + step + rows.length) % rows.length;
      showResults(target as HTMLInputElement);
    } else if (event.key === 'Enter' && !layer.hidden && rows[active]) {
      event.preventDefault();
      pick(rows[active]!.id);
    }
  });

  const follow = () => anchor && place();
  root.addEventListener('scroll', ({ target }) => !layer.contains(target as Node) && follow(), true);
  addEventListener('resize', follow);
  return { close };
}
