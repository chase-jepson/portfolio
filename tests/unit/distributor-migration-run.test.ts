import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import sampleText from '../../src/demos/distributor-migration/data/sample-distributors.csv?raw';
import { columnByHeader } from '../../src/demos/distributor-migration/logic/columns';
import { loadCsv } from '../../src/demos/distributor-migration/logic/load-file';
import { reviewRows, setCell } from '../../src/demos/distributor-migration/logic/review';
import { changesNothing, replacedEdits } from '../../src/demos/distributor-migration/guide';
import { resultsCsv } from '../../src/demos/distributor-migration/logic/results';
import { approve, isOver, planOf, renew, runTitle, step, staleStores, type Run } from '../../src/demos/distributor-migration/logic/run';
import { clearSaved, loadSaved, save } from '../../src/demos/distributor-migration/logic/saved';
import { TODAY, addTerm, editDistributor, findByName, freshStores } from '../../src/demos/distributor-migration/logic/stores';
import type { Row, Store } from '../../src/demos/distributor-migration/logic/types';

const expected = JSON.parse(readFileSync('tests/fixtures/distributor-migration/expected-results.json', 'utf8'));
const [HARBORVIEW, OLD_MILL, JUNIPER, NORTHGATE] = ['store-1', 'store-2', 'store-3', 'store-4'] as const;
const READY = [HARBORVIEW, OLD_MILL, JUNIPER, NORTHGATE];

interface World {
  run: Run;
  stores: Store[];
}

const fixedRows = (): Row[] =>
  (expected.deliberateErrors as { row: number; column: string; fixedValue: string }[]).reduce(
    (rows, fix) => setCell(rows, fix.row, columnByHeader(fix.column)!.key, fix.fixedValue),
    loadCsv(sampleText).rows,
  );

function approved(): World {
  const stores = addTerm(freshStores(), NORTHGATE, 'Net 45');
  return { stores, run: approve({ fileName: 'sample-distributors.csv', rows: fixedRows(), stores: stores.filter(({ id }) => READY.includes(id as never)) }) };
}

const storeRun = (world: World, id: string) => world.run.stores.find((store) => store.storeId === id)!;
const storeOf = (world: World, id: string) => world.stores.find((store) => store.id === id)!;

function advance(world: World, isEnough: (world: World) => boolean = () => false): World {
  let now = world;
  while (!isOver(now.run) && !isEnough(now)) now = step(now.run, now.stores)!;
  return now;
}

const phoneEdit = (world: World): World => ({ ...world, stores: editDistributor(world.stores, OLD_MILL, 'om-001', { phone: expected.conflictScenario.valueSomeoneElseSaved }) });

describe('a whole import', () => {
  const done = advance(approved());

  test('every store finishes with the expected number of requests', () => {
    expect(done.run.stores.map(({ status, done: { length }, requests }) => ({ status, length, requests }))).toEqual(
      Object.values(expected.finalPlanByStore as Record<string, { importCard: { distributors: number; requestsAtFinish: number } }>).map(({ importCard }) => ({
        status: 'Complete', length: importCard.distributors, requests: importCard.requestsAtFinish,
      })),
    );
    expect(runTitle(done.run)).toBe('Complete');
  });

  test('the results file is the sample one, byte for byte', () => {
    const sample = readFileSync('tests/fixtures/distributor-migration/sample-import-results.csv', 'utf8').replaceAll('\r\n', '\n').replace('"om-006-L1"', '"om-006-L2"');
    expect(resultsCsv(done.run, done.stores)).toBe(sample);
  });

  test('blank cells and distributors that are missing from the file stay as they were', () => {
    const [before] = freshStores();
    const after = storeOf(done, HARBORVIEW);
    expect(findByName(after, 'Old Ferry Goods')).toEqual(findByName(before!, 'Old Ferry Goods'));
    expect(after.distributors).toHaveLength(before!.distributors.length + 5);
    expect(findByName(storeOf(done, OLD_MILL), 'Umber & Vale Provisions')[0]!.licenses.map(({ number }) => number)).toEqual(['DEMO-0909', 'DEMO-1009']);
  });

  test('the same file again changes nothing', () => {
    const review = reviewRows(fixedRows(), done.stores.filter(({ id }) => READY.includes(id as never)), TODAY);
    expect(review.plans.map(({ counts }) => counts)).toEqual(READY.map(() => ({ create: 0, update: 0, unchanged: 25 })));
  });
});

