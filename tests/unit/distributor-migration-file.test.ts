import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { checkRows } from '../../src/demos/distributor-migration/logic/check-rows';
import { TEMPLATE_COLUMNS, columnOf, exampleRow } from '../../src/demos/distributor-migration/logic/columns';
import { parseCsv, toCsv } from '../../src/demos/distributor-migration/logic/csv';
import { readDate } from '../../src/demos/distributor-migration/logic/dates';
import { exportStore } from '../../src/demos/distributor-migration/logic/export-store';
import { loadCsv, loadFile } from '../../src/demos/distributor-migration/logic/load-file';
import { cleanValue, reviewRows, setCell } from '../../src/demos/distributor-migration/logic/review';
import { TODAY, addTerm, editDistributor, freshStores } from '../../src/demos/distributor-migration/logic/stores';
import { commonTerm, findTerms, sharedTerms } from '../../src/demos/distributor-migration/logic/terms';
import type { ColumnKey, Row } from '../../src/demos/distributor-migration/logic/types';
import { readWorkbook } from '../../src/demos/distributor-migration/logic/xlsx-read';
import { templateWorkbook } from '../../src/demos/distributor-migration/logic/xlsx-write';

const HEADERS = TEMPLATE_COLUMNS.map(({ header }) => header);
const ONLY_EXAMPLE = 'The file only has the example row. Replace it with your distributors, then upload it again.';

test('rejects values beyond the last column instead of truncating the supplier', () => {
  const row = HEADERS.map(() => '');
  row[row.length - 1] = 'Lantern';
  const result = loadCsv(toCsv([HEADERS, [...row, 'Annex']]));
  expect(result.rows).toEqual([]);
  expect(result.problems).toEqual(['Row 2 has more values than column headings. Check for an extra comma.']);
  expect(loadCsv(toCsv([HEADERS, [...row, '']])).problems).toEqual([]);
});

function rowsOf(...changes: Partial<Record<ColumnKey, string>>[]): Row[] {
  const lines = changes.map((change, index) => TEMPLATE_COLUMNS.map(({ key }) => change[key] ?? { name: `Supplier ${index}`, term: 'Net 30' }[key as string] ?? ''));
  const { rows } = loadCsv(toCsv([HEADERS, ...lines]));
  return rows.map((row, index) => (changes[index]!.id ? setCell(rows, row.line, 'id', changes[index]!.id)[index]! : row));
}
const errorOf = (change: Partial<Record<ColumnKey, string>>) => checkRows(rowsOf(change)).map(({ key, text }) => [key, text]);
const store = (index: number) => freshStores()[index]!;

describe('CSV', () => {
  test('keeps commas, quotes, and line ends inside a cell', () => {
    const lines = [['a', 'b "c", d'], ['line 1\nline 2', '']];
    expect(parseCsv(toCsv(lines))).toEqual({ rows: lines });
    expect(parseCsv('\uFEFFa,b\r\n1,2')).toEqual({ rows: [['a', 'b'], ['1', '2']] });
    expect(parseCsv('a,"b"\r1,2\r'), 'old Mac line ends').toEqual({ rows: [['a', 'b'], ['1', '2']] });
  });

  test('a cell that starts like a formula is written as text, and reads back as it was', () => {
    const cells = ['=1+1', '+5550101', '-2', '@SUM(A1)', '\tx', '\rx', 'plain', "it's"];
    const csv = toCsv([cells]);
    expect(csv).toBe(`'=1+1,'+5550101,'-2,'@SUM(A1),'\tx,"'\rx",plain,it's\n`);
    expect(toCsv([cells], true).split(',')[0]).toBe(`"'=1+1"`);
    expect(parseCsv(csv)).toEqual({ rows: [cells] });
  });
});

