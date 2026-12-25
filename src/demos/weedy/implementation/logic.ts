import data from '../data/cases.json';
import tool from '../data/implementation.json';
import { lookupIn, type Flow, type Logic } from '../engine/flow';
import type { Item, Lists } from '../engine/lists';
import type { Tool, Value, Values } from '../engine/types';
import type { Entry, World } from '../engine/world';
import { effects } from './effects';

const STEPS = ['New', 'Assigned', 'Kickoff', 'Implementation', 'Live', 'Closed'];
export const PAYMENTS = 'Treez Pay Onboarding';
export const USER = 'Robin Vale';

export const stepsFor = (type: Value | undefined) => (type === PAYMENTS ? STEPS.filter((step) => step !== 'Kickoff') : STEPS);

export function nextStatus(record: Values): string {
  const steps = stepsFor(record.type);
  const index = steps.indexOf(String(record.status));
  return index < 0 ? '' : (steps[index + 1] ?? '');
}

const isText = (value: Value | undefined): value is string => typeof value === 'string' && value !== '';

export function placeholders(flow: Flow): Values {
  const record = pickedCase(flow) ?? {};
  const related = relatedCase(flow);
  const integrations = (record.integrations ?? []) as readonly string[];
  return {
    ...record,
    current_status: record.status ?? '',
    next_status: nextStatus(record),
    previous_system: record.previous_system ?? '',
    store_address: record.store_address ?? '',
    implementation_manager: record.owner ?? '',
    rating: flow.answers.survey?.success ?? '',
    integrations: integrations.join('\n'),
    related_case_name: related?.case_name ?? '',
  };
}

const pickedCase = (flow: Flow): Values | undefined => flow.world.records[String(flow.answers.home?.case ?? '')];
const relatedCase = (flow: Flow): Values | undefined =>
  flow.loop ? flow.world.records[flow.loop.items[flow.loop.index] ?? ''] : undefined;

const CALLS: Readonly<Record<string, Values>> = {
  'Old Mill weekly check-in': {
    brief: 'The hardware shipped. The owner asked about training times.',
    highlights: 'Send the training calendar by Tuesday.',
  },
  'Finch kickoff recap': {
    brief: 'They keep the old system for one more week. Stock counts start on Monday.',
    highlights: 'Share the counting sheet before Friday.',
  },
};

export const logic: Logic = {
  tool: tool as unknown as Tool,
  requiredMessages: { 'home.option': 'Please select a choice.', 'home.case': 'A value is required.' },
  effects,
  record: (flow, name) => {
    if (name === 'case' || name === 'account') return pickedCase(flow);
    if (name === 'related') return relatedCase(flow);
    if (name === 'call') return CALLS[String(flow.answers.log_activity?.call ?? '')];
    return undefined;
  },
};

const PARTNERS = ['Delivery', 'Loyalty', 'Online menu', 'Payroll', 'Text messages'];
const STATES = ['AZ', 'CA', 'CO', 'MA', 'MI', 'NJ', 'NY'];

const caseItem = (record: Values): Item => ({
  id: String(record.id),
  name: String(record.case_name),
  number: String(record.number),
  icon: 'case',
  cells: [record.case_name ?? ''],
});
const plain = (icon: Item['icon']) => (name: string): Item => ({ id: name, name, icon, cells: [name] });
const unique = (names: readonly (Value | undefined)[]) => [...new Set(names.filter(isText))].toSorted();

export function lists(flow: Flow): Lists {
  const cases = Object.values(flow.world.records);
  const record = pickedCase(flow);
  const picked = (lookupIn(flow, logic)('home.store_cases') ?? []) as readonly string[];
  const isUnowned = ({ status, owner }: Values) => status === 'New' && !owner;
  const activity = record ? (flow.world.activity[String(record.id)] ?? []) : [];
  return {
    cases: cases.map(caseItem),
    new_store_cases: cases.filter((row) => isUnowned(row) && row.type !== PAYMENTS).map(caseItem),
    new_payment_cases: cases.filter((row) => isUnowned(row) && row.type === PAYMENTS).map(caseItem),
    picked_cases: cases.filter(({ id }) => picked.includes(String(id))).map(caseItem),
    related_cases: cases
      .filter((row) => record?.parent && row.parent === record.parent && row.id !== record.id && row.status === 'On Hold')
      .map((row) => ({ ...caseItem(row), cells: [row.case_name ?? '', row.projected_go_live ?? ''] })),
    managers: data.managers.map(plain('contact')),
    accounts: unique(cases.map(({ store }) => String(store).split(' - ')[0])).map(plain('account')),
    contacts: record ? unique([record.contact_primary, record.contact_inventory]).map(plain('contact')) : [],
    calls: Object.keys(CALLS).map(plain('call')),
    partners: PARTNERS.map(plain('account')),
    integrations: ((record?.integrations ?? []) as readonly string[]).map(plain('account')),
    states: STATES.map(plain('account')),
    subscriptions: record ? [{ ...plain('product')(String(record.store)), cells: [record.store ?? '', record.status ?? '', record.created ?? ''] }] : [],
    old_addresses: record?.store_address ? [plain('product')(String(record.store_address))] : [],
    activity: activity
      .filter(({ type }) => type !== 'Task')
      .map((entry, index) => ({ id: String(index), name: entry.title, icon: 'case', cells: [entry.date, entry.type, entry.note ?? entry.title] })),
  };
}

type SavedCase = (typeof data.cases)[number];

export function startWorld(today = data.today): World {
  const records = data.cases.map(({ activity: _, ...record }: SavedCase): [string, Values] => [
    record.id,
    { ...record, parent: record.parent ?? null },
  ]);
  const activity = data.cases.map(({ id, owner, activity: entries }: SavedCase): [string, readonly Entry[]] => [
    id,
    entries.map(({ type, note, date }) => ({ type: type as Entry['type'], title: note, date, by: owner ?? USER })).toReversed(),
  ]);
  return { today, user: USER, records: Object.fromEntries(records), activity: Object.fromEntries(activity), messages: [] };
}
