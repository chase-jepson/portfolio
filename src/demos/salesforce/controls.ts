import { dateForBox, showValue } from './parts';
import { html, type Html } from './html';
import { icon, tile, type IconName } from './icons';

export interface Box {
  id: string;
  name: string;
  label: string;
  isRequired?: boolean;
  isLabelHidden?: boolean;
  help?: string;
  error?: string;
}

export interface Choice {
  id: string;
  label: string;
}

export interface Row {
  id: string;
  name: string;
  number?: string;
  icon: IconName;
  cells?: readonly unknown[];
}

const star = (box: Box) => (box.isRequired ? html`<abbr title="required">*</abbr>` : '');
const errorId = (box: Box) => `${box.id}-error`;
const hint = (box: Box) => html`<p class="sf-error" id="${errorId(box)}">${box.error ?? ''}</p>`;
const about = (box: Box) =>
  html`id="${box.id}" data-control="${box.name}" aria-describedby="${errorId(box)}" ${box.isRequired ? html`aria-required="true"` : ''} ${box.error ? html`aria-invalid="true"` : ''}`;

function wrap(box: Box, control: Html, tag: 'label' | 'group' = 'label'): Html {
  const label = html`${star(box)}${box.label}`;
  const shown = box.isLabelHidden ? 'sf-label sf-only-read' : 'sf-label';
  if (tag === 'group') {
    return html`<fieldset class="sf-box ${box.error ? 'has-error' : ''}" data-box="${box.name}" aria-describedby="${errorId(box)}">
      <legend class="${shown}">${label}</legend>${control}${hint(box)}</fieldset>`;
  }
  return html`<div class="sf-box ${box.error ? 'has-error' : ''}" data-box="${box.name}">
    <label class="${shown}" for="${box.id}">${label}</label>
    ${box.help ? html`<p class="sf-help">${box.help}</p>` : ''}${control}${hint(box)}</div>`;
}

export const textBox = (box: Box, value: string, type: 'text' | 'number' | 'tel' = 'text'): Html =>
  wrap(box, html`<input class="sf-input" type="${type}" ${about(box)} value="${value}" autocomplete="off" ${type === 'number' ? html`min="0" inputmode="numeric"` : ''}>`);

export const longBox = (box: Box, value: string): Html =>
  wrap(box, html`<textarea class="sf-input sf-input--long" rows="2" ${about(box)} autocomplete="off">\n${value}</textarea>`);

export const listBox = (box: Box, choices: readonly Choice[], value: string): Html =>
  wrap(
    box,
    html`<div class="sf-select"><select class="sf-input" ${about(box)} autocomplete="off">
      <option value="">--None--</option>
      ${choices.map(({ id, label }) => html`<option value="${id}" ${id === value ? html`selected` : ''}>${label}</option>`)}
    </select>${icon('updown', 14)}</div>`,
  );

export const tickBox = (box: Box, isOn: boolean): Html =>
  html`<div class="sf-box sf-box--tick" data-box="${box.name}">
    <label class="sf-choice"><input type="checkbox" ${about(box)} autocomplete="off" ${isOn ? html`checked` : ''}><span>${star(box)}${box.label}</span></label>${hint(box)}</div>`;

export const roundButtons = (box: Box, choices: readonly Choice[], value: string): Html =>
  wrap(
    box,
    html`<div class="sf-choices">${choices.map(
      ({ id, label }) => html`<label class="sf-choice"><input type="radio" name="${box.id}" data-control="${box.name}" value="${id}" ${id === value ? html`checked` : ''}><span>${label}</span></label>`,
    )}</div>`,
    'group',
  );

export const tickList = (box: Box, rows: readonly Row[], picked: readonly string[], empty: string): Html =>
  wrap(
    box,
    rows.length === 0
      ? html`<p class="sf-empty">${empty}</p>`
      : html`<div class="sf-choices">${rows.map(
          ({ id, name }) => html`<label class="sf-choice"><input type="checkbox" data-control="${box.name}" data-many value="${id}" ${picked.includes(id) ? html`checked` : ''}><span>${name}</span></label>`,
        )}</div>`,
    'group',
  );

export const dateBox = (box: Box, value: unknown): Html =>
  wrap(
    box,
    html`<div class="sf-with-icon"><input class="sf-input" type="text" ${about(box)} data-date value="${dateForBox(value)}" autocomplete="off">
    <button type="button" class="sf-inside" data-calendar="${box.id}" aria-label="Choose a date for ${box.label}">${icon('calendar', 15)}</button></div>`,
  );

export function searchBox(box: Box, source: string, chosen: Row | undefined, placeholder = 'Search...'): Html {
  const control = chosen
    ? html`<div class="sf-chosen" ${about(box)} tabindex="-1">${tile(chosen.icon)}<span title="${chosen.name}">${chosen.number ?? chosen.name}</span>
        <button type="button" data-clear="${box.name}" aria-label="Clear ${box.label}: ${chosen.name}">${icon('close', 13)}</button></div>`
    : html`<div class="sf-with-icon"><input class="sf-input" type="text" role="combobox" ${about(box)} data-search="${source}" placeholder="${placeholder}"
        aria-expanded="false" aria-autocomplete="list" autocomplete="off"><span class="sf-inside">${icon('search', 14)}</span></div>`;
  return wrap(box, control);
}

export interface TableBox {
  columns: readonly string[];
  rows: readonly Row[];
  pick: 'one' | 'many' | 'none';
  picked: readonly string[];
  empty: string;
}

export function tableBox(box: Box, { columns, rows, pick, picked, empty }: TableBox): Html {
  const title = html`${star(box)}${box.label}`;
  const input = ({ id, name }: Row) =>
    pick === 'none'
      ? ''
      : html`<td class="sf-table__pick"><input type="${pick === 'one' ? 'radio' : 'checkbox'}" name="${box.id}" data-control="${box.name}" ${pick === 'many' ? html`data-many` : ''}
          value="${id}" aria-label="${name}" ${picked.includes(id) ? html`checked` : ''}></td>`;
  const span = columns.length + (pick === 'none' ? 0 : 1);
  return html`<div class="sf-box ${box.error ? 'has-error' : ''}" data-box="${box.name}">
    <table class="sf-table" id="${box.id}" tabindex="-1">
      <caption class="${box.isLabelHidden ? 'sf-only-read' : ''}">${title}</caption>
      <thead><tr>${pick === 'none' ? '' : html`<td></td>`}${columns.map((column) => html`<th scope="col">${column}</th>`)}</tr></thead>
      <tbody>${rows.length === 0
        ? html`<tr><td colspan="${span}" class="sf-empty">${empty}</td></tr>`
        : rows.map((row) => html`<tr>${input(row)}${(row.cells ?? [row.name]).map((cell) => html`<td>${showValue(cell)}</td>`)}</tr>`)}</tbody>
    </table>${hint(box)}</div>`;
}

export function cardBox(box: Box, columns: readonly string[], rows: readonly Row[], picked: string, empty: string): Html {
  return wrap(
    box,
    rows.length === 0
      ? html`<p class="sf-empty">${empty}</p>`
      : html`<div class="sf-pick-cards">${rows.map(
          (row) => html`<label class="sf-pick-card"><input type="radio" name="${box.id}" data-control="${box.name}" value="${row.id}" ${row.id === picked ? html`checked` : ''}>
            <dl>${columns.map((column, index) => html`<div><dt>${column}</dt><dd>${showValue(row.cells?.[index])}</dd></div>`)}</dl></label>`,
        )}</div>`,
    'group',
  );
}
