import type { Html } from '../../salesforce/html';
import { html } from '../../salesforce/html';
import { field, listView, recordHeader, section, statusPath, type FieldView } from '../../salesforce/parts';
import tool from '../data/implementation.json';
import type { Values } from '../engine/types';
import type { World } from '../engine/world';
import { activity } from '../ui/activity';
import { PAYMENTS, stepsFor } from './logic';

export type FieldType = 'text' | 'long' | 'date' | 'list' | 'tick' | 'locked';

export interface CaseField {
  name: string;
  label: string;
  type: FieldType;
  options?: readonly string[];
}

const { options } = tool;
export const STATUSES = ['New', 'Assigned', 'Kickoff', 'Implementation', 'Live', 'Closed', 'On Hold', 'Failed to Deploy'];

const locked = (name: string, label: string): CaseField => ({ name, label, type: 'locked' });
const date = (name: string, label: string): CaseField => ({ name, label, type: 'date' });
const words = (name: string, label: string): CaseField => ({ name, label, type: 'text' });
const long = (name: string, label: string): CaseField => ({ name, label, type: 'long' });
const tick = (name: string, label: string): CaseField => ({ name, label, type: 'tick' });
const list = (name: string, label: string, choices: readonly string[]): CaseField => ({ name, label, type: 'list', options: choices });

export const SECTIONS: readonly { title: string; fields: readonly CaseField[] }[] = [
  {
    title: 'Case Information',
    fields: [
      locked('owner', 'Case Owner'),
      list('status', 'Status', STATUSES),
      locked('number', 'Case Number'),
      locked('prior_status', 'Prior Status'),
      locked('store', 'Account Name'),
      locked('last_activity', 'Last Activity Date'),
      list('contact_status', 'Contact Status', options.contact_status),
      locked('last_activity_note', 'Last Activity Note'),
    ],
  },
  {
    title: 'Deployment',
    fields: [
      date('kickoff_date', 'Kickoff Date'),
      date('projected_go_live', 'Projected Go Live Date'),
      tick('kickoff_email_sent', 'Kickoff Email Sent'),
      list('probability', 'Go Live Probability', options.go_live_probability),
      date('delivery_date', 'Instance Delivery Date'),
      list('delay_reason', 'Projected Go Live Delayed Reason', options.delay_reason),
      tick('implementation_email_sent', 'Implementation Email Sent'),
      date('actual_go_live', 'Actual Go Live Date'),
      words('store_address', 'Treez URL'),
      long('late_reason', 'Go Live Late Reason'),
      list('deployment_type', 'Deployment Type', options.deployment_type),
      tick('live_email_sent', 'Live Congrats Email Sent'),
      locked('request_status', 'Instance Request Status'),
      date('project_start', 'Project Start Date'),
    ],
  },
  {
    title: 'Notes',
    fields: [
      long('description', 'Description'),
      long('win_story', 'Onboarding Win Story'),
      list('on_hold_reason', 'On Hold Reason', options.on_hold_reason),
      long('on_hold_notes', 'On Hold Notes'),
    ],
  },
  {
    title: 'Additional Information',
    fields: [
      locked('type', 'Type'),
      list('business_type', 'Business Type', options.business_type),
      locked('shop_type', 'Shop Type'),
      words('previous_system', 'Previous POS'),
      locked('integrations', 'Integrations'),
      list('pay_product', 'Pay Product', options.pay_product),
      tick('address_confirmed', 'Address Confirmed'),
      tick('license_confirmed', 'License Confirmed'),
      tick('welcome_email_sent', 'Welcome Email Sent'),
      locked('survey_status', 'Handoff Survey Status'),
    ],
  },
  {
    title: 'Main Contact',
    fields: [
      locked('contact_primary', 'Primary Contact'),
      locked('contact_it', 'IT Contact'),
      locked('contact_inventory', 'Inventory Contact'),
      locked('contact_taxes', 'Taxes Contact'),
      words('street', 'Street'),
      words('city', 'City'),
      words('state', 'State'),
      locked('certified_contact', 'Treez Certified Contact'),
    ],
  },
  { title: 'Sale', fields: [locked('salesperson', 'Salesperson'), locked('customer_success_manager', 'Customer Success Manager')] },
  {
    title: 'Churn',
    fields: [
      list('churn_risk', 'Churn Risk', options.churn_risk),
      date('churn_date', 'Churn Date'),
      long('churn_risk_notes', 'Churn Risk Notes'),
      list('churn_reason', 'Churn Reason', options.churn_reason),
      locked('prior_churn_risk', 'Prior Churn Risk'),
      long('churn_notes', 'Churn Notes'),
    ],
  },
  { title: 'System Information', fields: [locked('created', 'Created Date'), locked('id', 'Record ID')] },
];

