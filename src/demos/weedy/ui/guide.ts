import { html, type Html } from '../../salesforce/html';
import { icon } from '../../salesforce/icons';
import { SCENARIOS, type RoleId, type Scenario } from './scenarios';
import type { Summary } from './summary';

const ROLES: readonly { id: RoleId; label: string; short: string }[] = [
  { id: 'implementation', label: 'Implementation manager', short: 'Implementation' },
  { id: 'success', label: 'Customer success manager', short: 'Customer success' },
];

const count = (number: number, one: string, many = `${one}s`) => `${number} ${number === 1 ? one : many}`;

export interface GuideView {
  role: RoleId;
  scenario: Scenario;
  text: string;
  help: string | null;
  changed?: Changed | null;
}

export interface Changed {
  record: string;
  isOnPage: boolean;
}

const seeLabel = (isOnPage: boolean) => (isOnPage ? 'See the whole page' : 'Open the record');

function dayPicker(current: string): Html {
  const groups = [...new Set(SCENARIOS.map(({ role, group }) => `${role}|${group}`))];
  return html`<label class="g-days"><span class="g-small">Try</span><select data-action="scenario">
    ${groups.map((key) => {
      const [role, group] = key.split('|') as [RoleId, string];
      const { label: roleName, short } = ROLES.find(({ id }) => id === role)!;
      const days = SCENARIOS.filter((one) => one.role === role && one.group === group);
      return html`<optgroup label="${roleName}: ${group}">${days.map(
        ({ id, label }) => html`<option value="${id}" ${id === current ? html`selected` : ''}>${label} · ${short}</option>`,
      )}</optgroup>`;
    })}
  </select></label>`;
}

export function guideBar({ role, scenario, text, help, changed }: GuideView): Html {
  return html`<div class="g-row g-row--hint">
      <p data-part="hint" role="status">${text}</p>
      <button type="button" class="g-fill" data-action="fill" ${help ? '' : html`hidden`}>${help}</button>
      ${changed ? html`<button type="button" class="g-fill g-see" data-action="show-record" data-record="${changed.record}">${seeLabel(changed.isOnPage)}</button>` : ''}
    </div>
    <div class="g-row g-row--tools">
      <span class="g-tag">Added for this site</span>
      <div class="g-roles" role="group" aria-label="Who are you today?">${ROLES.map(
        ({ id, label }) => html`<button type="button" data-role="${id}" aria-pressed="${id === role ? 'true' : 'false'}">${label}</button>`,
      )}</div>
      ${dayPicker(scenario.id)}
    </div>`;
}

const MARKS = { field: 'check', entry: 'note', email: 'email', message: 'bell' } as const;

export interface CardView {
  answers: { count: number; screens: readonly string[] };
  summary: Summary;
  after?: string;
  next?: Scenario;
  openRecord?: string;
  isOnPage: boolean;
}

export function doneCard({ answers, summary, after, next, openRecord, isOnPage }: CardView): Html {
  const { items, changes, emails } = summary;
  const stores = items.filter(({ field }) => field === 'row').length;
  const { count: given, screens } = answers;
  const where = screens.length === 1 ? ` on the ${screens[0]} screen` : ` on ${screens.length} screens`;
  const start = stores > 1 ? [count(stores, 'store')] : given > 0 ? [`${count(given, 'answer')}${where}`] : [];
  const parts = [...start, items.length === 0 ? 'Nothing changed' : count(changes, 'change'), ...(emails > 0 ? [count(emails, 'email')] : [])];
  return html`<header><p class="g-tag">Added for this site</p><button type="button" data-action="close-card" aria-label="Close this list">${icon('close', 14)}</button></header>
    <h2>${parts.map((part) => html`<span>${part}.</span> `)}</h2>
    ${items.length > 0
      ? html`<ul>${items.map(({ label, value, kind }) => html`<li class="is-${kind}">${icon(MARKS[kind], 13)}<b>${label}</b><span>${value}</span></li>`)}</ul>`
      : ''}
    ${after ? html`<p>${after}</p>` : ''}
    <footer>
      ${openRecord ? html`<button type="button" data-action="show-record" data-record="${openRecord}">${seeLabel(isOnPage)}</button>` : ''}
      ${next ? html`<button type="button" class="is-main" data-action="scenario" data-scenario="${next.id}">Next: ${next.label}</button>` : ''}
    </footer>`;
}
