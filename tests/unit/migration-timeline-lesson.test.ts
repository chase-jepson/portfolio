import { DatabaseSync } from 'node:sqlite';
import { describe, expect, test } from 'vitest';
import { BLANK, exercises, SQL_WORD } from '../../src/demos/migration-timeline/lesson/exercises';
import { products } from '../../src/demos/migration-timeline/lesson/tables';
import {
  blankError, extraRows, flowFor, lineText, matchesStep, missingNames, queryLines, queryText, rightOption, splitLead,
  stageOf, tokens,
} from '../../src/demos/migration-timeline/lesson/lesson';
import type { Table } from '../../src/demos/migration-timeline/lesson/types';
import expected from '../fixtures/migration-timeline/lesson-expected.json';

const db = new DatabaseSync(':memory:');
db.exec(`
  create table products (product_id integer, product_name text, brand_id integer, category text, size text, status text, deleted_on text);
  create table brands (brand_id integer, brand_name text);
  create table west_store_brands (brand_name text);
  create table east_store_brands (brand_name text);
  insert into brands values (1, 'Marrowby Farm'), (2, 'Brindlewick'), (3, 'Tansy & Tock'), (4, 'Pocket Comet');
  insert into west_store_brands values ('Marrowby Farm'), ('Brindlewick'), ('Pocket Comet');
  insert into east_store_brands values ('Marrowby Farm'), ('Tansy & Tock'), ('Pocket Comet');
`);
const insert = db.prepare('insert into products values (?, ?, ?, ?, ?, ?, ?)');
for (const row of products.rows) insert.run(...row);

function run(sql: string): Table {
  const statement = db.prepare(sql);
  const columns = statement.columns().map(({ name }) => name);
  return { columns, rows: statement.all().map((row) => columns.map((column) => row[column] as Table['rows'][0][0])) };
}
const count = (sql: string) => run(`select count(*) as n from (${sql})`).rows[0]![0];
const exercise = (id: number) => exercises.find((item) => item.id === id)!;
const option = (id: number, label: string) => exercise(id).options.find((item) => item.label === label)!;

const cases = exercises.flatMap((item) => item.options.map((choice) => ({ item, choice, name: `${item.id}: ${choice.label}` })));

describe('every answer, right and wrong', () => {
  test.each(cases)('$name gives the result that the demo shows', ({ item, choice }) => {
    expect(choice.result).toEqual(run(queryText(item, choice)));
  });

  test('the queries and results are the ones in the lesson file', () => {
    const flat = (sql: string) => sql.replaceAll(/\s+/g, ' ');
    const own = exercises.map((item) => ({
      id: item.id,
      right: { sql: flat(queryText(item, rightOption(item))), result: rightOption(item).result },
      wrong: item.options.filter(({ isRight }) => !isRight)
        .map((choice) => ({ sql: flat(queryText(item, choice)), feedback: choice.feedback, result: choice.result }))
        .toSorted((a, b) => a.sql.localeCompare(b.sql)),
    }));
    const theirs = expected.map((item) => ({
      ...item,
      right: { ...item.right, sql: flat(item.right.sql) },
      wrong: item.wrong.map((mistake) => ({ ...mistake, sql: flat(mistake.sql) })).toSorted((a, b) => a.sql.localeCompare(b.sql)),
    }));
    expect(own).toEqual(theirs);
  });

  test('each exercise has one right answer', () => {
    for (const { options } of exercises) expect(options.filter(({ isRight }) => isRight)).toHaveLength(1);
  });
});

