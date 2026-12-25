import { boxDate, isIsoDate, shortDate } from './dates';
import { html, type Html } from './html';
import { icon, tile, type IconName } from './icons';

export interface FieldView {
  name: string;
  label: string;
  value: unknown;
  isEditable?: boolean;
}

export function showValue(value: unknown): Html | string {
  if (value === true || value === false) {
    return html`<span class="sf-tick ${value ? 'is-on' : ''}" role="img" aria-label="${value ? 'Yes' : 'No'}">${value ? icon('check', 12) : ''}</span>`;
  }
  if (isIsoDate(value)) return shortDate(value);
  if (Array.isArray(value)) return value.join('; ');
  return value === null || value === undefined ? '' : String(value);
}

export function field({ name, label, value, isEditable }: FieldView): Html {
  return html`<div class="sf-field" data-field="${name}">
    <dt>${label}</dt>
    <dd><span class="sf-value">${showValue(value)}</span>${isEditable
      ? html`<button type="button" class="sf-pencil" data-edit="${name}" aria-label="Edit ${label}">${icon('pencil', 13)}</button>`
      : ''}</dd>
  </div>`;
}

export function section(title: string, fields: readonly (Html | string)[]): Html {
  return html`<details class="sf-section" open>
    <summary>${icon('down', 14)}<h3>${title}</h3></summary>
    <dl class="sf-fields">${fields}</dl>
  </details>`;
}

export interface RecordHeader {
  icon: IconName;
  kind: string;
  title: string;
  facts: readonly FieldView[];
  actions?: Html;
}

export function recordHeader({ icon: name, kind, title, facts, actions }: RecordHeader): Html {
  return html`<header class="sf-card sf-record">
    <div class="sf-record__top">
      ${tile(name, name, 'medium')}
      <div><p>${kind}</p><h2>${title}</h2></div>
      ${actions ? html`<div class="sf-record__actions">${actions}</div>` : ''}
    </div>
    <dl class="sf-facts">${facts.map(
      ({ name: field_, label, value }) =>
        html`<div data-field="${field_}"><dt>${label}</dt><dd class="sf-value">${showValue(value)}</dd></div>`,
    )}</dl>
  </header>`;
}

export function statusPath(steps: readonly string[], current: string, picked: string | null, button: string): Html {
  const now = steps.indexOf(current);
  const state = (step: string, index: number) => {
    if (step === current) return index === steps.length - 1 ? 'is-won' : 'is-current';
    return index < now ? 'is-done' : '';
  };
  return html`<div class="sf-card sf-path" data-field="status">
    <ol aria-label="Status path">${steps.map(
      (step, index) => html`<li class="${state(step, index)} ${step === picked ? 'is-picked' : ''}">
        <button type="button" data-step="${step}" aria-pressed="${step === (picked ?? current) ? 'true' : 'false'}">
          ${index < now ? icon('check', 14) : ''}<span>${step}</span>
        </button>
      </li>`,
    )}</ol>
    <button type="button" class="sf-btn sf-btn--brand" data-action="advance">${icon('check', 12)}<span>${button}</span></button>
  </div>`;
}

export interface TimelineEntry {
  id: string;
  kind: 'note' | 'call' | 'event' | 'email' | 'task';
  title: string;
  date: string;
  line: string;
  more?: Html;
}

const ENTRY_ICONS: Record<TimelineEntry['kind'], IconName> = {
  note: 'note',
  call: 'call',
  event: 'calendar',
  email: 'email',
  task: 'task',
};

function entry({ id, kind, title, date, line, more }: TimelineEntry): Html {
  const head = html`${tile(ENTRY_ICONS[kind], kind)}<span class="sf-entry__title">${title}</span><time datetime="${date}">${shortDate(date)}</time>`;
  return html`<li class="sf-entry sf-entry--${kind}" data-entry="${id}">
    ${more
      ? html`<details><summary>${icon('down', 12)}${head}</summary><div class="sf-entry__more">${more}</div></details>`
      : html`<div class="sf-entry__head">${head}</div>`}
    <p>${line}</p>
  </li>`;
}

export function timeline(upcoming: readonly TimelineEntry[], past: readonly TimelineEntry[]): Html {
  const group = (title: string, entries: readonly TimelineEntry[], empty: string) => html`<section class="sf-timeline__group">
    <h4>${title}</h4>
    ${entries.length > 0 ? html`<ol>${entries.map(entry)}</ol>` : html`<p class="sf-timeline__empty">${empty}</p>`}
  </section>`;
  return html`<section class="sf-card sf-timeline" aria-label="Activity">
    <h3 class="sf-tab"><span>Activity</span></h3>
    ${group('Upcoming & Overdue', upcoming, 'No activities to show.')}
    ${group('Past Activity', past, 'No past activity.')}
  </section>`;
}

export interface ListView {
  icon: IconName;
  kind: string;
  title: string;
  columns: readonly { name: string; label: string }[];
  rows: readonly { id: string; cells: readonly unknown[] }[];
}

export function listView({ icon: name, kind, title, columns, rows }: ListView): Html {
  return html`<section class="sf-card sf-list">
    <header class="sf-record__top">${tile(name, name, 'medium')}<div><p>${kind}</p><h2>${title}</h2></div></header>
    <p class="sf-list__count">${rows.length} items</p>
    <table>
      <thead><tr>${columns.map(({ name: column, label }) => html`<th scope="col" data-column="${column}">${label}</th>`)}</tr></thead>
      <tbody>${rows.map(
        ({ id, cells }) => html`<tr data-row="${id}">${cells.map((cell, index) =>
          index === 0
            ? html`<th scope="row" data-column="${columns[0]!.name}"><button type="button" class="sf-link" data-open="${id}">${cell}</button></th>`
            : html`<td data-column="${columns[index]!.name}" data-field="${columns[index]!.name}"><span class="sf-value">${showValue(cell)}</span></td>`,
        )}</tr>`,
      )}</tbody>
    </table>
  </section>`;
}

export function toast(kind: 'error' | 'success', title: string, text = ''): Html {
  return html`<div class="sf-toast sf-toast--${kind}" role="${kind === 'error' ? 'alert' : 'status'}">
    <div><strong>${title}</strong>${text ? html`<p>${text}</p>` : ''}</div>
    <button type="button" data-action="close-toast" aria-label="Close message">${icon('close', 16)}</button>
  </div>`;
}

export const dateForBox = (value: unknown): string => (isIsoDate(value) ? boxDate(value) : String(value ?? ''));
