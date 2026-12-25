import { EXAMPLE_NAME, COLUMNS, SLOTS, TEMPLATE_COLUMNS, columnOf, exampleRow } from './columns';
import { isIsoDate, readDate } from './dates';
import type { ColumnKey, Row, Values } from './types';

export interface CellError {
  readonly line: number;
  readonly key: ColumnKey;
  readonly value: string;
  readonly text: string;
  readonly example: string;
}

type Finding = readonly [key: ColumnKey, text: string, example?: string];

const MAX_TEXT = 255;
const MAX_PHONE = 45;
const MIN_PHONE_DIGITS = 7;
const MAX_EMAIL = 100;
const PHONE = /^\+?[\d\s().-]+$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LEAD_TIME = /^[1-9]\d*$/;
const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;
const DEMO_ID = /^[a-z]{2}-\d{3,}$/;

const LONG_TEXT: readonly ColumnKey[] = ['name', 'dba', 'address', 'term', 'number1', 'number2', 'number3'];
const CHOICES = COLUMNS.filter(({ kind, options }) => kind === 'choice' && options);

export const leadTimeOf = (lead: string) => (LEAD_TIME.test(lead) && Number.isSafeInteger(Number(lead)) ? Number(lead) : undefined);

export const nameKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase();
export const numberKey = (number: string) => number.trim().toLowerCase();

function choiceText(key: ColumnKey, options: readonly string[]): string {
  if (/^type\d$/.test(key)) return 'Use a supported license type or leave blank.';
  return `Use ${options.join(', ')}, or leave blank.`;
}

function dateText(value: string): string | undefined {
  if (isIsoDate(value)) return undefined;
  const result = readDate(value, true);
  if (!('problem' in result)) return undefined;
  if (result.problem === 'day-first') return `Day-first date "${value}" is not supported. Use YYYY-MM-DD.`;
  if (result.problem === 'ambiguous') return `Ambiguous date "${value}": the month-first and day-first readings differ. Use YYYY-MM-DD.`;
  return 'Use a real calendar date in YYYY-MM-DD format.';
}

function checkId({ id }: Values): Finding[] {
  return id && !UUID.test(id) && !DEMO_ID.test(id) ? [['id', 'Distributor ID must be a UUID.']] : [];
}

function checkName(values: Values): Finding[] {
  if (!values.name) return [['name', 'Distributor Name is required.']];
  if (values.name !== EXAMPLE_NAME) return [];
  return [['name', 'The reserved example name cannot be imported after the example row is modified.']];
}

function checkContact({ phone, email }: Values): Finding[] {
  const findings: Finding[] = [];
  if (phone.length > MAX_PHONE) findings.push(['phone', `Must be ${MAX_PHONE} characters or fewer.`]);
  else if (phone && (!PHONE.test(phone) || phone.replace(/\D/g, '').length < MIN_PHONE_DIGITS)) findings.push(['phone', 'Use a valid phone number or leave blank.']);
  if (email.length > MAX_EMAIL) findings.push(['email', `Must be ${MAX_EMAIL} characters or fewer.`]);
  else if (email && !EMAIL.test(email)) findings.push(['email', 'Use a valid email address or leave blank.']);
  return findings;
}

function checkTerms({ term, lead }: Values): Finding[] {
  const findings: Finding[] = [];
  if (!term) findings.push(['term', 'Use a nonblank store payment-term label of 255 characters or fewer.']);
  if (lead && !LEAD_TIME.test(lead)) findings.push(['lead', 'Use a whole number of at least 1 or leave blank.']);
  else if (lead && leadTimeOf(lead) === undefined) findings.push(['lead', 'Use a smaller whole number or leave blank.']);
  return findings;
}

function checkLicenses(values: Values): Finding[] {
  return SLOTS.flatMap((slot): Finding[] => {
    const [type, number, date] = [values[`type${slot}`], values[`number${slot}`], values[`date${slot}`]];
    if (!number && date) return [[`number${slot}`, 'License number is required when an expiration date is provided.']];
    if (!number) return type ? [[`number${slot}`, 'Use a nonblank license number or leave the slot empty.']] : [];
    const twin = SLOTS.find((other) => other < slot && numberKey(values[`number${other}`]) === numberKey(number));
    const problem = date ? dateText(date) : 'Expiration date is required when a license number is provided.';
    return [
      ...(twin ? [[`number${slot}`, `Normalized license number duplicates license slot ${twin}.`] as const] : []),
      ...(problem ? [[`date${slot}`, problem] as const] : []),
    ];
  });
}

const checkOne = (values: Values): Finding[] => [
  ...checkId(values),
  ...checkName(values),
  ...LONG_TEXT.filter((key) => values[key].length > MAX_TEXT).map((key): Finding => [key, `Must be ${MAX_TEXT} characters or fewer.`]),
  ...checkContact(values),
  ...CHOICES.filter(({ key, options }) => values[key] && !options!.includes(values[key])).map(({ key, options }): Finding => [key, choiceText(key, options!)]),
  ...checkTerms(values),
  ...checkLicenses(values),
];

function repeated(rows: readonly Row[], keyOf: (row: Row) => string): Map<number, number> {
  const first = new Map<string, number>();
  const found = new Map<number, number>();
  for (const row of rows) {
    const key = keyOf(row);
    if (!key) continue;
    const line = first.get(key);
    if (line === undefined) first.set(key, row.line);
    else found.set(row.line, line);
  }
  return found;
}

export function checkRows(rows: readonly Row[]): CellError[] {
  const names = repeated(rows, ({ values }) => nameKey(values.name));
  const ids = repeated(rows, ({ values }) => values.id);
  return rows.flatMap(({ line, values }) => {
    const findings = [
      ...checkOne(values),
      ...(names.has(line) ? [['name', `Normalized distributor name duplicates row ${names.get(line)}.`, 'Use a unique distributor name.'] as const] : []),
      ...(ids.has(line) ? [['id', `Distributor ID duplicates row ${ids.get(line)}.`] as const] : []),
    ];
    return findings.map(([key, text, example = columnOf(key).example]) => ({ line, key, value: values[key], text, example }));
  });
}

export function isExampleRow({ values }: Row): boolean {
  const example = exampleRow();
  return !values.id && TEMPLATE_COLUMNS.every(({ key }, index) => values[key] === example[index]);
}
