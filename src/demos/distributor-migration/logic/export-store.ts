import { COLUMNS, DAYS, SLOTS } from './columns';
import { toCsv } from './csv';
import { loadCsv, rowsWithErrors } from './load-file';
import { findTerms } from './terms';
import type { ColumnKey, Distributor, License, Store } from './types';

const topLicenses = (licenses: readonly License[]) =>
  licenses.toSorted((a, b) => Number(b.isActive) - Number(a.isActive) || b.expirationDate.localeCompare(a.expirationDate)).slice(0, SLOTS.length);

function toValues(distributor: Distributor, terms: readonly string[]): Record<ColumnKey, string> {
  const licenses = topLicenses(distributor.licenses);
  const days = DAYS.map(({ key, name }) => [key, distributor.deliveryDays.includes(name) ? 'Yes' : 'No']);
  const slots = SLOTS.flatMap((slot) => {
    const license = licenses[slot - 1];
    return [[`type${slot}`, license?.type ?? ''], [`number${slot}`, license?.number ?? ''], [`date${slot}`, license?.expirationDate ?? '']];
  });
  return {
    id: distributor.id,
    name: distributor.name,
    dba: distributor.dba ?? '',
    address: distributor.address ?? '',
    phone: distributor.phone ?? '',
    email: distributor.email ?? '',
    type: distributor.type,
    term: findTerms(terms, distributor.paymentTerm).length === 1 ? distributor.paymentTerm : '',
    lead: String(distributor.leadTimeDays ?? ''),
    method: distributor.preferredPaymentMethod ?? '',
    ...Object.fromEntries([...days, ...slots]),
  };
}

export interface StoreExport {
  readonly fileName: string;
  readonly csv: string;
  readonly note: string;
}

const named = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

export function exportStore({ name, terms, distributors }: Store): StoreExport {
  const active = distributors.filter(({ isActive }) => isActive);
  const lines = active.map((distributor) => {
    const values = toValues(distributor, terms);
    return COLUMNS.map(({ key }) => values[key]);
  });
  const csv = toCsv([COLUMNS.map(({ header }) => header), ...lines]);
  const skipped = distributors.length - active.length;
  const broken = rowsWithErrors(loadCsv(csv).rows);
  const slug = name.toLowerCase().replace(/[^a-z\d]+/g, '-');
  return {
    fileName: `${slug}-distributor-export.csv`,
    csv,
    note: [
      `Exported ${named(active.length, 'distributor')}.`,
      ...(skipped > 0 ? [`Skipped ${named(skipped, 'inactive distributor')} because imported distributors are active.`] : []),
      ...(broken > 0 ? [`${named(broken, 'row')} need fixes before they can be imported.`] : []),
    ].join(' '),
  };
}
