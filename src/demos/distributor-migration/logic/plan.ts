import { leadTimeOf, nameKey, numberKey } from './check-rows';
import { DAYS, LICENSE_TYPES, METHODS, SLOTS, TYPES, columnOf, type Column } from './columns';
import { isIsoDate } from './dates';
import { DATE_EXAMPLE, EXPIRED_LICENSE, RESOLVE_CONFLICT } from './review-messages';
import { findByName } from './stores';
import { commonTerm, findTerms, termKey } from './terms';
import type { Action, ColumnKey, Distributor, License, LicenseSlot, Row, Store, Values } from './types';

export interface PlanLicense {
  readonly slot: LicenseSlot;
  readonly action: Action;
  readonly number: string;
  readonly changed: readonly string[];
}

export interface PlanRow {
  readonly line: number;
  readonly name: string;
  readonly action: Action;
  readonly changed: readonly string[];
  readonly licenses: readonly PlanLicense[];
  readonly before?: Distributor;
  readonly after: Distributor;
}

export interface PlanMessage {
  readonly line: number;
  readonly name: string;
  readonly column: Column;
  readonly value: string;
  readonly text: string;
  readonly fix: string;
  readonly missingTerm?: string;
}

export interface Counts {
  readonly create: number;
  readonly update: number;
  readonly unchanged: number;
}

export interface StorePlan {
  readonly storeId: string;
  readonly rows: readonly PlanRow[];
  readonly errors: readonly PlanMessage[];
  readonly warnings: readonly PlanMessage[];
  readonly counts: Counts;
  readonly licenseCounts: Counts;
}

interface Notes {
  readonly errors: PlanMessage[];
  readonly warnings: PlanMessage[];
}

const NEW_DISTRIBUTOR: Distributor = {
  id: '', name: '', dba: null, address: null, phone: null, email: null, type: 'Non-Arms Length', paymentTerm: '', leadTimeDays: null,
  deliveryDays: [], preferredPaymentMethod: null, isActive: true, licenses: [],
};
const NO_ZEROS = /^0+(?=\d)/;
const DIGITS = /^\d+$/;

const message = ({ line, values }: Row, key: ColumnKey, text: string, fix: string): PlanMessage => ({ line, name: values.name, column: columnOf(key), value: values[key], text, fix });

function findDistributor(row: Row, store: Store, notes: Notes): Distributor | undefined | false {
  const { id, name } = row.values;
  const byId = id ? store.distributors.find((distributor) => distributor.id === id) : undefined;
  const named = findByName(store, name);
  if (byId) {
    const owner = named.find((distributor) => distributor !== byId);
    if (owner) {
      notes.errors.push(message(row, 'name', `Rename target "${name}" already belongs to distributor ${owner.id}.`, 'Use a distributor name no other distributor in the store uses.'));
      return false;
    }
    if (nameKey(byId.name) !== nameKey(name)) notes.warnings.push(message(row, 'name', `Renames "${byId.name}" to "${name}".`, byId.name));
    else noteSpelling(row, byId, notes);
    return byId;
  }
  if (named.length > 1) {
    notes.errors.push(message(row, 'name', `Ambiguous distributor match: ${named.map((distributor) => distributor.id).join(', ')}.`, RESOLVE_CONFLICT));
    return false;
  }
  const [match] = named;
  if (id && match) notes.warnings.push(message(row, 'id', `Distributor ID not found in ${store.name}; matched "${match.name}" by name.`, match.name));
  if (id && !match) notes.warnings.push(message(row, 'id', `Distributor ID not found in ${store.name}; creating "${name}".`, 'Leave Distributor ID blank for a new distributor.'));
  if (match) noteSpelling(row, match, notes);
  return match;
}

function noteSpelling(row: Row, match: Distributor, notes: Notes) {
  if (match.name === row.values.name) return;
  notes.warnings.push(message(row, 'name', `Matched stored spelling "${match.name}" after casing/whitespace normalization.`, match.name));
}

function findTerm(row: Row, store: Store, notes: Notes): string | undefined {
  const { term } = row.values;
  if (!term) return undefined;
  const labels = findTerms(store.terms, term);
  if (labels.length === 1) return labels[0];
  if (labels.length > 1) {
    notes.errors.push(message(row, 'term', `Matches more than one payment term in ${store.shortname}.`, `Use one of the store's exact labels: ${labels.join(', ')}.`));
    return undefined;
  }
  const missing = message(row, 'term', `Not a payment term in ${store.shortname}.`, store.terms.length ? `Choose one of: ${store.terms.join(', ')}.` : `${store.shortname} has no payment terms configured yet.`);
  notes.errors.push({ ...missing, missingTerm: commonTerm(term)?.label });
  return undefined;
}