describe('dates', () => {
  test.each([
    ['2028-02-29', false, { iso: '2028-02-29' }],
    ['2027-02-29', false, { problem: 'calendar' }],
    ['3/31/28', true, { iso: '2028-03-31' }],
    ['10/31/2027', false, { iso: '2027-10-31' }],
    ['29/1/28', false, { problem: 'day-first' }],
    ['5/3/28', false, { iso: '2028-05-03' }],
    ['5/3/28', true, { problem: 'ambiguous' }],
    ['5/5/28', true, { iso: '2028-05-05' }],
    ['13/32/28', false, { problem: 'calendar' }],
    ['soon', false, { problem: 'calendar' }],
  ])('%s, strict: %s', (text, isStrict, result) => {
    expect(readDate(text, isStrict)).toEqual(result);
  });

  test('one day-first date stops every guess in the file', () => {
    const dates = (...values: string[]) => rowsOf(...values.map((date1) => ({ number1: 'A', date1 }))).map(({ values: { date1 } }) => date1);
    expect(dates('5/3/28', '3/31/28')).toEqual(['2028-05-03', '2028-03-31']);
    expect(dates('5/3/28', '3/31/28', '29/1/28')).toEqual(['5/3/28', '2028-03-31', '29/1/28']);
  });

  test('a typed date changes when the visitor leaves the cell, unless it is unclear', () => {
    expect(cleanValue('date1', ' 3/25/28 ')).toBe('2028-03-25');
    expect(cleanValue('date1', '3/5/28')).toBe('3/5/28');
    expect(cleanValue('name', '3/25/28')).toBe('3/25/28');
  });
});

describe('the rules of each column', () => {
  test.each<[string, Partial<Record<ColumnKey, string>>, [ColumnKey, string]]>([
    ['no term', { term: ' ' }, ['term', 'Use a nonblank store payment-term label of 255 characters or fewer.']],
    ['a short phone', { phone: '555-01' }, ['phone', 'Use a valid phone number or leave blank.']],
    ['letters in a phone', { phone: '555 CALL NOW 12' }, ['phone', 'Use a valid phone number or leave blank.']],
    ['half a day', { lead: '1.5' }, ['lead', 'Use a whole number of at least 1 or leave blank.']],
    ['a lead time that a number can’t hold', { lead: '9007199254740993' }, ['lead', 'Use a smaller whole number or leave blank.']],
    ['a lead time of 309 digits', { lead: '9'.repeat(309) }, ['lead', 'Use a smaller whole number or leave blank.']],
    ['a day that says maybe', { mon: 'Maybe' }, ['mon', 'Use Yes, No, or leave blank.']],
    ['another method', { method: 'Card' }, ['method', 'Use Cash, Check, ACH, Wire, or leave blank.']],
    ['another license type', { type1: 'Retail', number1: 'A', date1: '2028-01-01' }, ['type1', 'Use a supported license type or leave blank.']],
    ['a date alone', { date1: '2028-01-01' }, ['number1', 'License number is required when an expiration date is provided.']],
    ['a license type alone', { type2: 'Adult' }, ['number2', 'Use a nonblank license number or leave the slot empty.']],
    ['the same license twice', { number1: 'a-1', date1: '2028-01-01', number2: 'A-1', date2: '2028-01-01' }, ['number2', 'Normalized license number duplicates license slot 1.']],
    ['an unclear date', { number1: 'A', date1: '31/12/27', number2: 'B', date2: '5/3/28' }, ['date2', 'Ambiguous date "5/3/28": the month-first and day-first readings differ. Use YYYY-MM-DD.']],
    ['a long name', { name: 'x'.repeat(256) }, ['name', 'Must be 255 characters or fewer.']],
    ['the example, changed', { name: 'DISTRIBUTOR_IMPORT_EXAMPLE' }, ['name', 'The reserved example name cannot be imported after the example row is modified.']],
    ['a broken ID', { id: '12' }, ['id', 'Distributor ID must be a UUID.']],
  ])('%s', (_name, change, error) => {
    expect(errorOf(change)).toContainEqual(error);
  });

  test('blank cells are fine, except the name and the term', () => {
    expect(errorOf({})).toEqual([]);
    expect(checkRows(rowsOf({ name: ' ', dba: 'Only this' })).map(({ text }) => text)).toEqual(['Distributor Name is required.']);
  });
});

