import { describe, expect, test } from 'vitest';
import sampleText from '../../src/demos/distributor-migration/data/sample-distributors.csv?raw';
import { contrastOf, editableStore, guideFor, warningsOf, type GuideState } from '../../src/demos/distributor-migration/guide';
import { exportStore } from '../../src/demos/distributor-migration/logic/export-store';
import { loadCsv } from '../../src/demos/distributor-migration/logic/load-file';
import { reviewRows, setCell } from '../../src/demos/distributor-migration/logic/review';
import { approve } from '../../src/demos/distributor-migration/logic/run';
import { TODAY, addTerm, editDistributor, freshStores } from '../../src/demos/distributor-migration/logic/stores';
import { SAMPLE_FIXES, SAMPLE_NAME, SOMEONES_EDIT, fixesLeft } from '../../src/demos/distributor-migration/sample';

function readyReview() {
  const rows = SAMPLE_FIXES.reduce((all, { line, key, good }) => setCell(all, line, key, good), loadCsv(sampleText).rows);
  const stores = addTerm(freshStores().filter(({ status }) => status === 'Ready'), 'store-4', 'Net 45');
  return { review: reviewRows(rows, stores, TODAY), stores };
}

const REVIEW: GuideState = {
  step: 'review',
  hasLeft: false,
  selected: 4,
  fileName: SAMPLE_NAME,
  hasFileProblems: false,
  tile: 'errors',
  errorRows: 7,
  fixes: SAMPLE_FIXES.length,
  isReady: false,
  hasSeenPlans: false,
  isResumed: false,
  isGrid: true,
  warnings: { count: 4, hasExpired: true },
};

test('somebody can edit only a store where the edit changes something', () => {
  const { stores } = readyReview();
  const run = approve({ fileName: SAMPLE_NAME, rows: loadCsv(sampleText).rows, stores });
  expect(editableStore(run, stores)?.name).toBe('Wrenfold - Old Mill');
  const once = editDistributor(stores, 'store-2', 'om-001', { phone: SOMEONES_EDIT.phone });
  expect(editableStore(run, once)?.name).toBe('Wrenfold - Northgate');
  const twice = editDistributor(once, 'store-4', 'ng-001', { phone: SOMEONES_EDIT.phone });
  expect(editableStore(run, twice)).toBeUndefined();
});

describe('the line on Setup, with a file', () => {
  const [first] = freshStores();
  const setup = (fileName: string, text: string) => {
    const { cells } = reviewRows(loadCsv(text).rows, [first!], TODAY);
    return guideFor({ ...REVIEW, step: 'setup', selected: 1, fileName, fixes: fixesLeft(fileName, cells).length });
  };

  test('promises five wrong cells only for the sample', () => {
    expect(setup(SAMPLE_NAME, sampleText).text).toBe('Press Next. Five cells in this file are wrong on purpose, and the page finds them.');
    const { csv, fileName } = exportStore(first!);
    expect(setup(fileName, csv)).toEqual({ text: 'Press Next, and the page checks every cell. Your file stays in this browser tab.', actions: [] });
  });

  test('stops counting five after a cell of the sample is fixed', () => {
    expect(guideFor({ ...REVIEW, step: 'setup', fixes: 3 }).text).toBe('Press Next, and the page checks every cell.');
  });

  test('a file that cannot be used has a way on', () => {
    expect(guideFor({ ...REVIEW, step: 'setup', fileName: undefined, hasFileProblems: true }).actions).toEqual([{ id: 'set-up', label: 'Use the sample file' }]);
  });
});

describe('the line over Errors', () => {
  test('on a laptop it says that the red cells are off to the right, until the first fix', () => {
    expect(guideFor(REVIEW).text).toBe("Fix the red cells, or let me do it. They’re to the right: scroll the grid, or press Find an error.");
    expect(guideFor({ ...REVIEW, fixes: 4 }).text).toBe('Fix the red cells, or let me do it. Every change checks all the stores again.');
    expect(guideFor(REVIEW).actions.map(({ label }) => label)).toEqual(['Fix them for me', 'Find an error']);
  });

  test('a phone shows cards, so the cells are not to the right', () => {
    expect(guideFor({ ...REVIEW, isGrid: false }).text).toBe('Fix the red cells, or let me do it. Every change checks all the stores again.');
  });
});

