import { isIsoDate } from '../../salesforce/dates';
import { breaks, holds, isEmpty, readToday, type Lookup } from './conditions';
import type { Field, Option, Route, Screen, Tool, Value, Values } from './types';
import { applyEffect, type Effect, type World } from './world';

export const MISSING = 'Complete this field.';
export const NOT_A_DATE = 'Your entry does not match the allowed format Dec 31, 2030.';

export interface Logic {
  tool: Tool;
  requiredMessages?: Readonly<Record<string, string>>;
  record(flow: Flow, name: string): Values | undefined;
  effects: Readonly<Record<string, (flow: Flow, logic: Logic) => readonly Effect[]>>;
}

type Visit = Pick<Flow, 'screen' | 'answers' | 'loop' | 'returnTo'>;

export interface Flow {
  screen: string;
  answers: Readonly<Record<string, Values>>;
  history: readonly Visit[];
  errors: Readonly<Record<string, string>>;
  loop: { items: readonly string[]; index: number } | null;
  returnTo: string | null;
  world: World;
}

export interface Submitted {
  flow: Flow;
  isAccepted: boolean;
  isRestart: boolean;
  steps: readonly string[];
}

const HOME = 'home';

export const screenOf = (flow: Flow, logic: Logic): Screen => logic.tool.screens[flow.screen]!;

export function lookupIn(flow: Flow, logic: Logic): Lookup {
  return (name) => {
    const [head, field] = name.split('.') as [string, string];
    const answers = flow.answers[head];
    if (answers) return isVisible(flow, logic, head, field) ? answers[field] : null;
    return logic.record(flow, head)?.[field];
  };
}

export function isVisible(flow: Flow, logic: Logic, screen: string, field: string): boolean {
  const rule = logic.tool.screens[screen]?.fields[field]?.show_when;
  return !rule || holds(rule, lookupIn(flow, logic));
}

export function answersOf(flow: Flow, logic: Logic, screen: string): Values {
  const answers = flow.answers[screen] ?? {};
  return Object.fromEntries(
    Object.entries(answers).map(([field, value]) => [field, isVisible(flow, logic, screen, field) ? value : null]),
  );
}

export function optionsOf(field: Field, flow: Flow, logic: Logic): Option[] {
  const list = typeof field.options === 'string' ? logic.tool.options[field.options]! : (field.options ?? []);
  return list
    .map((option) => (typeof option === 'string' ? { id: option, label: option } : option))
    .filter((option) => holds(option.show_when, lookupIn(flow, logic)));
}

const REFERENCE = /^[a-z_]+\.[a-z_0-9]+$/;

function startValue(field: Field, flow: Flow, logic: Logic): Value {
  const { default: start } = field;
  if (typeof start !== 'string') return start ?? (field.type === 'checkbox' ? false : null);
  const date = readToday(start, flow.world.today);
  if (date) return date;
  return REFERENCE.test(start) ? (lookupIn(flow, logic)(start) ?? null) : start;
}

function enter(flow: Flow, logic: Logic, screen: string): Flow {
  const fields = Object.entries(logic.tool.screens[screen]!.fields);
  const start = Object.fromEntries(fields.map(([name, field]) => [name, startValue(field, flow, logic)]));
  return { ...flow, screen, errors: {}, answers: { ...flow.answers, [screen]: start } };
}

export function startFlow(world: World, logic: Logic): Flow {
  const blank: Flow = { screen: HOME, answers: {}, history: [], errors: {}, loop: null, returnTo: null, world };
  return enter(blank, logic, HOME);
}

export function answer(flow: Flow, field: string, value: Value): Flow {
  const { [field]: _, ...errors } = flow.errors;
  const answers = { ...flow.answers, [flow.screen]: { ...flow.answers[flow.screen], [field]: value } };
  return { ...flow, answers, errors };
}

export function findErrors(flow: Flow, logic: Logic): Record<string, string> {
  const fields = Object.entries(screenOf(flow, logic).fields);
  return Object.fromEntries(
    fields.flatMap(([name, field]) => {
      if (!isVisible(flow, logic, flow.screen, name) || field.type === 'email_composer') return [];
      const value = flow.answers[flow.screen]?.[name];
      if (isEmpty(value)) return field.required ? [[name, logic.requiredMessages?.[`${flow.screen}.${name}`] ?? MISSING]] : [];
      if (field.type === 'date' && !isIsoDate(value)) return [[name, NOT_A_DATE]];
      return field.check && breaks(field.check, value!, flow.world.today) ? [[name, field.check.error]] : [];
    }),
  );
}

const pick = (routes: readonly Route[], lookup: Lookup): string => {
  const route = routes.find(({ when }) => holds(when, lookup));
  if (!route) throw new Error('no route fits');
  return route.to;
};

function run(from: Flow, logic: Logic, target: string): Submitted {
  let flow = from;
  let to = target;
  const steps: string[] = [];
  while (true) {
    if (to === 'end') return { flow: startFlow(flow.world, logic), isAccepted: true, isRestart: true, steps };
    if (to === HOME) return { flow: startFlow(flow.world, logic), isAccepted: true, isRestart: false, steps };
    if (to === 'return') {
      to = flow.returnTo ?? 'end';
      flow = { ...flow, returnTo: null };
      continue;
    }
    if (logic.tool.screens[to]) return { flow: enter(flow, logic, to), isAccepted: true, isRestart: false, steps };

    const step = logic.tool.steps[to];
    if (!step) throw new Error(`nothing is called ${to}`);
    steps.push(to);
    const effects = logic.effects[to]?.(flow, logic) ?? [];
    const lookup = lookupIn(flow, logic);
    const world = effects.reduce(applyEffect, flow.world);
    if (step.type === 'loop') {
      const items = flow.loop?.items ?? ((lookup(step.each!) as readonly string[] | null) ?? []);
      const index = flow.loop ? flow.loop.index + 1 : 0;
      const isOver = index >= items.length;
      flow = { ...flow, world, loop: { items, index: isOver ? index - 1 : index } };
      to = pick(isOver ? step.after! : step.next, lookup);
      continue;
    }
    flow = { ...flow, world, returnTo: step.type === 'helper' ? (step.then ?? null) : flow.returnTo };
    to = pick(step.next, lookup);
  }
}

export function submit(flow: Flow, logic: Logic): Submitted {
  const errors = findErrors(flow, logic);
  if (Object.keys(errors).length > 0) {
    return { flow: { ...flow, errors }, isAccepted: false, isRestart: false, steps: [] };
  }
  const { next } = screenOf(flow, logic);
  if (!next?.length) return { flow, isAccepted: false, isRestart: false, steps: [] };
  const target = pick(next, lookupIn(flow, logic));
  const { screen, answers, loop, returnTo } = flow;
  const history = [...flow.history, { screen, answers, loop, returnTo }];
  return run({ ...flow, errors: {}, history }, logic, target);
}

export function back(flow: Flow): Flow {
  const previous = flow.history.at(-1);
  return previous ? { ...flow, ...previous, errors: {}, history: flow.history.slice(0, -1) } : flow;
}
