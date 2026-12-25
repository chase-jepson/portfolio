import { shortDate } from '../../salesforce/dates';
import { answersOf, type Flow, type Logic } from '../engine/flow';
import { isEmpty } from '../engine/conditions';
import type { Value } from '../engine/types';
import { changesBetween, type World } from '../engine/world';

export interface Done {
  record?: string;
  field?: string;
  label: string;
  value: string;
  kind: 'field' | 'entry' | 'email' | 'message';
}

const MAX_WORDS = 42;
const short = (text: string) => (text.length > MAX_WORDS ? `${text.slice(0, MAX_WORDS - 1).trimEnd()}…` : text);

function show(value: Value): string {
  if (value === true) return 'Yes';
  if (value === false) return 'No';
  if (Array.isArray(value)) return value.length > 0 ? value.join(', ') : 'None';
  if (typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value)) return shortDate(value);
  return value === null ? 'Empty' : short(String(value));
}

const OTHER_RECORDS: Readonly<Record<string, string>> = { contact: 'Contact', handoff: 'Survey answers' };

export interface Summary {
  items: readonly Done[];
  all: readonly Done[];
  changes: number;
  emails: number;
}

export function summarize(before: World, after: World, labelFor: (field: string) => string): Summary {
  const changes = changesBetween(before, after);
  const isOther = (record: string) => String(after.records[record]?.kind ?? '') in OTHER_RECORDS;
  const others = [...new Set(changes.map(({ record }) => record).filter(isOther))].map((record): Done => {
    const { kind, name } = after.records[record]!;
    const isNew = !before.records[record];
    return { label: `${isNew ? 'New contact' : OTHER_RECORDS[String(kind)]}`, value: isNew || kind === 'contact' ? String(name) : 'Saved', kind: 'field' };
  });
  const records = new Set(changes.filter(({ record }) => !isOther(record)).map(({ record }) => record));
  const fields = changes
    .filter(({ record }) => !isOther(record))
    .map(({ record, field, before: old, after: now }): Done => ({
      record,
      field,
      label: labelFor(field),
      value: field === 'status' ? `${show(old)} → ${show(now)}` : show(now),
      kind: 'field',
    }));
  const entries = Object.entries(after.activity).flatMap(([record, list]) => {
    const fresh = list.slice(0, list.length - (before.activity[record] ?? []).length);
    if (fresh.length > 0) records.add(record);
    return fresh.map((entry): Done => ({
      record,
      field: `entry-${record}-${list.length - 1 - list.indexOf(entry)}`,
      label: entry.type === 'Email' && entry.email ? 'Email sent' : entry.type === 'Task' ? 'Reminder' : 'New activity',
      value: entry.type === 'Task' ? `${shortDate(entry.date)}: ${short(entry.title)}` : short(entry.title),
      kind: entry.email ? 'email' : 'entry',
    }));
  });
  const messages = after.messages.slice(before.messages.length).map(({ via, to, text }): Done => ({
    label: to ? `${via}, to ${to}` : via,
    value: text,
    kind: 'message',
  }));
  const all = [...fields.toSorted((a, b) => Number(b.field === 'status') - Number(a.field === 'status')), ...others, ...entries, ...messages];
  return {
    items: records.size > 1 ? byRecord(all, after) : all,
    all,
    changes: all.filter(({ kind }) => kind === 'field' || kind === 'entry').length,
    emails: all.filter(({ kind }) => kind === 'email').length,
  };
}

function byRecord(all: readonly Done[], world: World): Done[] {
  const ids = [...new Set(all.flatMap(({ record }) => (record ? [record] : [])))];
  const isRow = (id: string) => Boolean(world.records[id]);
  return [
    ...ids.filter(isRow).map((id): Done => {
      const count = all.filter(({ record, kind }) => record === id && kind !== 'email').length;
      const record = world.records[id]!;
      return { record: id, field: 'row', label: String(record.store ?? record.name), value: `${count} changes`, kind: 'field' };
    }),
    ...all.filter(({ kind }) => kind === 'email' || kind === 'message'),
  ];
}

const NOT_COUNTED = ['new_status', 'message'];

const shortName = (name: string) => (name.startsWith('Update') ? name : name.replace(/ Status$/, ''));

export function countAnswers(flow: Flow, logic: Logic): { count: number; screens: string[] } {
  const perScreen = flow.history.flatMap(({ screen, answers }) => {
    if (screen === 'home') return [];
    const given = answersOf({ ...flow, answers }, logic, screen);
    const { fields, name } = logic.tool.screens[screen]!;
    const isCounted = (field: string) => !NOT_COUNTED.includes(field) && fields[field]?.type !== 'table_read_only';
    const count = Object.entries(given).filter(([field, value]) => isCounted(field) && value !== false && !isEmpty(value)).length;
    return count > 0 ? [{ count, name: shortName(name) }] : [];
  });
  return {
    count: perScreen.reduce((sum, { count }) => sum + count, 0),
    screens: [...new Set(perScreen.map(({ name }) => name))],
  };
}