describe('the line over a dialog', () => {
  const { review, stores } = readyReview();
  const ready: GuideState = { ...REVIEW, tile: 'valid', errorRows: 0, fixes: 0, isReady: true, warnings: warningsOf(review.plans) };

  test('Store Details names the two plans that differ most', () => {
    expect(contrastOf(review.plans, stores)).toEqual({ kept: { store: 'Wrenfold - Harborview', count: 18 }, created: { store: 'Wrenfold - Juniper Street', count: 25 } });
    const text = guideFor({ ...ready, dialog: 'details', contrast: contrastOf(review.plans, stores) }).text;
    expect(text).toBe('Same file, different plans: Harborview leaves 18 suppliers unchanged, and Juniper Street creates 25.');
  });

  test('one store alone has nothing to compare', () => {
    expect(contrastOf(review.plans.slice(0, 1), stores.slice(0, 1))).toBeUndefined();
    expect(guideFor({ ...ready, dialog: 'details' }).text).toBe('Each store gets its own plan. Close this, then press Next.');
  });

  test('Store Details with a missing term points at its button, not at Store Details', () => {
    const missing: GuideState = { ...REVIEW, errorRows: 4, fixes: 0, missingTerm: { store: 'Wrenfold - Northgate', term: 'Net 45' } };
    expect(guideFor(missing).text).toBe('Four rows left. Northgate has no Net 45 payment term. Open Store Details and add it.');
    expect(guideFor({ ...missing, dialog: 'details' }).text).toBe('Four rows left. Northgate has no Net 45 payment term. Press "Add to Wrenfold - Northgate" under Problems.');
  });

  test('the confirmation explains its warnings', () => {
    expect(warningsOf(review.plans)).toEqual({ count: 5, hasExpired: true });
    expect(guideFor({ ...ready, dialog: 'confirm' }).text).toBe('None of the 5 warnings stops the import. An expired license goes in inactive. Store Details explains each one.');
    expect(guideFor({ ...ready, dialog: 'confirm', warnings: { count: 1, hasExpired: false } }).text).toBe("The warning doesn’t stop the import. Store Details explains it.");
    expect(guideFor({ ...ready, dialog: 'confirm', warnings: { count: 0, hasExpired: false } }).text).toBe('No supplier records change until you press Confirm Import.');
  });
});

describe('the line over a store that needs a new approval', () => {
  const stale: GuideState = { ...REVIEW, tile: 'valid', selected: 1, errorRows: 0, fixes: 0, isReady: true, stale: { replacesEdit: false } };

  test('says that an edit is safe only when the plan is ready and leaves it alone', () => {
    expect(guideFor(stale).text).toBe('This plan leaves their edit alone. Press Next to approve again.');
    expect(guideFor({ ...stale, stale: { replacesEdit: true } }).text).toContain('The file would undo their edit');
  });

  test('says what is in the way when Next is off', () => {
    expect(guideFor({ ...stale, isReady: false, errorRows: 2 }).text).toBe('2 rows have a problem. Select Errors to see them.');
    expect(guideFor({ ...stale, isReady: false, selected: 0 }).text).toBe('Choose a store to approve, or go back to the import.');
  });
});

describe('the line over a finished import', () => {
  const over: GuideState = { ...REVIEW, step: 'import', run: 'complete' };

  test('promises an unchanged repeat only when a new plan says so', () => {
    expect(guideFor({ ...over, isRepeatSafe: true }).text).toBe('Done. Every record was read back and matches its plan. The same rows again would change nothing.');
    expect(guideFor(over).text).toBe('Done. Every record was read back and matches its plan.');
  });

  test('counts the stores that stopped', () => {
    expect(guideFor({ ...over, run: 'failed', failed: ['Wrenfold - Old Mill'] }).text).toBe('Old Mill stopped, so nobody’s edit is lost. The others finished. Press Review Stale Stores.');
    expect(guideFor({ ...over, run: 'failed', failed: ['Wrenfold - Old Mill', 'Wrenfold - Northgate'] }).text).toBe('Two stores stopped, so nobody’s edit is lost. The others finished. Press Review Stale Stores.');
  });
});
