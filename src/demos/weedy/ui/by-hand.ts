import { dateBox, listBox, longBox, textBox, tickBox, type Box } from '../../salesforce/controls';
import { isIsoDate, parseDate } from '../../salesforce/dates';
import { html, type Html } from '../../salesforce/html';
import { field, section } from '../../salesforce/parts';
import { NOT_A_DATE } from '../engine/flow';
import type { Value, Values } from '../engine/types';
import { CASE_FIELDS, SECTIONS, type CaseField } from '../implementation/page';

export type RuleError = { field: string; message: string };

const text = (value: Value | undefined) => (value === null || value === undefined ? '' : String(value));

function editor({ name, label, type, options }: CaseField, record: Values, error: RuleError | null): Html {
  const value = record[name];
  const box: Box = { id: `case-${name}`, name: `case:${name}`, label, isRequired: name === 'status', error: error?.field === name ? error.message : undefined };
  if (type === 'locked') return field({ name, label, value });
  if (type === 'list') return listBox(box, (options ?? []).map((id) => ({ id, label: id })), text(value));
  if (type === 'date') return dateBox(box, value);
  if (type === 'long') return longBox(box, text(value));
  if (type === 'tick') return tickBox(box, value === true);
  return textBox(box, text(value));
}

export function caseForm(record: Values, error: RuleError | null): Html {
  return html`<div class="sf-editing">${SECTIONS.map(({ title, fields }) => section(title, fields.map((one) => editor(one, record, error))))}
    <footer>${error ? html`<div class="sf-snag" role="alert"><strong>We hit a snag.</strong><p>Review the errors on this page.</p><p>${error.message}</p></div>` : ''}
      <button type="button" class="sf-btn" data-action="cancel-edit">Cancel</button>
      <button type="button" class="sf-btn sf-btn--brand" data-action="save-edit">Save</button></footer></div>`;
}

export function dateAgainst(values: Values): RuleError | null {
  const wrong = CASE_FIELDS.find(({ name, type }) => type === 'date' && (values[name] ?? null) !== null && !isIsoDate(values[name]));
  return wrong ? { field: wrong.name, message: NOT_A_DATE } : null;
}

export function readForm(form: HTMLElement, record: Values): Values {
  const controls = [...form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('[data-control^="case:"]')];
  const typed = controls.map((control): [string, Value] => {
    const name = control.dataset.control!.slice('case:'.length);
    if (control instanceof HTMLInputElement && control.type === 'checkbox') return [name, control.checked || (record[name] === undefined ? null : false)];
    if (control.hasAttribute('data-date')) return [name, control.value.trim() === '' ? null : (parseDate(control.value) ?? control.value)];
    return [name, control.value === '' ? null : control.value];
  });
  return { ...record, ...Object.fromEntries(typed.filter(([name, value]) => value !== null || (record[name] ?? null) !== null)) };
}