export const CASE_FIELDS: readonly CaseField[] = SECTIONS.flatMap(({ fields }) => fields);
const LABELS: Readonly<Record<string, string>> = {
  ...Object.fromEntries(CASE_FIELDS.map(({ name, label }) => [name, label])),
  case_assigned: 'Case Assigned',
  survey_complete: 'Go Live Survey Complete',
  has_subscription: 'Subscription',
  request_due: 'Instance Request Due Date',
  handoff_rating: 'Handoff Rating',
  handoff_did_well: 'Positive Feedback',
  handoff_could_improve: 'Negative Feedback',
  sent_to_project_tool: 'Sent to Rocketlane',
  zip: 'Zip Code',
};
export const labelFor = (name: string) => LABELS[name] ?? name;

const fact = (record: Values, name: string): FieldView => ({ name, label: labelFor(name), value: record[name] });

export function pathButton(record: Values, picked: string | null): string {
  if (picked && picked !== record.status) return 'Mark as Current Status';
  return record.status === 'Closed' ? 'Change Closed Status' : 'Mark Status as Complete';
}

export function casePage(world: World, id: string, picked: string | null, details?: Html): Html {
  const record = world.records[id]!;
  const facts = ['owner', 'kickoff_date', 'projected_go_live', 'probability', 'last_activity', 'contact_primary'];
  return html`${recordHeader({
    icon: 'case',
    kind: 'Case',
    title: String(record.case_name),
    facts: facts.map((name) => fact(record, name)),
    actions: html`<button type="button" class="sf-btn" data-edit="status">Edit</button>`,
  })}
  ${statusPath(stepsFor(record.type), String(record.status), picked, pathButton(record, picked))}
  <div class="sf-columns">
    <section class="sf-card sf-details" aria-label="Details"><h3 class="sf-tab"><span>Details</span></h3>${details ?? caseDetails(record)}</section>
    ${activity(world, id)}
  </div>`;
}

const caseDetails = (record: Values): Html =>
  html`${SECTIONS.map(({ title, fields }) =>
    section(title, fields.map(({ name, label, type }) => field({ name, label, value: record[name], isEditable: type !== 'locked' }))),
  )}`;

const COLUMNS = [
  { name: 'case_name', label: 'Subject' },
  { name: 'status', label: 'Status' },
  { name: 'owner', label: 'Case Owner' },
  { name: 'projected_go_live', label: 'Projected Go Live Date' },
  { name: 'last_activity', label: 'Last Activity Date' },
];

export function caseList(world: World): Html {
  const byName = Object.values(world.records).toSorted((a, b) => String(a.case_name).localeCompare(String(b.case_name)));
  const rows = byName.map((record) => ({
    id: String(record.id),
    cells: COLUMNS.map(({ name }) => record[name]),
  }));
  return listView({ icon: 'case', kind: 'Cases', title: 'All Launches', columns: COLUMNS, rows });
}

const SKIPS: Readonly<Record<string, { next: readonly string[]; message: string }>> = {
  New: { next: ['Assigned', 'On Hold'], message: 'Please update the Status to Assigned or On Hold.' },
  Assigned: { next: ['Kickoff', 'On Hold'], message: 'Please update the Status to Kickoff or On Hold.' },
  Kickoff: { next: ['Implementation', 'On Hold'], message: 'Please update the Status to Implementation or On Hold.' },
  Live: { next: ['Closed'], message: 'Please update the Status to Closed.' },
};
const USE_WEEDY = {
  kickoff: 'Please use Weedy to update the Status and Kickoff Date once you have completed the Kickoff meeting.',
  delivery: "Please use Weedy to update the Status and Instance Delivery Date once the client's instance is active.",
  projected: 'Please use Weedy to update the Projected Go Live date once you have completed the Kickoff meeting.',
  payments: 'Set TreezPay status to Live before Closing',
};

export function ruleAgainst(before: Values, after: Values): { field: string; message: string } | null {
  const [from, to] = [String(before.status), String(after.status)];
  const isMoved = from !== to;
  const isChanged = (name: string) => (after[name] ?? null) !== (before[name] ?? null);
  if (before.type === PAYMENTS) {
    return to === 'Closed' && from !== 'Live' && isMoved ? { field: 'status', message: USE_WEEDY.payments } : null;
  }
  const skip = SKIPS[from];
  if (isMoved && skip && !skip.next.includes(to)) return { field: 'status', message: skip.message };
  const isBeforeKickoff = from === 'New' || from === 'Assigned';
  if (isMoved && to === 'Kickoff' && isBeforeKickoff) return { field: 'status', message: USE_WEEDY.kickoff };
  if (isBeforeKickoff && isChanged('kickoff_date')) return { field: 'kickoff_date', message: USE_WEEDY.kickoff };
  if (isMoved && to === 'Implementation' && from === 'Kickoff') return { field: 'status', message: USE_WEEDY.delivery };
  if ((isBeforeKickoff || from === 'Kickoff') && isChanged('delivery_date')) return { field: 'delivery_date', message: USE_WEEDY.delivery };
  if (!after.projected_go_live && before.projected_go_live) return { field: 'projected_go_live', message: USE_WEEDY.projected };
  return null;
}