describe('loading a file', () => {
  test('says which headers are wrong', () => {
    const headers = HEADERS.map((header) => (header === 'Distributor Email' ? 'E-mail' : header));
    expect(loadCsv(toCsv([[...headers, 'Distributor Name']])).problems).toEqual(['Unknown header: E-mail', 'Missing header: Distributor Email', 'Duplicate header: Distributor Name']);
  });

  test('the order of the headers does not matter', () => {
    const [name, ...others] = HEADERS;
    const { rows } = loadCsv(toCsv([[...others, name!], [...others.map((header) => (header.includes('Payment Term') ? 'COD' : '')), 'Last Column']]));
    expect(rows[0]!.values).toMatchObject({ name: 'Last Column', term: 'COD' });
  });

  test('the untouched example row leaves by itself', () => {
    const { rows, isExampleRemoved, problems } = loadCsv(toCsv([HEADERS, exampleRow(), HEADERS.map((header) => (header.includes('Payment Term') ? 'COD' : 'Lantern'))]));
    expect({ names: rows.map(({ values }) => values.name), isExampleRemoved, problems }).toEqual({ names: ['Lantern'], isExampleRemoved: true, problems: [] });
  });

  test.each([
    ['only the example row', toCsv([HEADERS, exampleRow()]), ONLY_EXAMPLE],
    ['only the headers', toCsv([HEADERS]), 'The file has no distributors. Add one below the column headings, then upload it again.'],
    ['nothing at all', '', 'The file is empty.'],
    ['only blank lines', '\n,,\n', 'The file is empty.'],
  ])('a file with %s has a problem', (_, text, problem) => {
    expect(loadCsv(text)).toEqual({ rows: [], isExampleRemoved: false, problems: [problem] });
  });

  test('a quote in the middle of a cell is part of its text, so bare inch marks keep two suppliers apart', () => {
    const line = (name: string, dba: string) => HEADERS.map((header) => ({ 'Distributor Name': name, 'Distributor DBA': dba, 'Distributor Default Payment Term': 'COD' })[header] ?? '').join(',');
    const text = [HEADERS.join(','), line('A', '6" pipes'), line('B', '8"'), line('Bob "The Pipe" Smith', ' "x, y"')].join('\n');
    const { rows, problems } = loadCsv(text);
    expect(problems).toEqual([]);
    expect(rows.map(({ values: { name, dba } }) => [name, dba])).toEqual([['A', '6" pipes'], ['B', '8"'], ['Bob "The Pipe" Smith', 'x, y']]);
  });

  test('refuses a quote that is never closed, and names the row where it starts', () => {
    const [name, dba, term] = ['Distributor Name', 'Distributor DBA', 'Distributor Default Payment Term'];
    const head = [name, term, ...HEADERS.filter((header) => ![name, dba, term].includes(header)), dba].join(',');
    const row = (supplier: string, last: string) => `${supplier},Net 30,${','.repeat(HEADERS.length - 3)}${last}\n`;
    const problem = 'Row 2 has a quotation mark that is never closed properly. Fix that row, then upload the file again.';
    expect(loadCsv(`${head}\n${row('A', '"one"')}${row('B', 'two')}`)).toMatchObject({ problems: [], rows: [{ line: 2 }, { line: 3 }] });
    expect(loadCsv(`${head}\n${row('A', '"one')}${row('B', 'two')}`)).toEqual({ rows: [], isExampleRemoved: false, problems: [problem] });
    expect(loadCsv(`${head}\n${row('A', '"one')}${row('B', '"two"')}`).problems).toEqual([problem]);
  });

  test('another kind of file is refused', async () => {
    expect((await loadFile(new File(['x'], 'suppliers.txt'))).problems).toEqual(['Unsupported file type. Use CSV or XLSX.']);
  });

  test('a workbook that is only named like one is refused, and does not break the page', async () => {
    const { problems } = await loadFile(new File(['not a zip'], 'suppliers.xlsx'));
    expect(problems).toHaveLength(1);
  });
});

