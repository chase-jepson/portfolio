import type { Value, Values } from './types';

export interface Entry {
  type: 'Note' | 'Call' | 'Meeting' | 'Email' | 'Task';
  title: string;
  date: string;
  by?: string;
  note?: string;
  subtype?: string;
  email?: { to: string; cc: readonly string[]; subject: string; body: string };
  files?: readonly string[];
}

export interface Message {
  via: string;
  to: string;
  text: string;
}

export interface World {
  today: string;
  user: string;
  records: Readonly<Record<string, Values>>;
  activity: Readonly<Record<string, readonly Entry[]>>;
  messages: readonly Message[];
}

export type Effect =
  | { kind: 'set'; record: string; values: Values }
  | { kind: 'log'; record: string; entry: Entry }
  | { kind: 'message'; message: Message };

export interface Change {
  record: string;
  field: string;
  before: Value;
  after: Value;
}

export function applyEffect(world: World, effect: Effect): World {
  if (effect.kind === 'message') return { ...world, messages: [...world.messages, effect.message] };
  if (effect.kind === 'log') {
    const entries = world.activity[effect.record] ?? [];
    return { ...world, activity: { ...world.activity, [effect.record]: [effect.entry, ...entries] } };
  }
  const saved = world.records[effect.record] ?? {};
  return { ...world, records: { ...world.records, [effect.record]: { ...saved, ...effect.values } } };
}

const isSame = (a: Value | undefined, b: Value | undefined) =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export function changesBetween(before: World, after: World): Change[] {
  return Object.entries(after.records).flatMap(([record, values]) => {
    const old = before.records[record] ?? {};
    if (old === values) return [];
    return Object.keys(values)
      .filter((field) => !isSame(old[field], values[field]))
      .map((field) => ({ record, field, before: old[field] ?? null, after: values[field] ?? null }));
  });
}

export function newEntries(before: World, after: World, record: string): readonly Entry[] {
  const now = after.activity[record] ?? [];
  return now.slice(0, now.length - (before.activity[record] ?? []).length);
}