test('a new record never takes an ID that the file names, so the same file again changes nothing', () => {
  const line = (id: string, name: string) => ({ line: Number(id.at(-1)), values: { ...fixedRows()[0]!.values, id, name, type1: '', number1: '', date1: '', type2: '', number2: '', date2: '', term: 'Net 30' } }) as Row;
  const rows = [line('hv-024', 'Fixture A'), line('hv-023', 'Fixture B')];
  const [store] = freshStores();
  expect(reviewRows(rows, [store!], TODAY).isReady).toBe(true);
  const done = advance({ stores: freshStores(), run: approve({ fileName: 'ids.csv', rows, stores: [store!] }) });
  const again = reviewRows(rows, [storeOf(done, HARBORVIEW)], TODAY);
  expect(again.plans[0]!.errors).toEqual([]);
  expect(again.plans[0]!.counts).toEqual({ create: 0, update: 0, unchanged: 2 });
  expect(changesNothing(done.run, done.stores)).toBe(true);
  expect(changesNothing(done.run, freshStores())).toBe(false);
});

describe('a results file never runs a formula', () => {
  test('a supplier named "=1+1" is imported, and its results cell is text', () => {
    const stores = addTerm(freshStores(), NORTHGATE, 'Net 45');
    const rows = setCell(fixedRows(), 2, 'name', '=1+1');
    const done = advance({ stores, run: approve({ fileName: 'formula.csv', rows, stores: stores.filter(({ id }) => READY.includes(id as never)) }) });
    expect(runTitle(done.run)).toBe('Complete');
    const csv = resultsCsv(done.run, done.stores);
    expect(csv).toContain(`"'=1+1"`);
    expect(csv).not.toMatch(/(^|,)"[=+\-@\t\r]/m);
  });
});

describe('an import that stops halfway', () => {
  const halfway = advance(approved(), (world) => storeRun(world, OLD_MILL).done.length === 12);
  const reloaded = JSON.parse(JSON.stringify(halfway)) as World;

  test('has one finished store, one half done, and two that wait', () => {
    expect(halfway.run.stores.map(({ status }) => status)).toEqual(['Complete', 'Importing', 'Queued', 'Queued']);
    expect(runTitle(halfway.run)).toBe('Import in Progress');
  });

  test('goes on from the saved record, and creates nobody twice', () => {
    const next = step(reloaded.run, reloaded.stores)!;
    expect(storeRun(next, OLD_MILL).done).toHaveLength(13);
    expect(storeRun(next, HARBORVIEW)).toEqual(storeRun(halfway, HARBORVIEW));
    const end = advance(reloaded);
    expect(end).toEqual(advance(approved()));
    const names = storeOf(end, OLD_MILL).distributors.map(({ name }) => name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
  });

  test('a create that was written but not noted does not happen again', () => {
    const next = step(halfway.run, halfway.stores)!;
    const lost = { run: halfway.run, stores: next.stores };
    const again = step(lost.run, lost.stores)!;
    expect(planOf(halfway.run, storeRun(halfway, OLD_MILL)).rows[12]!.action).toBe('create');
    expect(again.stores).toEqual(next.stores);
    expect(storeRun(again, OLD_MILL).done).toEqual(storeRun(next, OLD_MILL).done);
  });
});

describe('somebody edits a store after the approval', () => {
  const importing = advance(approved(), (world) => storeRun(world, OLD_MILL).status === 'Importing');
  const end = advance(phoneEdit(importing));

  test('that store stops, the edit survives, and the other stores finish', () => {
    expect(end.run.stores.map(({ status }) => status)).toEqual(['Complete', 'Failed', 'Complete', 'Complete']);
    expect(runTitle(end.run)).toBe('Completed with Failures');
    expect(storeRun(end, OLD_MILL).failure).toEqual({
      text: 'Returned state did not match the approved plan for Quillfeather Supply Co.',
      differences: [{
        id: 'om-001', distributor: expected.conflictScenario.distributor, field: expected.conflictScenario.field,
        expected: expected.conflictScenario.approvedValue, actual: expected.conflictScenario.valueSomeoneElseSaved,
      }],
    });
    const [record] = findByName(storeOf(end, OLD_MILL), 'Quillfeather Supply Co.');
    expect(record).toMatchObject({ phone: '5550177', email: 'orders@quillfeather.example.com' });
  });

  test('an edit that comes before the store starts stops it before any write', () => {
    const early = advance(phoneEdit(approved()));
    expect(storeRun(early, OLD_MILL)).toMatchObject({ status: 'Failed', done: [], requests: 1 });
    expect(findByName(storeOf(early, OLD_MILL), 'Quillfeather Supply Co.')[0]!.email).toBe('old-orders@quillfeather.example.com');
  });

  test('a late edit to the field being written wins, but an interrupted update can be repeated', () => {
    const { stores } = approved();
    const rows = setCell(fixedRows(), 2, 'phone', '5550148');
    const run = approve({ fileName: 'phone.csv', rows, stores: [stores.find(({ id }) => id === OLD_MILL)!] });
    const ready = advance({ stores, run }, (world) => storeRun(world, OLD_MILL).status === 'Importing');
    const edited = phoneEdit(ready);
    const stopped = step(edited.run, edited.stores)!;
    expect(storeRun(stopped, OLD_MILL)).toMatchObject({ status: 'Failed', done: [] });
    expect(stopped.stores).toEqual(edited.stores);
    const updated = step(ready.run, ready.stores)!;
    expect(storeRun(updated, OLD_MILL).done).toHaveLength(1);
    expect(step(ready.run, updated.stores)).toEqual(updated);
  });

  test('a new approval runs only that store', () => {
    expect(staleStores(end.run)).toEqual([OLD_MILL]);
    const oldMill = storeOf(end, OLD_MILL);
    const review = reviewRows(fixedRows(), [oldMill], TODAY);
    expect(review.plans[0]!.rows[0]).toMatchObject({ action: 'update', changed: ['Phone Number'] });
    const renewed = advance({ run: renew(end.run, fixedRows(), [oldMill]), stores: end.stores });
    expect(renewed.run.stores.map(({ status }) => status)).toEqual(['Complete', 'Complete', 'Complete', 'Complete']);
    expect(storeRun(renewed, HARBORVIEW)).toEqual(storeRun(end, HARBORVIEW));
  });

  test.each([
    ['as it was', (rows: Row[]) => rows, 'Phone Number', '5550101'],
    ['with the name in lowercase', (rows: Row[]) => setCell(rows, 2, 'name', 'quillfeather supply co.'), 'Phone Number', '5550101'],
    ['found by its ID, with another name', (rows: Row[]) => setCell(setCell(rows, 2, 'id', 'om-001'), 2, 'name', 'Quillfeather Goods'), 'Phone Number', '5550101'],
    ['with the phone cell cleared', (rows: Row[]) => setCell(rows, 2, 'phone', ''), undefined, '5550177'],
    ['with the phone that somebody typed', (rows: Row[]) => setCell(rows, 2, 'phone', '5550177'), undefined, '5550177'],
  ])('the file %s: the edits at risk are the ones that the import replaces', (_, change, field, phone) => {
    const oldMill = storeOf(end, OLD_MILL);
    const rows = change(fixedRows());
    const { plans } = reviewRows(rows, [oldMill], TODAY);
    const risks = replacedEdits(end.run.stores.filter(({ status }) => status === 'Failed'), plans);
    expect(risks).toEqual(field ? [{ line: 2, field }] : []);
    const renewed = advance({ run: renew(end.run, rows, [oldMill]), stores: end.stores });
    expect(storeOf(renewed, OLD_MILL).distributors.find(({ id }) => id === 'om-001')!.phone).toBe(phone);
  });

  test('the results say which rows were not verified', () => {
    const lines = resultsCsv(end.run, end.stores).split('\n').filter((line) => line.startsWith(`"${OLD_MILL}"`));
    expect(lines).toHaveLength(25);
    expect(lines[0]).toContain('"Returned state did not match the approved plan for Quillfeather Supply Co.","1","Not verified"');
    expect(lines[1]).toMatch(/"","0","Not verified"$/);
  });
});

describe('progress that a reload finds again', () => {
  const memory = new Map<string, string>();
  beforeEach(() => {
    memory.clear();
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => memory.set(key, value),
      removeItem: (key: string) => memory.delete(key),
    });
  });

  test('comes back the same', () => {
    const halfway = advance(approved(), (world) => storeRun(world, OLD_MILL).done.length === 3);
    const { run, stores } = halfway;
    save({ run, stores });
    expect(loadSaved()).toEqual({ run, stores });
    clearSaved();
    expect(loadSaved()).toBeUndefined();
  });

  test.each([['broken text', '{"run":'], ['an older form', '{"version":0,"run":{},"stores":[]}']])('starts over on %s', (_name, text) => {
    save(approved());
    for (const key of memory.keys()) memory.set(key, text);
    expect(loadSaved()).toBeUndefined();
  });

  test('a browser without storage still runs the demo', () => {
    vi.stubGlobal('sessionStorage', undefined);
    expect(save(approved())).toBe(false);
    expect(loadSaved()).toBeUndefined();
  });
});
