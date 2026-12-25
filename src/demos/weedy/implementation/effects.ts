import { shortDate } from '../../salesforce/dates';
import { answersOf, lookupIn, optionsOf, type Flow, type Logic } from '../engine/flow';
import type { Value, Values } from '../engine/types';
import type { Effect, Entry } from '../engine/world';
import { writeEmail, type Email, type EmailKind } from './emails';

type Save = (flow: Flow, logic: Logic) => readonly Effect[];

const text = (value: Value | undefined) => (value === null || value === undefined ? '' : String(value));

const caseId = (flow: Flow, logic: Logic) => text(lookupIn(flow, logic)('home.case'));
const savedCase = (flow: Flow, logic: Logic): Values => flow.world.records[caseId(flow, logic)]!;
const answers = answersOf;

const set = (record: string, values: Values): Effect => ({ kind: 'set', record, values });
const message = (via: string, to: Value | undefined, words: string): Effect => ({
  kind: 'message',
  message: { via, to: text(to), text: words },
});

function log(flow: Flow, record: string, type: Entry['type'], title: string, extra: Partial<Entry> = {}): Effect[] {
  const entry: Entry = { type, title, date: flow.world.today, by: flow.world.user, ...extra };
  return [
    { kind: 'log', record, entry },
    set(record, { last_activity: entry.date, last_activity_note: entry.note ?? title }),
  ];
}

const task = (record: string, title: string, date: Value | undefined): Effect => ({
  kind: 'log',
  record,
  entry: { type: 'Task', title, date: text(date) },
});

const dateText = (value: Value | undefined) => (typeof value === 'string' ? shortDate(value) : 'the date we agreed on');

function sent(flow: Flow, record: string, email: Email): Effect {
  const { to, cc, subject, body } = email;
  const entry: Entry = { type: 'Email', title: subject, date: flow.world.today, by: flow.world.user, email: { to, cc, subject, body } };
  return { kind: 'log', record, entry };
}

const send =
  (kind: EmailKind, screen?: string): Save =>
  (flow, logic) => {
    const record = { ...savedCase(flow, logic), ...(screen ? answers(flow, logic, screen) : {}) };
    return [sent(flow, caseId(flow, logic), writeEmail({ kind, record, signer: flow.world.user, date: dateText(record.projected_go_live) }))];
  };

const mark =
  (field: string): Save =>
  (flow, logic) => [set(caseId(flow, logic), { [field]: true })];

const holdValues = (values: Values): Values => ({
  status: 'On Hold',
  on_hold_reason: values.reason ?? null,
  on_hold_notes: values.notes ?? null,
});

const holdReminder = (record: string, name: Value | undefined, date: Value | undefined) =>
  task(record, `${text(name)} On-Hold Reminder`, date);

const askSales = (record: Values, reason: Value | undefined): Effect[] =>
  reason === 'MIA - Need AE'
    ? [message('Slack', record.salesperson, `Can you help us reach ${text(record.store)}?`)]
    : [];

const saveHold =
  (screen: string): Save =>
  (flow, logic) => {
    const id = caseId(flow, logic);
    const record = savedCase(flow, logic);
    const values = answers(flow, logic, screen);
    return [
      ...log(flow, id, 'Note', text(values.activity_note)),
      set(id, { ...holdValues(values), prior_status: record.status ?? null, projected_go_live: values.projected_go_live ?? null }),
      holdReminder(id, record.store, values.reminder_date),
      ...askSales(record, values.reason),
    ];
  };

const labelOf = (flow: Flow, logic: Logic, screen: string, field: string): string => {
  const value = flow.answers[screen]?.[field];
  const options = optionsOf(logic.tool.screens[screen]!.fields[field]!, flow, logic);
  return options.find(({ id }) => id === value)?.label ?? '';
};

const REQUEST_STATUS: Record<string, string> = {
  new: 'Requested',
  pause: 'Pause Requested',
  unpause: 'Unpause Requested',
  deactivate: 'Deactivation Requested',
  reactivate: 'Reactivation Requested',
};

