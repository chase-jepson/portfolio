import { addDays, daysAgo, isIsoDate } from '../../salesforce/dates';
import type { Check, Condition, Value } from './types';

export type Lookup = (name: string) => Value | undefined;

export const isEmpty = (value: Value | undefined): boolean =>
  value === undefined || value === null || (typeof value === 'string' && value.trim() === '') || (Array.isArray(value) && value.length === 0);

const REFERENCE = /^[a-z_]+\.[a-z_0-9]+$/;

function isEqual(value: Value | undefined, wanted: Value, lookup: Lookup): boolean | null {
  if (typeof wanted === 'string' && REFERENCE.test(wanted)) {
    const other = lookup(wanted);
    if (isEmpty(value) || isEmpty(other)) return null;
    return value === other;
  }
  if (wanted === false) return value === false || isEmpty(value);
  return value === wanted;
}

export function holds(condition: Condition | undefined, lookup: Lookup): boolean {
  if (!condition) return true;
  if ('all' in condition) return condition.all.every((part) => holds(part, lookup));
  if ('any' in condition) return condition.any.some((part) => holds(part, lookup));
  const value = lookup(condition.field);
  if (condition.is !== undefined) return isEqual(value, condition.is, lookup) === true;
  if (condition.is_not !== undefined) return isEqual(value, condition.is_not, lookup) === false;
  if (condition.in) return condition.in.map(String).includes(String(value));
  if (condition.filled !== undefined) return condition.filled !== isEmpty(value);
  if (condition.more_than !== undefined) return Number(value) > condition.more_than;
  if (condition.after) {
    const other = lookup(condition.after);
    return isIsoDate(value) && isIsoDate(other) && value > other;
  }
  throw new Error(`unknown condition: ${JSON.stringify(condition)}`);
}

export function breaks(check: Check, value: Value, today: string): boolean {
  if (check.rule === 'min_length') return String(value).trim().length < (check.min ?? 0);
  if (!isIsoDate(value)) return true;
  if (check.rule === 'after_today') return value <= today;
  if (check.rule === 'today_or_later') return value < today;
  if (check.rule === 'days_ago') {
    const age = daysAgo(value, today);
    return age < (check.min ?? 0) || age > (check.max ?? Infinity);
  }
  throw new Error(`unknown rule: ${check.rule}`);
}

export function readToday(name: string, today: string): string | null {
  const match = /^today(?:\+(\d+))?$/.exec(name);
  return match ? addDays(today, Number(match[1] ?? 0)) : null;
}
