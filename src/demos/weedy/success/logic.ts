import data from '../data/accounts.json';
import tool from '../data/success.json';
import { answersOf, lookupIn, optionsOf, type Flow, type Logic } from '../engine/flow';
import type { Item, Lists } from '../engine/lists';
import type { Tool, Value, Values } from '../engine/types';
import type { Effect, Entry, World } from '../engine/world';

export const USER = 'Nadia Voss';
export const DEMO = 'demo';

const text = (value: Value | undefined) => (value === null || value === undefined ? '' : String(value));
const set = (record: string, values: Values): Effect => ({ kind: 'set', record, values });
const isKind = (kind: string) => (record: Values) => record.kind === kind;
const all = (world: World, kind: string) => Object.values(world.records).filter(isKind(kind));

const accountId = (flow: Flow) => {
  const survey = flow.world.records[text(flow.answers.home?.survey_case)];
  return text(flow.answers.home?.option === 'handoff_survey' ? survey?.account : flow.answers.home?.account);
};

function match(flow: Flow): Values {
  const email = text(flow.answers.create_contact?.email).trim().toLowerCase();
  const find = (kind: string) => all(flow.world, kind).find((record) => text(record.email).toLowerCase() === email);
  const contact = find('contact');
  const lead = find('lead');
  return { ...contact, contact: contact?.id ?? null, lead: lead?.id ?? null, lead_name: lead?.name ?? null };
}

const record: Logic['record'] = (flow, name) => {
  if (name === 'account') return flow.world.records[accountId(flow)];
  if (name === 'store') return flow.world.records[text(flow.answers.pick_subscription?.subscription)];
  if (name === 'call') return flow.world.records[text(flow.answers.log_activity?.call)];
  if (name === 'match') return match(flow);
  if (name === 'demo') return flow.world.records[DEMO];
  return undefined;
};

const subtype = (values: Values) => text(values.subtype_meeting ?? values.subtype_call ?? values.subtype_email);

function moveDates(...fields: string[]) {
  return (flow: Flow, logic: Logic): Effect[] => {
    const { date } = answersOf(flow, logic, 'log_activity');
    return [set(accountId(flow), Object.fromEntries(fields.map((field) => [field, date ?? null])))];
  };
}

function saveContact(screen: string, id: (flow: Flow) => string) {
  return (flow: Flow, logic: Logic): Effect[] => {
    const values = answersOf(flow, logic, screen);
    const name = `${text(values.first_name)} ${text(values.last_name)}`;
    return [set(id(flow), { ...values, kind: 'contact', id: id(flow), name })];
  };
}

const newContactId = (flow: Flow) => `CO-${String(all(flow.world, 'contact').length + 1).padStart(2, '0')}`;

export const effects: Logic['effects'] = {
  save_new_contact: saveContact('create_contact', newContactId),
  save_existing_contact: saveContact('contact_exists', (flow) => text(match(flow).contact)),
  save_activity: (flow, logic) => {
    const values = answersOf(flow, logic, 'log_activity');
    const { brief, highlights } = flow.answers.recorded_call ?? {};
    const summary = values.link_call === 'yes' ? [brief, highlights].map(text).filter(Boolean).join('\n') : text(values.summary);
    const entry: Entry = {
      type: values.type as Entry['type'],
      subtype: subtype(values),
      title: `Log Activity - ${subtype(values)}`,
      note: summary,
      date: text(values.date),
      by: flow.world.user,
    };
    return [{ kind: 'log', record: accountId(flow), entry }];
  },
  save_visit_dates: moveDates('last_check_in', 'last_on_site_visit'),
  save_check_in: moveDates('last_check_in'),
  save_survey: (flow, logic) => [
    set(text(flow.answers.home?.survey_case), { ...answersOf(flow, logic, 'handoff_survey'), survey_status: 'Both Complete' }),
    set(accountId(flow), { survey_status: 'Both Complete' }),
  ],
  save_reminder: (flow, logic) => {
    const { date, note } = answersOf(flow, logic, 'reminder');
    return [{ kind: 'log', record: USER, entry: { type: 'Task', title: text(note), date: text(date) } }];
  },
  save_churn_note: (flow, logic) => [
    set(accountId(flow), { churn_note: answersOf(flow, logic, 'churn_notes').note ?? null, churn_note_date: flow.world.today }),
  ],
  save_projected_churn: (flow, logic) => {
    const values = answersOf(flow, logic, 'projected_churn');
    return [
      set(accountId(flow), {
        churn_risk: values.risk ?? null,
        projected_churn_date: values.date_required ?? values.date_optional ?? null,
        churn_reason: values.reason ?? null,
        churn_note: values.notes ?? null,
        churn_note_date: flow.world.today,
      }),
    ];
  },
  save_store_request: (flow, logic) => {
    const { request, store_address, old_address } = answersOf(flow, logic, 'store_request');
    const options = optionsOf(logic.tool.screens.store_request!.fields.request!, flow, logic);
    const label = request === 'new' ? 'New Instance Request' : text(options.find(({ id }) => id === request)?.label);
    const title = `${label} - ${text(store_address ?? old_address)}`;
    return [
      { kind: 'log', record: accountId(flow), entry: { type: 'Note', title, date: flow.world.today, by: flow.world.user } },
      { kind: 'message', message: { via: 'Jira and Slack', to: 'DevOps', text: title } },
    ];
  },
};