function closeCase(flow: Flow, logic: Logic, extra: Values = {}): Effect[] {
  const id = caseId(flow, logic);
  return [...log(flow, id, 'Note', 'Case closed'), set(id, { status: 'Closed', ...extra })];
}

function assign(flow: Flow, screen: string, field: string, logic: Logic): Effect[] {
  const { manager } = answers(flow, logic, screen);
  const picked = (answers(flow, logic, 'home')[field] ?? []) as readonly string[];
  return picked.flatMap((id) => [
    ...log(flow, id, 'Note', `${text(flow.world.records[id]?.case_name)} Assigned`),
    set(id, { owner: manager ?? null, status: 'Assigned', case_assigned: true }),
  ]);
}

const joinNotes = (values: Values) => [values.brief, values.highlights].map(text).filter(Boolean).join('\n');

export const effects: Readonly<Record<string, Save>> = {
  save_store_assignment: (flow, logic) => {
    const { manager, first_case: first } = answers(flow, logic, 'assign_store_cases');
    const record = { ...flow.world.records[text(first)], owner: manager ?? null };
    const welcome = writeEmail({ kind: 'intro', record, signer: text(manager) });
    return [
      ...assign(flow, 'assign_store_cases', 'store_cases', logic),
      sent(flow, text(first), welcome),
      set(text(first), { welcome_email_sent: true }),
    ];
  },
  save_payment_assignment: (flow, logic) => assign(flow, 'assign_payment_cases', 'payment_cases', logic),
  save_reassign: (flow, logic) => {
    const id = caseId(flow, logic);
    return [...log(flow, id, 'Note', 'Case Reassigned'), set(id, { owner: answers(flow, logic, 'reassign').manager ?? null })];
  },
  save_email: (flow, logic) =>
    log(flow, caseId(flow, logic), 'Email', `${text(savedCase(flow, logic).store)} - Weedy Custom Email`),

  save_hold: saveHold('update_status'),
  save_payments_hold: saveHold('update_status_payments'),
  save_on_hold_with_reminder: (flow, logic) => [
    holdReminder(caseId(flow, logic), savedCase(flow, logic).store, answers(flow, logic, 'on_hold').reminder_date),
  ],
  save_on_hold: (flow, logic) => {
    const id = caseId(flow, logic);
    const record = savedCase(flow, logic);
    const values = answers(flow, logic, 'on_hold');
    const isStaying = values.status === 'on_hold';
    return [
      ...log(flow, id, 'Note', text(values.activity_note)),
      set(id, {
        ...(isStaying ? holdValues(values) : { status: record.prior_status ?? null }),
        projected_go_live: values.projected_go_live ?? record.projected_go_live ?? null,
        delay_reason: values.delay_reason ?? null,
        contact_status: values.contact_status ?? null,
      }),
      ...(isStaying ? askSales(record, values.reason) : []),
    ];
  },
  log_related: (flow, logic) => {
    const id = flow.loop!.items[flow.loop!.index]!;
    const values = answers(flow, logic, 'on_hold_related');
    return [
      ...log(flow, id, 'Note', text(values.activity_note)),
      set(id, {
        ...holdValues(values),
        projected_go_live: values.projected_go_live ?? null,
        delay_reason: values.delay_reason ?? null,
        contact_status: values.contact_status ?? null,
      }),
      holdReminder(id, flow.world.records[id]?.case_name, values.reminder_date),
    ];
  },
  send_intro_email: send('intro'),
  mark_intro_email: mark('welcome_email_sent'),
  save_back_to_assigned: (flow, logic) => {
    const id = caseId(flow, logic);
    const values = answers(flow, logic, 'on_hold');
    return [
      ...log(flow, id, 'Note', text(values.activity_note)),
      set(id, { status: 'Assigned', contact_status: values.contact_status ?? null }),
    ];
  },

  send_kickoff_email: send('kickoff', 'kickoff'),
  mark_kickoff_email: mark('kickoff_email_sent'),
  save_kickoff: (flow, logic) => {
    const id = caseId(flow, logic);
    const { kickoff_date, projected_go_live, description, activity_note } = answers(flow, logic, 'kickoff');
    return [
      ...log(flow, id, 'Note', text(activity_note)),
      set(id, { status: 'Kickoff', kickoff_date: kickoff_date!, projected_go_live: projected_go_live!, probability: '30%', description: description! }),
    ];
  },
  send_implementation_email: send('implementation', 'implementation'),
  mark_implementation_email: mark('implementation_email_sent'),
  save_implementation: (flow, logic) => {
    const id = caseId(flow, logic);
    const { activity_note, created_email: _, delay_reason, ...values } = answers(flow, logic, 'implementation');
    return [
      ...log(flow, id, 'Note', text(activity_note)),
      set(id, { ...values, delay_reason: delay_reason ?? null, status: 'Implementation', probability: '60%' }),
    ];
  },
  send_live_email: send('live'),
  mark_live_email: mark('live_email_sent'),
  save_certified_contact: (flow, logic) => {
    const { certified_contact: contact } = answers(flow, logic, 'live');
    return contact ? [set(caseId(flow, logic), { certified_contact: contact })] : [];
  },
  save_address: (flow, logic) => [set(caseId(flow, logic), { ...answers(flow, logic, 'shipping_address'), address_confirmed: true })],
  save_license: (flow, logic) => [set(caseId(flow, logic), { license_confirmed: true })],
  license_search: (flow, logic) => [set(caseId(flow, logic), { license_confirmed: true })],
  save_integrations: (flow, logic) => {
    const id = caseId(flow, logic);
    const saved = (savedCase(flow, logic).integrations ?? []) as readonly string[];
    const isAdding = answers(flow, logic, 'integrations').action === 'add';
    const lastOther = flow.history.findLastIndex(({ screen }) => screen !== 'integrations_add');
    const added = flow.history.slice(lastOther + 1).map((visit) => visit.answers.integrations_add?.integration);
    const gone = (flow.answers.integrations_remove?.integrations ?? []) as readonly string[];
    const integrations = isAdding
      ? [...new Set([...saved, ...added.map(text).filter(Boolean)])]
      : saved.filter((name) => !gone.includes(name));
    return [set(id, { integrations })];
  },
  save_live: (flow, logic) => {
    const id = caseId(flow, logic);
    const record = savedCase(flow, logic);
    const values = answers(flow, logic, 'live');
    const support = writeEmail({ kind: 'support', record, signer: flow.world.user });
    return [
      ...log(flow, id, 'Note', text(values.activity_note)),
      set(id, {
        status: 'Live',
        actual_go_live: values.actual_date ?? null,
        projected_go_live: values.actual_date ?? null,
        probability: '100%',
        late_reason: values.late_reason ?? null,
        deployment_type: values.deployment_type ?? null,
        business_type: values.business_type ?? null,
        win_story: values.win_story ?? null,
        description: values.description ?? null,
      }),
      sent(flow, id, support),
    ];
  },

  save_risk: (flow, logic) => {
    const record = savedCase(flow, logic);
    const { risk, risk_notes } = answers(flow, logic, 'churn_risk');
    const words = `${text(record.owner)} has updated the churn risk on ${text(record.store)}. Churn Risk Notes: ${text(risk_notes)}`;
    return [
      set(caseId(flow, logic), { churn_risk: risk!, prior_churn_risk: record.churn_risk ?? null, churn_risk_notes: risk_notes ?? null }),
      message('Slack', record.customer_success_manager, words),
    ];
  },
  save_handoff: (flow, logic) => {
    const id = caseId(flow, logic);
    const record = savedCase(flow, logic);
    const { rating, did_well, could_improve } = answers(flow, logic, 'handoff_survey');
    const words = `You have a new internal handoff for ${text(record.case_name)} closed by ${text(record.owner)}. Please complete the internal feedback survey using the CSM Assistant.`;
    return [
      set(id, { survey_status: 'IM Complete', handoff_rating: rating!, handoff_did_well: did_well!, handoff_could_improve: could_improve! }),
      message('Salesforce and Slack', record.customer_success_manager, words),
    ];
  },
  save_closed: (flow, logic) => closeCase(flow, logic, { survey_complete: true, probability: '100%' }),

  save_payments_implementation: (flow, logic) => {
    const { pay_product, description, activity_note } = answers(flow, logic, 'payments_implementation');
    const id = caseId(flow, logic);
    return [
      ...log(flow, id, 'Note', text(activity_note)),
      set(id, { status: 'Implementation', pay_product: pay_product ?? null, description: description ?? null }),
    ];
  },
  save_payments_live: (flow, logic) => {
    const { actual_date, description, activity_note } = answers(flow, logic, 'payments_live');
    const id = caseId(flow, logic);
    return [
      ...log(flow, id, 'Note', text(activity_note)),
      set(id, { status: 'Live', actual_go_live: actual_date!, description: description ?? null }),
    ];
  },
  save_payments_closed: (flow, logic) => closeCase(flow, logic),

  save_projected_date: (flow, logic) => {
    const id = caseId(flow, logic);
    const record = savedCase(flow, logic);
    const { date, delay_reason, probability, activity_note, description } = answers(flow, logic, 'projected_date');
    const hasMoved = date !== record.projected_go_live;
    return [
      ...log(flow, id, 'Note', 'Updated projected go live details', { note: text(activity_note) }),
      set(id, { projected_go_live: date ?? null, delay_reason: delay_reason ?? null, probability: probability!, description: description! }),
      ...(hasMoved && date ? [message('Launch calendar', '', `${text(record.store)} moves to ${dateText(date)}`)] : []),
    ];
  },
  save_failed: (flow, logic) => {
    const { date, reason, notes } = answers(flow, logic, 'churn_case');
    return [set(caseId(flow, logic), { status: 'Failed to Deploy', churn_date: date!, churn_reason: reason!, churn_notes: notes! })];
  },
  save_subscription: (flow, logic) => {
    const { subscription } = answers(flow, logic, 'pick_subscription');
    return subscription ? [set(caseId(flow, logic), { has_subscription: true })] : [];
  },
  save_store_request: (flow, logic) => {
    const id = caseId(flow, logic);
    const values = answers(flow, logic, 'store_request');
    const request = text(values.request);
    const address = text(values.store_address ?? values.old_address);
    const label = request === 'new' ? 'New Instance Request' : labelOf(flow, logic, 'store_request', 'request');
    return [
      ...log(flow, id, 'Note', `${label} - ${address}`),
      set(id, { request_status: REQUEST_STATUS[request]!, request_due: values.due_date ?? values.reactivate_due_date ?? null, store_address: address }),
      message('Jira and Slack', 'DevOps', `${label} - ${address}`),
    ];
  },
  save_activity: (flow, logic) => {
    const { date, type, note, description, link_call } = answers(flow, logic, 'log_activity');
    const words = link_call === 'yes' ? joinNotes(answers(flow, logic, 'recorded_call')) : text(note);
    const id = caseId(flow, logic);
    return [
      ...log(flow, id, type as Entry['type'], words || text(type), { date: text(date) }),
      set(id, { description: description!, last_activity_note: words }),
    ];
  },
  save_reminder: (flow, logic) => {
    const { date, note } = answers(flow, logic, 'reminder');
    return [task(caseId(flow, logic), text(note), date)];
  },
  save_project: (flow, logic) => {
    const { store } = savedCase(flow, logic);
    return [
      set(caseId(flow, logic), { project_start: answers(flow, logic, 'home').project_start ?? null, sent_to_project_tool: true }),
      message('Rocketlane', '', `New project: ${text(store)}`),
    ];
  },
};