function findLicense(row: Row, slot: LicenseSlot, licenses: readonly License[], notes: Notes): License | undefined | false {
  const key = `number${slot}` as const;
  const number = row.values[key];
  const exact = licenses.filter((license) => numberKey(license.number) === numberKey(number));
  const short = number.replace(NO_ZEROS, '');
  const matches = exact.length > 0 || !DIGITS.test(number) ? exact : licenses.filter((license) => license.number.replace(NO_ZEROS, '') === short);
  if (matches.length > 1) {
    notes.errors.push(message(row, key, `Ambiguous license match: ${matches.map(({ id }) => id).join(', ')}.`, RESOLVE_CONFLICT));
    return false;
  }
  const [match] = matches;
  if (match && exact.length === 0) notes.warnings.push(message(row, key, `License number matched "${match.number}" ignoring leading zeros; the stored number is kept.`, match.number));
  return match;
}

const isOtherCentury = (stored: string, date: string) => stored !== date && stored.slice(2) === date.slice(2);

function checkLicense(row: Row, slot: LicenseSlot, notes: Notes): boolean {
  const [numberColumn, dateColumn] = [`number${slot}`, `date${slot}`] as const;
  const [number, date] = [row.values[numberColumn], row.values[dateColumn]];
  if (!number && date) notes.errors.push(message(row, numberColumn, 'License number is required when an expiration date is provided.', RESOLVE_CONFLICT));
  if (number && !date) notes.errors.push(message(row, dateColumn, 'Expiration date is required when a license number is provided.', DATE_EXAMPLE));
  if (number && date && !isIsoDate(date)) notes.errors.push(message(row, dateColumn, `Invalid calendar date: ${date}`, DATE_EXAMPLE));
  return number !== '' && isIsoDate(date);
}

interface LicenseResult {
  readonly plan: PlanLicense;
  readonly license: License;
}

function planLicense(row: Row, slot: LicenseSlot, stored: readonly License[], today: string, notes: Notes): LicenseResult | undefined {
  if (!checkLicense(row, slot, notes)) return undefined;
  const match = findLicense(row, slot, stored, notes);
  if (match === false) return undefined;
  const [type, number, fileDate] = [row.values[`type${slot}`], row.values[`number${slot}`], row.values[`date${slot}`]];
  const goodType = LICENSE_TYPES.includes(type) ? type : '';
  const isKept = match !== undefined && isOtherCentury(match.expirationDate, fileDate);
  if (isKept) notes.warnings.push(message(row, `date${slot}`, `Expiration date matches the stored "${match.expirationDate}" except for the century; the stored date is kept.`, match.expirationDate));
  const date = isKept ? match.expirationDate : fileDate;
  const changed = match ? [...(goodType && goodType !== match.type ? ['Type'] : []), ...(date !== match.expirationDate ? ['Expiration Date'] : [])] : [];
  const action = !match ? 'create' : changed.length > 0 ? 'update' : 'unchanged';
  const isExpired = date < today;
  if (isExpired && action !== 'unchanged') notes.warnings.push(message(row, `date${slot}`, EXPIRED_LICENSE, today));
  const license: License = {
    id: match?.id ?? '',
    type: goodType || (match?.type ?? 'All Types'),
    number: match?.number ?? number,
    expirationDate: date,
    isActive: action === 'unchanged' ? match!.isActive : !isExpired,
  };
  return { plan: { slot, action, number: license.number, changed }, license };
}

function deliveryDays(values: Values, stored: readonly string[]): string[] {
  return DAYS.filter(({ key, name }) => values[key] === 'Yes' || (values[key] !== 'No' && stored.includes(name))).map(({ name }) => name);
}

export const FIELDS: readonly { key: Exclude<keyof Distributor, 'id' | 'isActive' | 'licenses'>; name: string }[] = [
  { key: 'name', name: 'Name' },
  { key: 'dba', name: 'DBA' },
  { key: 'address', name: 'Address' },
  { key: 'phone', name: 'Phone Number' },
  { key: 'email', name: 'Email' },
  { key: 'type', name: 'Type' },
  { key: 'paymentTerm', name: 'Payment Term' },
  { key: 'leadTimeDays', name: 'Lead Time' },
  { key: 'deliveryDays', name: 'Delivery Days' },
  { key: 'preferredPaymentMethod', name: 'Preferred Payment Method' },
];
const shown = (value: Distributor[keyof Distributor]) => (Array.isArray(value) ? value.join(', ') : String(value ?? ''));

export interface Difference {
  readonly field: string;
  readonly expected: string;
  readonly actual: string;
}

export function differences(expected: Distributor, actual: Distributor): Difference[] {
  const fields = FIELDS.map(({ key, name }) => ({ field: name, expected: shown(expected[key]), actual: shown(actual[key]) }));
  const licenses = expected.licenses.flatMap((license, index) => {
    const twin = actual.licenses.find(({ number }) => numberKey(number) === numberKey(license.number));
    const name = `License ${index + 1}`;
    return [
      { field: `${name} Type`, expected: license.type, actual: twin?.type ?? '' },
      { field: `${name} Expiration Date`, expected: license.expirationDate, actual: twin?.expirationDate ?? '' },
    ];
  });
  return [...fields, ...licenses].filter((field) => field.expected !== field.actual);
}