function datedWorkbook(setting: string, serial: number): ArrayBuffer {
  let text = Array.from(templateWorkbook(), (byte) => String.fromCharCode(byte)).join('');
  const swap = (from: RegExp, to: string) => {
    const [old] = from.exec(text)!;
    expect(to.length).toBeLessThanOrEqual(old.length);
    text = text.replace(old, to.padEnd(old.length));
  };
  swap(/<xf numFmtId="49" applyNumberFormat="1"\/><\/cellXfs>/, '<xf numFmtId="14"/></cellXfs>');
  swap(/<sheets><sheet name="Instructions".*?<\/sheets>/, `${setting}<sheets><sheet name="Distributors" r:id="rId2"/></sheets>`);
  swap(/<sheetViews><sheetView workbookViewId.*?<\/worksheet>/, `<sheetData><c r="A1" s="4"><v>${serial}</v></c></sheetData></worksheet>`);
  return Uint8Array.from(text, (letter) => letter.charCodeAt(0)).buffer;
}

describe('the Excel template', () => {
  test('comes back as the same rows, with its example removed', async () => {
    const bytes = templateWorkbook();
    const { lines, problems } = await readWorkbook(bytes.buffer as ArrayBuffer);
    expect(problems).toEqual([]);
    expect(lines).toEqual([HEADERS, exampleRow().slice(0, exampleRow().findLastIndex(Boolean) + 1)]);
    const file = new File([bytes.buffer as ArrayBuffer], 'distributor-migration-template.xlsx');
    expect(await loadFile(file)).toEqual({ rows: [], isExampleRemoved: false, problems: [ONLY_EXAMPLE] });
  });

  test.each([
    ['', 46812],
    ['<workbookPr date1904="1"/>', 45350],
    ['<workbookPr defaultThemeVersion="1" date1904="true"/>', 45350],
    ['<workbookPr date1904="0"/>', 46812],
  ])('reads a date with the start that the workbook uses: %s', async (setting, serial) => {
    const { lines } = await readWorkbook(datedWorkbook(setting, serial));
    expect(lines).toEqual([['2028-02-29']]);
  });
});

describe('a workbook that somebody filled in', () => {
  const open = (name: string) => loadFile(new File([readFileSync(`tests/fixtures/distributor-migration/${name}`)], name));

  test('real dates and plain numbers become the text that the page expects', async () => {
    const { rows, isExampleRemoved, problems } = await open('filled-template.xlsx');
    expect({ isExampleRemoved, problems }).toEqual({ isExampleRemoved: true, problems: [] });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ line: 3, values: { name: 'Bayline & Sons', term: 'Net 30', number1: '00123', date1: '2028-03-31', lead: '3', phone: '' } });
  });

  test('a phone that Excel saved as a number is refused, because its digits can change', async () => {
    expect((await open('number-phone.xlsx')).problems).toEqual([
      'Row 3 · Distributor Phone Number: Distributor Phone Number must be stored as text so its exact digits are preserved. Invalid value: 5550100. Accepted example: 5550199',
    ]);
  });
});

describe('payment terms', () => {
  test('spelling does not matter', () => {
    expect(findTerms(['Net30', 'COD'], 'NET-30')).toEqual(['Net30']);
  });

  test('the drop-down only has what every store has', () => {
    const chosen = freshStores().slice(0, 4);
    expect(sharedTerms(chosen)).toEqual(['Net 30', 'Net 60', 'COD']);
    expect(sharedTerms(addTerm(chosen, 'store-4', 'Net 45'))).toEqual(['Net 30', 'Net 45', 'Net 60', 'COD']);
  });

  test('only common terms can be added', () => {
    expect(commonTerm('net45')).toEqual({ label: 'Net 45', meaning: 'Net 45 = payment due 45 days after invoice.' });
    expect(commonTerm('cod')).toEqual({ label: 'COD', meaning: 'COD = Cash on Delivery' });
    expect(commonTerm('Two weeks')).toBeUndefined();
  });
});

