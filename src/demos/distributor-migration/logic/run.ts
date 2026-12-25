import { FIELDS, differences, planStore, type Difference, type PlanRow, type StorePlan } from './plan';
import { TODAY, findByName, replaceStore } from './stores';
import type { Distributor, License, Row, Store } from './types';

export type RunStatus = 'Queued' | 'Verifying' | 'Importing' | 'Complete' | 'Failed';

export interface DoneRow {
  readonly line: number;
  readonly id: string;
  readonly licenseIds: readonly string[];
}

export interface Failure {
  readonly text: string;
  readonly differences: readonly (Difference & { readonly distributor: string; readonly id: string })[];
}

export interface StoreRun {
  readonly storeId: string;
  readonly status: RunStatus;
  readonly approval: number;
  readonly approved: Store;
  readonly done: readonly DoneRow[];
  readonly requests: number;
  readonly failure?: Failure;
}

export interface Run {
  readonly fileName: string;
  readonly approvals: readonly (readonly Row[])[];
  readonly stores: readonly StoreRun[];
}

export interface Step {
  readonly run: Run;
  readonly stores: Store[];
  readonly requests: number;
}

const queued = (approved: Store, approval: number): StoreRun => ({ storeId: approved.id, status: 'Queued', approval, approved, done: [], requests: 0 });

export const approve = ({ fileName, rows, stores }: { fileName: string; rows: readonly Row[]; stores: readonly Store[] }): Run => ({
  fileName,
  approvals: [rows],
  stores: stores.map((store) => queued(store, 0)),
});

export function renew(run: Run, rows: readonly Row[], stores: readonly Store[]): Run {
  return {
    ...run,
    approvals: [...run.approvals, rows],
    stores: run.stores.map((entry) => {
      const store = stores.find(({ id }) => id === entry.storeId);
      return store ? queued(store, run.approvals.length) : entry;
    }),
  };
}

export const planOf = (run: Run, { approval, approved }: StoreRun): StorePlan => planStore(run.approvals[approval]!, approved, TODAY);

const isFinished = ({ status }: StoreRun) => status === 'Complete' || status === 'Failed';
export const isOver = (run: Run) => run.stores.every(isFinished);
export const staleStores = (run: Run) => run.stores.filter(({ status }) => status === 'Failed').map(({ storeId }) => storeId);

export function runTitle(run: Run): string {
  if (!isOver(run)) return 'Import in Progress';
  return staleStores(run).length > 0 ? 'Completed with Failures' : 'Complete';
}

const mismatch = (distributor: string, id: string, found: readonly Difference[]): Failure => ({
  text: `Returned state did not match the approved plan for ${distributor.replace(/\.$/, '')}.`,
  differences: found.map((difference) => ({ ...difference, distributor, id })),
});

function verify(plan: StorePlan, store: Store): Failure | undefined {
  for (const { before, name } of plan.rows) {
    const now = before && store.distributors.find(({ id }) => id === before.id);
    const found = before && now ? differences(before, now) : [];
    if (found.length > 0) return mismatch(name, before!.id, found);
  }
  return undefined;
}

function nextId({ idPrefix, distributors }: Store, named: ReadonlySet<string>): string {
  const last = Math.max(0, ...distributors.map(({ id }) => Number(id.split('-')[1])));
  const idOf = (number: number) => `${idPrefix}-${String(number).padStart(3, '0')}`;
  let next = last + 1;
  while (named.has(idOf(next))) next += 1;
  return idOf(next);
}

const withLicenseIds = (licenses: readonly License[], id: string): License[] => licenses.map((license, index) => (license.id ? license : { ...license, id: `${id}-L${index + 1}` }));

function updated(row: PlanRow, now: Distributor): Distributor {
  const sent = FIELDS.filter(({ name }) => row.changed.includes(name)).map(({ key }) => [key, row.after[key]]);
  const isLicenseSent = row.licenses.some(({ action }) => action !== 'unchanged');
  return { ...now, ...Object.fromEntries(sent), licenses: isLicenseSent ? withLicenseIds(row.after.licenses, now.id) : now.licenses };
}

function write(row: PlanRow, store: Store, named: ReadonlySet<string>): { store: Store; record: Distributor } {
  const existing = row.before ? store.distributors.find(({ id }) => id === row.before!.id) : findByName(store, row.name)[0];
  if (!existing) {
    const id = nextId(store, named);
    const record = { ...row.after, id, licenses: withLicenseIds(row.after.licenses, id) };
    return { store: { ...store, distributors: [...store.distributors, record] }, record };
  }
  const record = row.action === 'update' ? updated(row, existing) : existing;
  return { store: { ...store, distributors: store.distributors.map((distributor) => (distributor === existing ? record : distributor)) }, record };
}

export function requestsFor({ action, changed, licenses }: PlanRow): number {
  if (action === 'unchanged') return 1;
  const written = licenses.filter((license) => license.action !== 'unchanged').length;
  return 1 + (changed.length > 0 ? 1 : 0) + written + (written > 0 ? 1 : 0);
}

const replaced = (run: Run, next: StoreRun): Run => ({ ...run, stores: run.stores.map((entry) => (entry.storeId === next.storeId ? next : entry)) });

function importRow(run: Run, entry: StoreRun, store: Store): { entry: StoreRun; store: Store; requests: number } {
  const plan = planOf(run, entry);
  const row = plan.rows[entry.done.length]!;
  const requests = requestsFor(row);
  const current = row.before && store.distributors.find(({ id }) => id === row.before!.id);
  if (row.before && current && row.action === 'update') {
    const changed = differences(row.before, current);
    const conflicts = differences(row.after, current).filter(({ field }) =>
      (row.changed.includes(field) || field.startsWith('License ')) && changed.some((edit) => edit.field === field));
    if (conflicts.length) {
      const failed = { ...entry, status: 'Failed' as const, requests: entry.requests + 1, failure: mismatch(row.name, current.id, conflicts) };
      return { entry: failed, store, requests: 1 };
    }
  }
  const written = write(row, store, new Set(run.approvals[entry.approval]!.map(({ values }) => values.id)));
  const found = differences(row.after, written.record);
  const next = { ...entry, requests: entry.requests + requests };
  if (found.length > 0) return { entry: { ...next, status: 'Failed', failure: mismatch(row.name, written.record.id, found) }, store: written.store, requests };
  const licenseIds = row.licenses.map(({ number }) => written.record.licenses.find((license) => license.number === number)!.id);
  const done = [...entry.done, { line: row.line, id: written.record.id, licenseIds }];
  return { entry: { ...next, done, status: done.length === plan.rows.length ? 'Complete' : 'Importing' }, store: written.store, requests };
}

export function step(run: Run, stores: Store[]): Step | undefined {
  const entry = run.stores.find((candidate) => !isFinished(candidate));
  if (!entry) return undefined;
  const store = stores.find(({ id }) => id === entry.storeId)!;
  if (entry.status === 'Queued') return { run: replaced(run, { ...entry, status: 'Verifying' }), stores, requests: 0 };
  if (entry.status === 'Verifying') {
    const failure = verify(planOf(run, entry), store);
    const next: StoreRun = { ...entry, requests: entry.requests + 1, status: failure ? 'Failed' : 'Importing', ...(failure && { failure }) };
    return { run: replaced(run, next), stores, requests: 1 };
  }
  const result = importRow(run, entry, store);
  return { run: replaced(run, result.entry), stores: replaceStore(stores, result.store), requests: result.requests };
}
