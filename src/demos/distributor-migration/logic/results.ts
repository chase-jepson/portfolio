import { toCsv } from './csv';
import type { PlanMessage, PlanRow } from './plan';
import { planOf, type Run, type StoreRun } from './run';
import type { Store } from './types';

export const RESULTS_FILE = 'distributor-migration-results.csv';
const HEADERS = [
  'Store Entity ID', 'Store Name', 'Store Shortname', 'Source Row', 'Distributor Name', 'Action', 'Resolved Distributor ID', 'Changed Fields',
  'License Actions', 'License IDs', 'Warnings', 'Errors', 'Attempts', 'Final Verification Status',
];
const SEPARATOR = ' | ';

function resultLine(entry: StoreRun, store: Store, row: PlanRow, index: number, warnings: readonly PlanMessage[]): string[] {
  const done = entry.done.find(({ line }) => line === row.line);
  const isTheStop = entry.status === 'Failed' && index === entry.done.length;
  return [
    store.id,
    store.name,
    store.shortname,
    String(row.line),
    row.name,
    row.action,
    done?.id ?? row.before?.id ?? '',
    row.changed.join(SEPARATOR),
    row.licenses.map(({ slot, action }) => `License ${slot}: ${action}`).join(SEPARATOR),
    (done?.licenseIds ?? []).join(SEPARATOR),
    warnings.filter(({ line }) => line === row.line).map(({ text }) => text).join(SEPARATOR),
    isTheStop ? entry.failure!.text : '',
    done || isTheStop ? '1' : '0',
    done ? 'Verified' : 'Not verified',
  ];
}

export function resultsCsv(run: Run, stores: readonly Store[]): string {
  const lines = run.stores.flatMap((entry) => {
    const store = stores.find(({ id }) => id === entry.storeId)!;
    const { rows, warnings } = planOf(run, entry);
    return rows.map((row, index) => resultLine(entry, store, row, index, warnings));
  });
  return toCsv([HEADERS, ...lines], true);
}