describe('what a store makes of a row', () => {
  const planOne = (change: Partial<Record<ColumnKey, string>>, at = store(0)) => reviewRows(rowsOf(change), [at], TODAY).plans[0]!;
  const texts = (notes: readonly { text: string }[]) => notes.map(({ text }) => text);

  test('blank cells never erase anything', () => {
    expect(planOne({ name: 'Quillfeather Supply Co.' }).rows[0]).toMatchObject({ action: 'unchanged', changed: [] });
  });

  test('No takes a delivery day away, and a blank keeps it', () => {
    const [row] = planOne({ name: 'Quillfeather Supply Co.', mon: 'No', fri: 'Yes' }).rows;
    expect(row!.changed).toEqual(['Delivery Days']);
    expect(row!.after.deliveryDays).toEqual(['Thursday', 'Friday']);
  });

  test('an ID wins over the name, and renames', () => {
    const plan = planOne({ id: 'hv-001', name: 'Quillfeather Goods' });
    expect(plan.rows[0]).toMatchObject({ action: 'update', changed: ['Name'], before: { id: 'hv-001' } });
    expect(texts(plan.warnings)).toEqual(['Renames "Quillfeather Supply Co." to "Quillfeather Goods".']);
  });

  test('a rename never takes a name that is in use', () => {
    const plan = planOne({ id: 'hv-001', name: 'Kettle & Finch' });
    expect(texts(plan.errors)).toEqual(['Rename target "Kettle & Finch" already belongs to distributor hv-019.']);
    expect(plan.rows).toEqual([]);
  });

  test('an ID that the store does not know falls back to the name', () => {
    expect(texts(planOne({ id: 'om-001', name: 'Kettle & Finch' }).warnings)).toEqual(['Distributor ID not found in Wrenfold - Harborview; matched "Kettle & Finch" by name.']);
    expect(texts(planOne({ id: 'om-001', name: 'Somebody New' }).warnings)).toEqual(['Distributor ID not found in Wrenfold - Harborview; creating "Somebody New".']);
  });

  test('two records with one name stop the store: the tool does not guess', () => {
    const doubled = editDistributor([store(0)], 'store-1', 'hv-002', { name: 'QUILLFEATHER Supply Co.' })[0]!;
    expect(texts(planOne({ name: 'Quillfeather Supply Co.' }, doubled).errors)).toEqual(['Ambiguous distributor match: hv-001, hv-002.']);
  });

  test('two rows that point at one record stop the store', () => {
    const rows = rowsOf({ name: 'Kettle & Finch' }, { id: 'hv-019', name: 'Kettle Finch Ltd' });
    expect(texts(reviewRows(rows, [store(0)], TODAY).plans[0]!.errors)).toEqual(['Resolves to the same distributor as row 2.']);
  });

  test('a number that the file check already calls a duplicate gets no second message', () => {
    const plan = planOne({ name: 'Quillfeather Supply Co.', number1: 'DEMO-1001', date1: '2028-06-30', number2: 'demo-1001', date2: '2029-06-30' });
    expect(texts(plan.errors)).toEqual([]);
    expect(plan.rows[0]!.licenses).toHaveLength(1);
  });

  test.each([['48213', '0048213'], ['0048213', '48213'], ['000', '0']])(
    'stops a new pair of numeric aliases (%s and %s) even when no store has that number',
    (number1, number2) => {
      const rows = rowsOf({ number1, date1: '2028-06-30', number2, date2: '2029-06-30' });
      const review = reviewRows(rows, [store(0)], TODAY);
      expect(review.isReady).toBe(false);
      expect(review.tiles.storesReady).toBe(0);
      expect(review.cells).toMatchObject([{ column: { key: 'number2' }, errors: [{ text: 'Matches license slot 1 ignoring leading zeros.' }] }]);
      expect(review.plans[0]!.rows[0]!.after.licenses.map((license) => license.number)).toEqual([number1]);
    },
  );

  test('zero padding only aliases all-digit licenses, and two distinct stored IDs stay distinct', () => {
    const pair = { number1: '48213', date1: '2028-06-30', number2: '0048213', date2: '2029-06-30' };
    const alphanumeric = planOne({ ...pair, number1: '48213X', number2: '0048213X' });
    expect(alphanumeric.errors).toEqual([]);
    expect(alphanumeric.licenseCounts.create).toBe(2);
    const first = store(0).distributors[0]!;
    const at = editDistributor([store(0)], 'store-1', first.id, { licenses: [pair.number1, pair.number2].map((number, i) => ({
      ...first.licenses[0]!, number, id: 'sample-' + i,
    })) })[0]!;
    const existing = planOne({ ...pair, name: first.name }, at);
    expect(existing.errors).toEqual([]);
    expect(existing.rows[0]!.after.licenses.map((license) => license.expirationDate)).toEqual([pair.date1, pair.date2]);
  });

  test('the Fix column shows the stored values and a date example as in Store Details', () => {
    const plan = planOne({ name: 'Quillfeather Supply Co.'.toUpperCase(), number1: 'DEMO-9000', date1: '2001-02-03', number2: 'NEW' });
    expect(plan.warnings.map((problem) => problem.fix)).toEqual(['Quillfeather Supply Co.', TODAY]);
    expect(plan.errors.map((problem) => problem.fix)).toEqual(['2027-12-31']);
  });

  test('a year that Excel moved a century keeps the stored date', () => {
    const [record] = store(0).distributors;
    const old = editDistributor([store(0)], 'store-1', 'hv-001', { licenses: [{ ...record!.licenses[0]!, expirationDate: '1999-06-30' }] })[0]!;
    const plan = planOne({ name: 'Quillfeather Supply Co.', number1: 'DEMO-1001', date1: '2099-06-30' }, old);
    expect(plan.rows[0]).toMatchObject({ action: 'unchanged' });
    expect(texts(plan.warnings)).toEqual(['Expiration date matches the stored "1999-06-30" except for the century; the stored date is kept.']);
  });
});

