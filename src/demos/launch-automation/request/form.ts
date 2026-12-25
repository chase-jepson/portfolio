import { isIsoDate } from '../../salesforce/dates';
import type { RequestType } from '../data/requests';
import { DATES, PEOPLE, STORE } from '../data/story';
import type { Request } from '../model/desk';
import { isEmpty } from '../../weedy/engine/conditions';
import { answer, answersOf, optionsOf, startFlow, submit, type Flow, type Logic } from '../../weedy/engine/flow';
import type { Lists } from '../../weedy/engine/lists';
import type { Tool, Value, Values } from '../../weedy/engine/types';

const SCREEN = 'store_request';

export const CASE: Values = {
  id: STORE.caseId,
  number: STORE.caseNumber,
  case_name: `${STORE.name} - ${STORE.type}`,
  store: STORE.name,
  store_address: STORE.address,
  city: STORE.city,
  state: STORE.state,
};

export const LISTS: Lists = {
  cases: [{ id: STORE.caseId, name: String(CASE.case_name), number: STORE.caseNumber, icon: 'case' }],
  old_addresses: [{ id: STORE.address, name: STORE.address, icon: 'product' }],
};

export const logicOf = (tool: Tool): Logic => ({
  tool,
  effects: {},
  record: (flow, name) => (name === 'case' ? flow.world.records[String(flow.answers.home?.case ?? '')] : undefined),
});

export function openForm(logic: Logic): Flow {
  const world = { today: DATES.request, user: PEOPLE.manager, records: { [STORE.caseId]: CASE }, activity: {}, messages: [] };
  const home = answer(answer(startFlow(world, logic), 'option', SCREEN), 'case', STORE.caseId);
  return submit(home, logic).flow;
}

const SAMPLE: Values = {
  request: 'new',
  due_date: DATES.delivery,
  timezone: STORE.timezone,
  shared_catalog: true,
  shared_discounts: true,
  notes: STORE.notes,
};

const HOME_SAMPLE: Values = { option: SCREEN, case: STORE.caseId };

const EXISTING: Values = { due_date: DATES.delivery, store_name: STORE.name, store_address: STORE.address };

function sampleFor(flow: Flow): Values {
  if (flow.screen === 'home') return HOME_SAMPLE;
  const request = flow.answers[SCREEN]?.request;
  if (!request || request === 'new') return { ...SAMPLE, store_name: STORE.name, store_address: STORE.address, city: STORE.city, state: STORE.state };
  if (request === 'reactivate') return { reactivate_due_date: DATES.delivery, old_address: STORE.address };
  return EXISTING;
}

function isOwn(field: string, value: Value | undefined): boolean {
  if (isEmpty(value) || value === false || String(value).trim() === '') return false;
  return !field.endsWith('due_date') || (isIsoDate(value) && value !== DATES.request);
}

export function fillForm(flow: Flow): Flow {
  const answers = flow.answers[flow.screen] ?? {};
  const wanted = Object.entries(sampleFor(flow)).filter(([field]) => flow.screen === 'home' || !isOwn(field, answers[field]));
  return wanted.reduce((now, [field, value]) => answer(now, field, value), flow);
}

export const canSend = (flow: Flow, logic: Logic): boolean => sendForm(flow, logic).request !== null;

const words = (value: Value | undefined): string => {
  if (value === true) return 'Yes';
  return value === false || value === null || value === undefined ? '' : String(value);
};

const NOT_ON_TICKET = ['request', 'due_date', 'reactivate_due_date'];

export function readRequest(flow: Flow, logic: Logic): Request {
  const values = answersOf(flow, logic, SCREEN);
  const { fields, layout } = logic.tool.screens[SCREEN]!;
  const type = String(values.request) as RequestType;
  const shown = layout.flatMap(({ field }) => (field && !NOT_ON_TICKET.includes(field) ? [field] : []));
  const labelOf = (field: string, value: Value | undefined) =>
    (fields[field]!.options && optionsOf(fields[field]!, flow, logic).find(({ id }) => id === value)?.label) || words(value);
  const store = words(values.store_name) || STORE.name;
  const answers = shown
    .map((field): [string, string] => [fields[field]!.label, labelOf(field, values[field])])
    .filter(([, value]) => value !== '');
  return {
    type,
    dueDate: String(values.due_date ?? values.reactivate_due_date),
    store,
    address: words(values.store_address ?? values.old_address),
    answers: values.store_name ? answers : [['Account Name', store], ...answers],
  };
}

export function sendForm(flow: Flow, logic: Logic): { flow: Flow; request: Request | null; isElsewhere: boolean } {
  const { screen } = flow;
  const result = submit(flow, logic);
  if (!result.isAccepted) return { flow: result.flow, request: null, isElsewhere: false };
  if (screen === SCREEN) return { flow, request: readRequest(flow, logic), isElsewhere: false };
  return { flow: result.flow, request: null, isElsewhere: result.isRestart };
}