export const logic: Logic = { tool: tool as unknown as Tool, effects, record };

const item = (icon: Item['icon']) => (row: Values): Item => ({ id: text(row.id), name: text(row.name), icon, cells: [row.name ?? ''] });

export function lists(flow: Flow): Lists {
  const { world } = flow;
  const stores = all(world, 'store');
  const owned = stores.filter(({ account }) => account === accountId(flow));
  return {
    accounts: all(world, 'account').map(item('account')),
    contacts: all(world, 'contact').map(item('contact')),
    calls: all(world, 'call').map(item('call')),
    handoffs: all(world, 'handoff').filter((row) => row.survey_status === 'IM Complete').map(item('account')),
    subscriptions: owned.map((row) => ({ ...item('product')(row), cells: [row.address ?? '', row.status ?? '', row.created ?? ''] })),
    old_addresses: owned.map((row) => ({ ...item('product')(row), id: text(row.address), name: text(row.address) })),
    stores: owned.map(item('product')),
  };
}

export function placeholders(flow: Flow): Values {
  const account = flow.world.records[accountId(flow)] ?? {};
  const survey = flow.world.records[text(flow.answers.home?.survey_case)] ?? {};
  return {
    first_name: flow.world.user.split(' ')[0]!,
    account_name: account.name ?? '',
    churn_risk: account.churn_risk ?? '',
    projected_churn_date: account.projected_churn_date ?? '',
    lead_name: lookupIn(flow, logic)('match.lead_name') ?? '',
    implementation_manager: survey.implementation_manager ?? '',
    customer_success_manager: survey.customer_success_manager ?? '',
  };
}

const LAST_CALL = 'Outbound Phone Call';
const CHECK_INS: Readonly<Record<string, string>> = {
  'AC-02': 'Opening week went well. They asked for a returns refresher.',
  'AC-03': 'First payments report looks right.',
  'AC-04': 'They close on Monday for two weeks to remodel.',
  'AC-05': 'Labels still print in the wrong order.',
};

export function notifications(world: World): string[] {
  return all(world, 'handoff')
    .filter(({ survey_status }) => survey_status === 'IM Complete')
    .map(({ name, implementation_manager }) =>
      `You have a new internal handoff for ${text(name)} - New Shop Onboarding closed by ${text(implementation_manager)}. Please complete the internal feedback survey using the CSM Assistant.`,
    );
}

export function startWorld(today = data.today): World {
  const [handoff] = data.handoffs_waiting;
  const groups: [string, Values][] = [
    ...data.accounts.map(({ stores: _, ...row }): [string, Values] => [
      row.id,
      { ...row, kind: 'account', survey_status: row.id === handoff!.account ? handoff!.survey_status : null },
    ]),
    ...data.accounts.flatMap(({ id, stores }) =>
      stores.map((store): [string, Values] => [store.id, { ...store, kind: 'store', account: id, created: '2030-04-01' }]),
    ),
    ...data.contacts.map((row): [string, Values] => [row.id, { ...row, kind: 'contact', name: `${row.first_name} ${row.last_name}` }]),
    ...data.leads.map((row): [string, Values] => [row.id, { ...row, kind: 'lead' }]),
    ...data.calls.map((row): [string, Values] => [row.id, { ...row, kind: 'call', name: row.title }]),
    ...data.handoffs_waiting.map((row): [string, Values] => [row.id, { ...row, kind: 'handoff', name: row.shows }]),
    [DEMO, { menu: 'january_2024' }],
  ];
  const activity = data.accounts.flatMap(({ id, last_check_in: date }): [string, Entry[]][] =>
    date ? [[id, [{ type: 'Call', subtype: LAST_CALL, title: `Log Activity - ${LAST_CALL}`, note: CHECK_INS[id], date, by: USER }]]] : [],
  );
  return { today, user: USER, records: Object.fromEntries(groups), activity: Object.fromEntries(activity), messages: [] };
}