describe('exporting a store', () => {
  test('loads back into the same store with nothing to change', () => {
    const { csv, fileName, note } = exportStore(store(0));
    expect(fileName).toBe('wrenfold-harborview-distributor-export.csv');
    expect(note).toBe('Exported 21 distributors. Skipped 1 inactive distributor because imported distributors are active.');
    const { rows, problems } = loadCsv(csv);
    expect(problems).toEqual([]);
    const review = reviewRows(rows, [store(0)], TODAY);
    expect(review.tiles).toEqual({ valid: 21, errors: 0, warnings: 0, storesReady: 1 });
    expect(review.plans[0]!.counts).toEqual({ create: 0, update: 0, unchanged: 21 });
  });

  test('a term that the store does not list becomes a blank cell', () => {
    const odd = editDistributor([store(0)], 'store-1', 'hv-001', { paymentTerm: 'Two weeks' })[0]!;
    const { csv, note } = exportStore(odd);
    expect(loadCsv(csv).rows[0]!.values.term).toBe('');
    expect(note).toContain('1 row need fixes');
  });
});

test('every column has an example that passes its own rule', () => {
  const [row] = rowsOf(Object.fromEntries(TEMPLATE_COLUMNS.map(({ key, example }) => [key, key === 'number2' || key === 'number3' ? `${example}-${key}` : example])));
  expect(checkRows([row!])).toEqual([]);
  expect(columnOf('term').example).toBe('Net 60');
});
