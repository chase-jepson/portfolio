import { describe, expect, test } from 'vitest';
import { CATEGORIES, LISTS, ROWS, checksOf, filtered, listed, statusOf, type Filter } from '../../src/demos/winston-reports/audit/listings';
import { NO_FILTER } from '../../src/demos/winston-reports/audit/state';

const names = (filter: Partial<Filter>) => filtered({ ...NO_FILTER, ...filter }).map(({ product }) => product.name);
const row = (name: string) => ROWS.find(({ product }) => product.name === name)!;

describe('the counts', () => {
  test('69 listings: the lists behind the first screen', () => {
    expect(ROWS).toHaveLength(69);
    expect(Object.fromEntries(Object.keys(LISTS).map((list) => [list, listed(list).length]))).toEqual({ all: 69, findings: 34, priority: 10, photos: 8, text: 7, review: 6, effects: 27 });
  });

  test('the table by category', () => {
    const lists = ['all', 'findings', 'priority', 'photos', 'text', 'effects'];
    expect(Object.fromEntries(CATEGORIES.map((category) => [category, lists.map((list) => listed(list, category).length)]))).toEqual({
      Concentrates: [7, 2, 0, 1, 1, 2], Edibles: [17, 10, 4, 2, 3, 9], Flower: [22, 12, 2, 2, 2, 9], 'Pre-rolls': [10, 4, 1, 1, 0, 2], Topicals: [2, 2, 1, 0, 1, 2], Unknown: [1, 1, 1, 1, 0, 1], Vapes: [10, 3, 1, 1, 0, 2],
    });
  });

  test('the ten in-stock gaps are worth $7,550 and go from most to least', () => {
    const values = listed('priority').map(({ value }) => value!);
    expect(values.reduce((sum, value) => sum + value, 0)).toBe(7550);
    expect(values).toEqual(values.toSorted((a, b) => b - a));
  });
});

describe('a blank field has two meanings', () => {
  test('an empty description is a finding, and one that nobody could read is not', () => {
    expect([row('Winter Hand Salve').description, row('Root Cellar Cola').description]).toEqual(['', null]);
    expect(row('Winter Hand Salve').findings).toEqual(['missing-description', 'missing-effects']);
    expect(row('Root Cellar Cola').findings).toEqual([]);
  });

  test('the status and the number of checks follow', () => {
    expect(['Winter Hand Salve', 'House Mints', 'Gravel Fox', 'Root Cellar Cola'].map((name) => [statusOf(row(name)), checksOf(row(name))])).toEqual([
      ['Findings identified', 5], ['Effect-tag enrichment only', 5], ['No gaps found in checked fields', 5], ['Not fully assessed', 3],
    ]);
  });

  test('the same words under two brands are a finding on both', () => {
    const twins = ROWS.filter(({ findings }) => findings.includes('duplicate-description'));
    expect(twins).toHaveLength(2);
    expect(new Set(twins.map(({ product }) => product.brand)).size).toBe(2);
  });
});

describe('the filters', () => {
  test.each<[Partial<Filter>, number]>([
    [{}, 34], [{ isAll: true }, 69], [{ tab: 'details' }, 1], [{ tab: 'attributes' }, 27], [{ tab: 'descriptions' }, 13], [{ tab: 'images' }, 8],
    [{ finding: 'priority' }, 10], [{ finding: 'gaps' }, 13], [{ finding: 'missing-price' }, 0], [{ isAll: true, stock: 'out' }, 4], [{ isAll: true, stock: 'unknown' }, 1], [{ search: 'thimbleroot' }, 7],
  ])('%o leaves %i listings', (filter, count) => expect(names(filter)).toHaveLength(count));

  test('priorities first: in-stock gaps, other findings, effect tags only, then the rest', () => {
    const order = names({ isAll: true });
    expect([order[0], order[9], order[10], order[16], order[19], order[34], order.at(-1)]).toEqual([
      'House Ounce Day', 'Ginger Chews', 'Porch Light', 'House Badder', 'House Eighth No. 3', 'Gravel Fox', 'Velvet Anchor',
    ]);
  });

  test('most on hand puts an unknown count last', () => {
    const order = names({ isAll: true, sort: 'on-hand' });
    expect([order[0], order.at(-1)]).toEqual(['House Joint Day', 'House Wax']);
  });
});
