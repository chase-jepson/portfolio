import { describe, expect, test } from 'vitest';
import { WORK_GROUPS } from '../../src/data/work-groups';
import { byPlace, countLabel, groupWork } from '../../src/lib/work';

const entry = (id: string, order: number, group?: (typeof WORK_GROUPS)[number]) => ({ id, data: { order, group } });

describe('byPlace', () => {
  test('sorts work by group first, so the numbers run down the All work page without a jump', () => {
    const entries = [
      entry('late-data', 5, 'data'),
      entry('ai', 1, 'development'),
      entry('early-data', 2, 'data'),
      entry('retail', 90, 'retail-product'),
    ];
    expect(entries.toSorted(byPlace).map(({ id }) => id)).toEqual(['retail', 'early-data', 'late-data', 'ai']);
  });

  test('sorts personal projects, which have no group, by their order alone', () => {
    const entries = [entry('third', 3), entry('first', 1), entry('second', 2)];
    expect(entries.toSorted(byPlace).map(({ id }) => id)).toEqual(['first', 'second', 'third']);
  });
});

describe('groupWork', () => {
  test('keeps the groups in their own order and leaves out an empty one', () => {
    const rows = [entry('ai', 1, 'development'), entry('b', 2, 'retail-product'), entry('c', 3, 'retail-product')];
    const groups = groupWork(rows);
    expect(groups.map(({ id, rows }) => [id, rows.map((row) => row.id)])).toEqual([
      ['retail-product', ['b', 'c']],
      ['development', ['ai']],
    ]);
    expect(groupWork([])).toEqual([]);
  });

  test('gives every group a plain name of its own', () => {
    const names = groupWork(WORK_GROUPS.map((group, i) => entry(group, i, group))).map(({ name }) => name);
    expect(new Set(names).size).toBe(WORK_GROUPS.length);
    for (const name of names) expect(name).toMatch(/^[A-Z][A-Za-z ]+$/);
  });
});

test('countLabel says one demo, and more demos', () => {
  expect([1, 2, 8].map(countLabel)).toEqual(['1 demo', '2 demos', '8 demos']);
});
