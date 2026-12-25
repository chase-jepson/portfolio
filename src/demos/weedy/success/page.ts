import { html, type Html } from '../../salesforce/html';
import { field, listView, recordHeader, section, type FieldView } from '../../salesforce/parts';
import type { Values } from '../engine/types';
import type { World } from '../engine/world';
import { activity } from '../ui/activity';

const SECTIONS = [
  {
    title: 'Account Information',
    fields: [
      ['name', 'Account Name'],
      ['owner', 'Account Owner'],
      ['city', 'City'],
      ['state', 'State'],
    ],
  },
  {
    title: 'Customer Success',
    fields: [
      ['last_check_in', 'Last AM Check-In Date'],
      ['last_on_site_visit', 'Last On-Site Visit Date'],
      ['survey_status', 'Handoff Survey Status'],
    ],
  },
  {
    title: 'Churn',
    fields: [
      ['churn_risk', 'Churn Risk'],
      ['projected_churn_date', 'Projected Churn Date'],
      ['churn_reason', 'Primary Projected Churn Reason'],
      ['churn_note_date', 'Last Churn Note Updated'],
      ['churn_note', 'Current Projected Churn Note'],
    ],
  },
] as const;

const LABELS: Readonly<Record<string, string>> = {
  ...Object.fromEntries(SECTIONS.flatMap(({ fields }) => fields.map(([name, label]) => [name, label]))),
  rating: 'Handoff Rating',
  did_well: 'Positive Feedback',
  could_improve: 'Negative Feedback',
  email: 'Email',
  account: 'Account',
  job_title: 'Title',
  first_name: 'First Name',
  last_name: 'Last Name',
};
export const labelFor = (name: string) => LABELS[name] ?? name;

const view = (record: Values, name: string): FieldView => ({ name, label: labelFor(name), value: record[name] });
const people = (world: World, account: string) =>
  Object.values(world.records).filter(({ kind, account: owner }) => kind === 'contact' && owner === account);

export function accountPage(world: World, id: string): Html {
  const record = world.records[id]!;
  const facts = ['owner', 'churn_risk', 'last_check_in', 'last_on_site_visit', 'survey_status', 'city'];
  const contacts = people(world, id).map(({ id: contact, name, job_title }) => ({
    name: String(contact),
    label: String(name),
    value: job_title,
  }));
  return html`${recordHeader({ icon: 'account', kind: 'Account', title: String(record.name), facts: facts.map((name) => view(record, name)) })}
  <div class="sf-columns">
    <section class="sf-card sf-details" aria-label="Details"><h3 class="sf-tab"><span>Details</span></h3>
      ${SECTIONS.map(({ title, fields }) => section(title, fields.map(([name]) => field(view(record, name)))))}
      ${section('Contacts', contacts.length > 0 ? contacts.map(field) : [html`<div class="sf-field"><dt>Contacts</dt><dd>None yet</dd></div>`])}
    </section>
    ${activity(world, id)}
  </div>`;
}

const COLUMNS = ['name', 'churn_risk', 'last_check_in', 'last_on_site_visit', 'survey_status'].map((name) => ({ name, label: labelFor(name) }));

export function accountList(world: World): Html {
  const rows = Object.values(world.records)
    .filter(({ kind }) => kind === 'account')
    .map((record) => ({ id: String(record.id), cells: COLUMNS.map(({ name }) => record[name]) }));
  return listView({ icon: 'account', kind: 'Accounts', title: 'My Accounts', columns: COLUMNS, rows });
}
