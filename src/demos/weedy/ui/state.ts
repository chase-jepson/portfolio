import { addDays } from '../../salesforce/dates';
import { isEmpty } from '../engine/conditions';
import { isVisible, optionsOf, screenOf, startFlow, type Flow } from '../engine/flow';
import { worldBefore } from '../engine/replay';
import type { Field, Value, Values } from '../engine/types';
import type { World } from '../engine/world';
import type { RuleError } from './by-hand';
import type { Role } from './role';
import { PATHS, scenario, type Scenario } from './scenarios';

export interface State {
  role: Role;
  scenario: Scenario;
  flow: Flow;
  jobStart: World;
  pointer: number;
  page: string | null;
  picked: string | null;
  editing: { values: Values; error: RuleError | null } | null;
}

export function startScenario(role: Role, id: string): State {
  const chosen = scenario(id);
  const path = PATHS[chosen.path]!;
  const before = worldBefore(PATHS, chosen.path, role.startWorld(), role.logic);
  const world = path.demo ? { ...before, records: { ...before.records, demo: path.demo } } : before;
  return {
    role,
    scenario: chosen,
    flow: startFlow(world, role.logic),
    jobStart: world,
    pointer: chosen.from ?? 0,
    page: chosen.page,
    picked: null,
    editing: null,
  };
}

export function stepOf({ scenario: { path }, flow, pointer }: State): number {
  const { answers } = PATHS[path]!;
  const next = answers.findIndex(({ screen }, index) => index >= pointer && screen === flow.screen);
  return next >= 0 ? next : answers.findIndex(({ screen }) => screen === flow.screen);
}

function guess(state: State, field: Field): Value {
  const { flow, role } = state;
  const { today } = flow.world;
  if (field.type === 'date') return field.check?.rule === 'after_today' ? addDays(today, 30) : today;
  if (field.type === 'number') return '2';
  if (field.options) return optionsOf(field, flow, role.logic)[0]?.id ?? null;
  if (field.source) {
    const first = role.lists(flow)[field.source]?.[0]?.id ?? null;
    return field.type === 'table_pick_many' && first ? [first] : first;
  }
  return 'Talked to the owner. All good.';
}

export function answersFor(state: State): Values {
  const { flow, role, scenario: { path } } = state;
  const step = PATHS[path]!.answers[stepOf(state)];
  if (step && isOnPath(state)) return step.values;
  const fields = Object.entries(screenOf(flow, role.logic).fields);
  const isOpen = ([name, field]: [string, Field]) =>
    field.required && isVisible(flow, role.logic, flow.screen, name) && isEmpty(flow.answers[flow.screen]?.[name]);
  return Object.fromEntries(fields.filter(isOpen).map(([name, field]) => [name, guess(state, field)]));
}

export function isOnPath({ flow, scenario: { path, from = 0 } }: State): boolean {
  if (flow.screen === 'home') return true;
  const wanted = PATHS[path]!.answers[from]!.values;
  const given = flow.answers.home ?? {};
  return ['option', 'case', 'account'].every((name) => (wanted[name] ?? null) === (given[name] ?? null));
}
