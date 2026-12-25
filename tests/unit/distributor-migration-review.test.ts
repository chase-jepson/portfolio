import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import sampleText from '../../src/demos/distributor-migration/data/sample-distributors.csv?raw';
import { columnWidths } from '../../src/demos/distributor-migration/ui/column-widths';
import { columnByHeader } from '../../src/demos/distributor-migration/logic/columns';
import { loadCsv } from '../../src/demos/distributor-migration/logic/load-file';
import { confirmLines } from '../../src/demos/distributor-migration/logic/confirm';
import { reviewRows, setCell } from '../../src/demos/distributor-migration/logic/review';
import { TODAY, addTerm, freshStores } from '../../src/demos/distributor-migration/logic/stores';
import type { Row, Store } from '../../src/demos/distributor-migration/logic/types';

const expected = JSON.parse(readFileSync('tests/fixtures/distributor-migration/expected-results.json', 'utf8'));
const NORTHGATE = 'store-4';

const readyStores = () => freshStores().filter((store) => store.status === 'Ready');
const sample = () => loadCsv(sampleText).rows;

function afterFixes(count: number): { rows: Row[]; stores: Store[] } {
  const fixes = expected.deliberateErrors.slice(0, count) as { row: number; column: string; fixedValue: string }[];
  const rows = fixes.reduce((all, fix) => setCell(all, fix.row, columnByHeader(fix.column)!.key, fix.fixedValue), sample());
  const stores = readyStores();
  return { rows, stores: count > fixes.length ? addTerm(stores, NORTHGATE, 'Net 45') : stores };
}

const summary = ({ rows, stores }: { rows: Row[]; stores: Store[] }) => {
  const review = reviewRows(rows, stores, TODAY);
  return {
    tiles: review.tiles,
    stores: Object.fromEntries(
      review.plans.map((plan, index) => [
        stores[index]!.name,
        { status: plan.errors.length > 0 ? 'Preflight blocked' : 'Ready', ...plan.counts, warnings: plan.warnings.length, errors: plan.errors.length },
      ]),
    ),
  };
};

test('the demo runs on the day that the sample needs', () => {
  expect(TODAY).toBe(expected.demoToday);
});

test('Review matches the measured headers and adapts to longer uploads', () => {
  const widths = columnWidths(sample());
  expect(widths).toMatchObject({ id: 144, name: 256, dba: 152, address: 184, phone: 224, type: 160, term: 192, lead: 120, date1: 192 });
  expect(columnWidths(setCell(sample(), 2, 'name', 'A'.repeat(80))).name).toBe(360);
});

describe('the seven steps of the expected results', () => {
  const steps = (expected.stages as { step: string }[]).map(({ step }, index) => ({ step, index }));
  test.each(steps)('$step', ({ index }) => {
    const { tiles, stores } = expected.stages[index];
    expect(summary(afterFixes(index))).toEqual({ tiles, stores });
  });

  test('the file errors at load, word for word', () => {
    const { cells } = reviewRows(sample(), [], TODAY);
    const found = cells.map(({ line, column, value, errors }) => ({
      row: line, column: column.header, value, reason: errors[0]!.text, acceptedExample: errors[0]!.example,
    }));
    expect(found).toEqual(expected.fileErrorsAtLoad);
  });

  test('the messages that come from the stores at load', () => {
    const { plans } = reviewRows(sample(), readyStores(), TODAY);
    const seen = new Map(plans.flatMap((plan) => plan.errors).map(({ line, column, text }) => [line, { row: line, column: column.header, message: text }]));
    expect([...seen.values()].toSorted((a, b) => a.row - b.row)).toEqual(expected.storePlanMessagesAtLoad);
  });

  test('two dates turn into the right form by themselves', () => {
    const rows = sample();
    for (const { row, column, shownAs } of expected.datesThatConvertSilently) {
      expect(rows.find(({ line }) => line === row)!.values[columnByHeader(column)!.key]).toBe(shownAs);
    }
  });

  test('Store Details lists the two rows that wait for a payment term', () => {
    const { rows, stores } = afterFixes(5);
    const problems = reviewRows(rows, stores, TODAY).problems.filter(({ kind }) => kind === 'error');
    expect(problems.map(({ store, line, name, column, value, text, fix, missingTerm }) => ({
      store: store.name, sourceRow: line, distributor: name, field: column.field, value, problem: text, fix, action: missingTerm && `Add to ${store.name}`,
    }))).toEqual(expected.storeDetailsProblemRows);
  });

  test('the confirmation counts everything once', () => {
    const { rows, stores } = afterFixes(6);
    expect(confirmLines(rows, stores, reviewRows(rows, stores, TODAY).plans)).toEqual(expected.confirmDialog.lines);
  });
});

test('two license slots that find one stored license stop that store', () => {
  const { rows, stores } = afterFixes(6);
  const edited = setCell(setCell(rows, 6, 'number2', '0048213'), 6, 'date2', '2029-04-30');
  const review = reviewRows(edited, stores, TODAY);
  const errorsOf = (index: number) => review.plans[index]!.errors.map(({ line, column, text }) => [line, column.key, text]);
  expect(errorsOf(0)).toEqual([[6, 'number2', 'Resolves to the same stored license as license slot 1.']]);
  expect(errorsOf(3)).toEqual([[6, 'number2', 'Resolves to the same stored license as license slot 1.']]);
  expect(review.isReady).toBe(false);
});

describe('the finished plan of each store', () => {
  const { rows, stores } = afterFixes(6);
  const { plans } = reviewRows(rows, stores, TODAY);

  type LicenseAnswer = { slot: number; action: string; number: string; changed?: readonly string[] };
  const license = ({ slot, action, number, changed = [] }: LicenseAnswer) => ({ slot, action, number, changed });
  const names = Object.keys(expected.finalPlanByStore).map((name, index) => ({ name, index }));

  test.each(names)('$name', ({ name, index }) => {
    const answer = expected.finalPlanByStore[name];
    const plan = plans[index]!;
    expect(plan.counts).toEqual(answer.counts);
    expect(plan.licenseCounts).toEqual(answer.licenseCounts);
    expect(plan.warnings.map(({ line, column, value, text }) => ({ row: line, field: column.field, value, message: text }))).toEqual(answer.warnings);
    expect(plan.rows.map((row) => ({
      row: row.line,
      distributor: row.name,
      action: row.action,
      resolvedId: row.before?.id ?? 'New',
      changedFields: row.changed,
      licenses: row.licenses.map(license),
    }))).toEqual(answer.plan.map((row: { licenses: LicenseAnswer[] }) => ({ ...row, licenses: row.licenses.map(license) })));
  });
});
