import { describe, expect, test } from 'vitest';
import { EXCEL, SAMPLE, fixSample } from '../../src/demos/bulk-price-update/data/sample';
import { priceOf } from '../../src/demos/bulk-price-update/logic/catalog';
import { undoState } from '../../src/demos/bulk-price-update/logic/imports';
import { readPriceFile, writePriceFile, type RawFile } from '../../src/demos/bulk-price-update/logic/price-file';
import { checkRows } from '../../src/demos/bulk-price-update/logic/row-check';
import { showTime, showUpdated } from '../../src/demos/bulk-price-update/logic/time';
import { guideFor } from '../../src/demos/bulk-price-update/outside/guide';
import { countMistakes, mistakesIn } from '../../src/demos/bulk-price-update/outside/mistakes';
import { newDemo, reduce, waitOf, type Demo, type DemoAction } from '../../src/demos/bulk-price-update/state/demo';
import { octoberRows } from '../../src/demos/bulk-price-update/state/october';
import { myImport, type ReleasedAction } from '../../src/demos/bulk-price-update/state/released';
import expected from '../fixtures/bulk-price-update/expected-results.json';

const stores = newDemo().released.catalog.stores;
const text = writePriceFile(fixSample(readPriceFile(SAMPLE)));
const CORRECTED: RawFile = { name: SAMPLE.name, size: text.length, text };

const play = (demo: Demo, ...steps: DemoAction[]) => steps.reduce(reduce, demo);
const inRelease = (action: ReleasedAction): DemoAction => ({ on: 'released', action });
const pick = (raw: RawFile): DemoAction => ({ on: 'demo', type: 'pick', raw });
const show = (version: Demo['version']): DemoAction => ({ on: 'demo', type: 'version', version });

function settle(demo: Demo): Demo {
  const wait = waitOf(demo);
  return wait ? settle(reduce(demo, wait.step)) : demo;
}

function walkTo(label: string, start = newDemo()): Demo {
  let demo = start;
  for (let step = 0; step < 40; step += 1) {
    const { next } = guideFor(demo);
    if (next?.label === label) return demo;
    if (!next) throw new Error(`the walk stopped before "${label}": ${guideFor(demo).text}`);
    demo = settle(reduce(demo, next.step));
    if (demo.window === 'sheet') demo = settle(play(demo, { on: 'demo', type: 'save-sheet', raw: CORRECTED }));
    if (demo.released.dialog === 'import') demo = settle(play(demo, inRelease({ type: 'start-import' })));
    if (demo.released.dialog === 'undo') demo = settle(play(demo, inRelease({ type: 'start-undo' })));
  }
  throw new Error(`"${label}" never came`);
}

describe('the first idea', () => {
  test('shows eight different products, and only prices what is checked', () => {
    const rows = octoberRows(newDemo().october);
    expect(new Set(rows.slice(0, 8).map(({ product }) => product)).size).toBe(8);
    const demo = play(newDemo(), { on: 'october', action: { type: 'check', ids: [rows[2]!.id], isOn: true } }, { on: 'october', action: { type: 'price', value: '9.5' } }, { on: 'october', action: { type: 'apply' } });
    expect(octoberRows(demo.october).filter((row, at) => row.price !== rows[at]!.price)).toMatchObject([{ id: rows[2]!.id, price: 950 }]);
  });

  test('says what is missing, in the words of the prototype', () => {
    const apply: DemoAction = { on: 'october', action: { type: 'apply' } };
    const check: DemoAction = { on: 'october', action: { type: 'check', ids: ['SKU-2001'], isOn: true } };
    expect(play(newDemo(), apply).october.toast?.text).toBe('Please select at least one product');
    expect(play(newDemo(), check, apply).october.toast?.text).toBe('Please enter a price');
    expect(play(newDemo(), check, { on: 'october', action: { type: 'method', method: 'tier' } }, apply).october.toast?.text).toBe('Please select a price tier');
  });

  test('filters and search work together, and Reset shows the inactive one too', () => {
    const filtered = play(newDemo(), { on: 'october', action: { type: 'filter', name: 'category', value: 'Merch' } });
    expect(octoberRows(filtered.october)).toHaveLength(1);
    const reset = play(filtered, { on: 'october', action: { type: 'reset-filters' } }, { on: 'october', action: { type: 'search', value: 'tote' } });
    expect(octoberRows(reset.october).map(({ status }) => status)).toEqual(['Active', 'Inactive']);
  });
});