function merged(values: Values, term: string, before: Distributor): Distributor {
  const isSameTerm = before.paymentTerm !== '' && termKey(before.paymentTerm) === termKey(term);
  return {
    ...before,
    name: values.name || before.name,
    dba: values.dba || before.dba,
    address: values.address || before.address,
    phone: values.phone || before.phone,
    email: values.email || before.email,
    type: TYPES.includes(values.type) ? values.type : before.type,
    paymentTerm: isSameTerm ? before.paymentTerm : term,
    leadTimeDays: leadTimeOf(values.lead) ?? before.leadTimeDays,
    deliveryDays: deliveryDays(values, before.deliveryDays),
    preferredPaymentMethod: METHODS.includes(values.method) ? values.method : before.preferredPaymentMethod,
  };
}

function mergedLicenses(stored: readonly License[], results: readonly LicenseResult[]): License[] {
  const updated = stored.map((license) => results.find((result) => result.license.id === license.id)?.license ?? license);
  return [...updated, ...results.filter(({ plan }) => plan.action === 'create').map(({ license }) => license)];
}

function sameLicense(a: License, b: License): boolean {
  if (a.id || b.id) return a.id === b.id;
  const left = numberKey(a.number);
  const right = numberKey(b.number);
  return left === right || (DIGITS.test(left) && DIGITS.test(right) && left.replace(NO_ZEROS, '') === right.replace(NO_ZEROS, ''));
}

function oneSlotPerLicense(row: Row, results: readonly LicenseResult[], notes: Notes): LicenseResult[] {
  const typed = (slot: LicenseSlot) => numberKey(row.values[`number${slot}`]);
  return results.filter((result, index) => {
    const twin = results.slice(0, index).find(({ license }) => sameLicense(license, result.license));
    if (!twin) return true;
    if (typed(twin.plan.slot) !== typed(result.plan.slot)) {
      const text = result.license.id
        ? `Resolves to the same stored license as license slot ${twin.plan.slot}.`
        : `Matches license slot ${twin.plan.slot} ignoring leading zeros.`;
      notes.errors.push(message(row, `number${result.plan.slot}`, text, 'Use one slot per license.'));
    }
    return false;
  });
}

function planRow(row: Row, store: Store, today: string, notes: Notes): PlanRow | undefined {
  const before = findDistributor(row, store, notes);
  const term = findTerm(row, store, notes);
  const stored = before === false ? [] : (before?.licenses ?? []);
  const results = oneSlotPerLicense(row, SLOTS.flatMap((slot) => planLicense(row, slot, stored, today, notes) ?? []), notes);
  if (before === false || (term === undefined && row.values.term)) return undefined;
  const base = before ?? NEW_DISTRIBUTOR;
  const fields = merged(row.values, term ?? base.paymentTerm, base);
  const changed = before ? differences({ ...fields, licenses: [] }, before).map(({ field }) => field) : ['All supplied fields'];
  const licenses = results.map(({ plan }) => plan);
  const isTouched = changed.length > 0 || licenses.some(({ action }) => action !== 'unchanged');
  return {
    line: row.line,
    name: row.values.name,
    action: !before ? 'create' : isTouched ? 'update' : 'unchanged',
    changed,
    licenses,
    before,
    after: { ...fields, licenses: mergedLicenses(base.licenses, results) },
  };
}

function noteTwins(planned: readonly PlanRow[], rows: readonly Row[], notes: Notes) {
  const seen = new Map<string, PlanRow>();
  for (const plan of planned) {
    if (!plan.before) continue;
    const first = seen.get(plan.before.id);
    if (!first) seen.set(plan.before.id, plan);
    else if (nameKey(first.name) !== nameKey(plan.name)) {
      const row = rows.find(({ line }) => line === plan.line)!;
      notes.errors.push(message(row, 'name', `Resolves to the same distributor as row ${first.line}.`, 'Use one row per distributor.'));
    }
  }
}

const count = (items: readonly { action: Action }[]): Counts => ({
  create: items.filter(({ action }) => action === 'create').length,
  update: items.filter(({ action }) => action === 'update').length,
  unchanged: items.filter(({ action }) => action === 'unchanged').length,
});

const byLine = (a: PlanMessage, b: PlanMessage) => a.line - b.line;

export function planStore(rows: readonly Row[], store: Store, today: string): StorePlan {
  const notes: Notes = { errors: [], warnings: [] };
  const planned = rows.flatMap((row) => planRow(row, store, today, notes) ?? []);
  noteTwins(planned, rows, notes);
  return {
    storeId: store.id,
    rows: planned,
    errors: notes.errors.toSorted(byLine),
    warnings: notes.warnings.toSorted(byLine),
    counts: count(planned),
    licenseCounts: count(planned.flatMap(({ licenses }) => licenses)),
  };
}