describe('the flow beside the query', () => {
  test('the last step counts the rows of the result, for every answer', () => {
    for (const { item, choice, name } of cases) {
      expect(flowFor(item, choice).at(-1)!.rows, name).toBe(choice.result.rows.length);
    }
  });

  test('the counts in the middle are real too', () => {
    const active = "select * from products where status = 'active'";
    const joined = (join: string) => `select * from products p ${join} brands b on b.brand_id = p.brand_id`;
    const both = 'select * from west_store_brands union all select * from east_store_brands';
    const sale = `select b.brand_name from (${active} and deleted_on is null) f join brands b on b.brand_id = f.brand_id`;
    const rows = (id: number, label: string) => flowFor(exercise(id), option(id, label)).map((step) => step.rows);
    expect(rows(2, 'is null')[1]).toBe(count(`${active} and deleted_on is null`));
    expect(rows(2, 'no second rule')[1]).toBe(count(active));
    expect(rows(4, 'join')[2]).toBe(count(joined('join')));
    expect(rows(4, 'left join')[2]).toBe(count(joined('left join')));
    expect(rows(5, 'union').slice(2)).toEqual([count(both), 4, 4]);
    expect(rows(6, 'select distinct')).toEqual([8, 5, 4, count(sale), 3, 3]);
  });

  test('a plain join takes the count from 8 to 6', () => {
    expect(flowFor(exercise(4), null).map((step) => step.rows)).toEqual([8, 4, 8, 8]);
    expect(flowFor(exercise(4), option(4, 'join')).map((step) => step.rows)).toEqual([8, 4, 6, 6]);
  });

  test('every step points at lines of the query, before and after the blank is filled', () => {
    for (const item of exercises) {
      for (const choice of [null, ...item.options]) {
        const lines = queryLines(item, choice).map(lineText);
        flowFor(item, choice).filter((step) => !step.off).forEach((step) => {
          expect(lines.some((line) => matchesStep(line, step)), `${item.id} ${choice?.label}: ${step.name}`).toBe(true);
        });
      }
    }
  });

  test('after a run, the card names the word that this query uses for the step', () => {
    for (const { item, choice, name } of cases) {
      const lines = queryLines(item, choice).map(lineText);
      for (const step of flowFor(item, choice).filter(({ off, kind }) => !off && kind !== 'source')) {
        const words = lines.filter((line) => matchesStep(line, step)).flatMap(tokens).filter(({ kind }) => kind === 'word');
        expect(words.map(({ text }) => text), `${name}, ${step.name}`).toContain(step.word ?? SQL_WORD[step.kind]);
      }
    }
    const word = (label: string) => flowFor(exercise(4), option(4, label))[2]!.word;
    expect([word('join'), word('left join')]).toEqual(['join', 'left join']);
  });

  test('before a run, the card never gives the answer away', () => {
    for (const item of exercises) {
      const answers = item.options.map(({ sql }) => sql.trim());
      for (const step of flowFor(item, null)) expect(answers, `${item.id}: ${step.name}`).not.toContain(step.word ?? SQL_WORD[step.kind]);
    }
    expect(flowFor(exercise(4), null)[2]!.word).toBe(BLANK);
  });

  test('counts arrive from left to right', () => {
    expect(stageOf(exercise(6).steps)).toEqual([0, 1, 0, 2, 3, 4]);
  });

  test('the seven pairs are the ones from the course', () => {
    expect(Object.values(SQL_WORD).toSorted()).toEqual(['case', 'distinct', 'join', 'order by', 'select', 'union', 'where']);
  });
});

describe('what the visitor learns from a wrong answer', () => {
  test('a plain join loses the two products without a brand', () => {
    const item = exercise(4);
    expect(missingNames(option(4, 'join').result, rightOption(item).result)).toEqual(['House Lighter', 'Canvas Tote']);
    expect(extraRows(option(4, 'join').result, rightOption(item).result)).toEqual([]);
  });

  test('rows that should not be there are marked: the deleted product, the wrong flags, the repeats', () => {
    const marked = (id: number, label: string) => extraRows(option(id, label).result, rightOption(exercise(id)).result);
    expect(marked(2, 'no second rule')).toEqual([4]);
    expect(marked(3, 'brand_id = null')).toEqual([4, 7]);
    expect(marked(5, 'union all')).toEqual([2, 4]);
    expect(marked(6, 'select')).toEqual([1]);
    expect(marked(1, '*')).toEqual([]);
  });

  test('a right answer has nothing missing and nothing extra', () => {
    for (const item of exercises) {
      const { result } = rightOption(item);
      expect([missingNames(result, result), extraRows(result, result)]).toEqual([[], []]);
    }
  });

  test('the empty blank fails loudly, on its own line', () => {
    expect(blankError(exercise(4))).toBe("SQL compilation error:\nsyntax error line 5 at position 0 unexpected '____'.");
    expect(blankError(exercise(6))).toContain('line 7 at position 7');
  });

  test('the first sentence is the news', () => {
    expect(splitLead(option(4, 'join').feedback)[0]).toBe('Two products vanished without an error.');
    expect(splitLead('One sentence.')).toEqual(['One sentence.', '']);
  });
});

describe('the query on screen', () => {
  test('lines and colors never change the text', () => {
    for (const { item, choice, name } of cases) {
      const sql = queryText(item, choice);
      expect(queryLines(item, choice).map(lineText).join('\n'), name).toBe(sql);
      expect(tokens(sql).map(({ text }) => text).join(''), name).toBe(sql);
    }
  });

  test('SQL words and text values get their own color', () => {
    expect(tokens("  and status = 'active'")).toEqual([
      { text: '  ', kind: 'plain' }, { text: 'and', kind: 'word' }, { text: ' status = ', kind: 'plain' },
      { text: "'active'", kind: 'string' },
    ]);
    expect(tokens('deleted_on').map(({ kind }) => kind)).toEqual(['plain']);
  });
});