describe('the second idea', () => {
  const start = play(newDemo(), show('december'));

  test('one bad row fails the whole file, and the history says so later', () => {
    const sent = play(start, pick(SAMPLE));
    expect(sent.december.toast?.text).toBe('File "january-prices.csv" uploaded successfully');
    expect(sent.december.logs[0]).toMatchObject({ status: 'In Progress', processed: 0, total: 40, complete: '--' });
    const { logs } = settle(sent).december;
    expect(logs[0]).toMatchObject({ status: 'Failed', processed: 0, total: 40 });
    expect(logs[0]!.rows.map(({ row }) => row)).toEqual([5, 6, 7, 8, 13, 17, 21]);
  });

  test('a good file goes in', () => {
    expect(settle(play(start, pick(CORRECTED))).december.logs[0]).toMatchObject({ status: 'Completed', processed: 39, total: 39, rows: [] });
  });

  test('reports a file with extra cells as failed without importing a partial row', () => {
    const text = 'TreezProductId,TreezVariantId,Base Price\nPRD-1001,SKU-2001,1,200.00\n';
    const sent = play(start, pick({ name: 'prices.csv', size: text.length, text }));
    expect(settle(sent).december.logs[0]).toMatchObject({ status: 'Failed', processed: 0, total: 1 });
  });

  test('refuses the wrong kind of file and a file that is too large', () => {
    const wrong = play(start, pick(EXCEL)).december;
    expect([wrong.toast?.text, wrong.logs.length]).toEqual(['Only CSV files are supported', 4]);
    expect(play(start, pick({ ...SAMPLE, size: 11 * 1024 * 1024 })).december.toast?.text).toBe('File size exceeds 10 MB limit');
  });
});

describe('the released page', () => {
  const start = play(newDemo(), show('released'));

  test('drops a refused file, and any earlier one with it', () => {
    const accepted = settle(play(start, pick(SAMPLE)));
    expect(accepted.released.upload.phase).toBe('ready');
    const refused = settle(play(accepted, pick(EXCEL)));
    expect(refused.released.upload).toEqual({ phase: 'rejected', rejection: { name: 'january-prices.xlsx', message: 'File type .xlsx is not allowed' } });
  });

  test('keeps the earlier result when the corrected file is refused', () => {
    const checked = settle(play(start, pick(SAMPLE), inRelease({ type: 'tick' }), inRelease({ type: 'validate' })));
    const { upload } = play(checked, pick(EXCEL)).released;
    expect(upload).toMatchObject({ phase: 'checked', rejection: { name: 'january-prices.xlsx' }, raw: { name: 'january-prices.csv' } });
  });

  test('changes no price before the import ends, and starts one import on a double click', () => {
    const target = { productId: 'PRD-1001', skuId: 'SKU-2002' };
    const ready = walkTo('Import them');
    const started = play(ready, inRelease({ type: 'dialog', dialog: 'import' }), inRelease({ type: 'start-import' }), inRelease({ type: 'start-import' }));
    expect(started.released.imports).toHaveLength(6);
    expect(priceOf(started.released.catalog, target)).toBe(5500);
    expect(undoState(myImport(started.released)!, started.released.imports, started.released.now).reason).toBe('Available when this import finishes.');
    const older = started.released.imports.find(({ fileName }) => fileName === 'winter-menu-refresh.csv')!;
    expect(undoState(older, started.released.imports, started.released.now).reason).toBe('Available when january-prices.csv finishes.');
    const done = settle(started);
    expect(priceOf(done.released.catalog, target)).toBe(5800);
    expect(myImport(done.released)).toMatchObject({ status: expected.step3Import.status, processed: 39 });
  });

  test('refuses a second import while one runs', () => {
    const running = play(walkTo('Import them'), inRelease({ type: 'start-import' }));
    const second = settleUpload(play(running, inRelease({ type: 'tab', tab: 'import' }), pick(CORRECTED)));
    const blocked = play(second, inRelease({ type: 'start-import' }));
    expect(blocked.released.toast?.text).toContain('already in progress for this organization');
    expect(blocked.released.imports).toHaveLength(6);
  });

  test('an older import can be undone until the example limit', () => {
    const { imports, now } = start.released;
    expect(imports.map((record) => undoState(record, imports, now))).toEqual([
      {}, { isHidden: true }, {}, { reason: "Nothing to undo: this import didn't change any prices." }, { reason: 'Undo is available for 14 days after an import finishes.' },
    ]);
  });
});

function settleUpload(demo: Demo): Demo {
  const { upload } = demo.released;
  if (upload.phase === 'ready') return settleUpload(play(demo, inRelease({ type: 'validate' })));
  return upload.phase === 'checked' ? demo : settleUpload(play(demo, inRelease({ type: 'tick' })));
}

describe('the whole walk with the button', () => {
  test('goes from the first idea to an undone import', () => {
    const end = walkTo('Start over');
    const record = myImport(end.released)!;
    expect(record.details).toBe(expected.step6AfterUndo.statusMessage);
    expect(end.released.toast).toBeUndefined();
    expect(reduce(end, guideFor(end).next!.step)).toEqual(newDemo());
  });

  test('counts the row that changed in part apart from the one that failed', () => {
    expect(guideFor(walkTo('Open Price Changes')).text).toBe('37 rows worked. One failed, and one worked only in part. What changed?');
  });

  test('never says that the visitor’s file went to a server', () => {
    const sent = play(newDemo(), show('released'), pick(SAMPLE), inRelease({ type: 'tick' }), inRelease({ type: 'validate' }));
    expect(guideFor(sent).text).toBe('The real page’s server checks every row. Here, your browser does.');
    expect(guideFor(settle(sent)).next!.label).toBe('Open the spreadsheet');
    const refused = settle(play(newDemo(), show('released'), pick(EXCEL)));
    expect(guideFor(refused).text).toBe('Your browser refused that file, and the page says why.');
    expect(guideFor(play(newDemo(), show('december'), pick(SAMPLE))).text).toBe('The page says it’s uploaded. Did it work? It won’t say. History will.');
  });

  test('an undo on the same day puts every price back', () => {
    const imported = walkTo('Skip to the next day');
    const undone = settle(play(imported, inRelease({ type: 'view', view: 'undo' }), inRelease({ type: 'start-undo' })));
    expect(undone.released.catalog).toEqual(newDemo().released.catalog);
    expect(undone.released.toast?.text).toBe(expected.withoutLaterEdits.toast);
    expect(guideFor(undone).text).toBe('25 prices went back.');
  });

  test('says what the undo left alone', () => {
    const review = walkTo('Undo it');
    expect(guideFor(review).text).toContain('22 prices go back. 3 stay');
    const undone = settle(play(review, inRelease({ type: 'start-undo' })));
    expect(guideFor(undone).text).toBe('22 prices went back. Two were changed by hand, and one had a price tier that’s off now, so those stayed.');
  });
});

describe('the spreadsheet', () => {
  const sample = readPriceFile(SAMPLE);
  test('turns 7 failing rows into 4 mistakes in plain words', () => {
    const problems = checkRows(sample, stores);
    expect(countMistakes(problems)).toBe(4);
    expect(mistakesIn(problems, sample).map(({ where, what }) => `${where}: ${what}`)).toEqual([
      'Rows 5, 6 and 7: One product, two price tiers. Give every row the same one.',
      'Row 8: Take out the dollar sign.',
      'Rows 13 and 21: The same size is in the file twice. Delete one row.',
      'Row 17: Two decimals at most.',
    ]);
  });

  test('a mistake keeps its name when a row above it goes away', () => {
    const before = mistakesIn(checkRows(sample, stores), sample).map(({ id }) => id);
    const shorter = { ...sample, rows: sample.rows.filter((_, at) => at !== 12) };
    const after = mistakesIn(checkRows(shorter, stores), shorter).map(({ id }) => id);
    expect(after).toEqual(before.filter((id) => id !== 'SKU-2013'));
  });
});

test('times read the same in every time zone', () => {
  const time = Date.UTC(2026, 9, 6, 17, 32, 9);
  expect(showTime(time)).toBe('Tue, Oct 6, 5:32 PM');
  expect(showUpdated(time)).toBe('10/06/2026, 05:32:09 PM');
});
