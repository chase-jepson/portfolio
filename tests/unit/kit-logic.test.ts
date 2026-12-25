import { describe, expect, test } from 'vitest';
import { movedIndex, typedIndex } from '../../src/demos/kit/logic/keys';
import { pageNumbers, pageOf } from '../../src/demos/kit/logic/pages';
import { placeBelow } from '../../src/demos/kit/logic/place';
import { nextSort, sortRows } from '../../src/demos/kit/logic/sort';

describe('pageNumbers', () => {
  test.each([
    [16, 1, [1, 2, 3, 4, 5, 'gap', 16]],
    [16, 4, [1, 2, 3, 4, 5, 'gap', 16]],
    [16, 8, [1, 'gap', 7, 8, 9, 'gap', 16]],
    [16, 14, [1, 'gap', 12, 13, 14, 15, 16]],
    [16, 16, [1, 'gap', 12, 13, 14, 15, 16]],
    [7, 4, [1, 2, 3, 4, 5, 6, 7]],
    [3, 2, [1, 2, 3]],
    [1, 1, [1]],
    [0, 1, [1]],
  ])('of %i pages, on page %i', (count, page, expected) => {
    expect(pageNumbers(count, page)).toEqual(expected);
  });
});

describe('pageOf', () => {
  const rows = [1, 2, 3, 4, 5];

  test('cuts out one page', () => {
    expect(pageOf(rows, 2, 2)).toEqual({ rows: [3, 4], page: 2, count: 3 });
  });

  test('goes back to the last page when a filter leaves fewer', () => {
    expect(pageOf(rows, 9, 2)).toEqual({ rows: [5], page: 3, count: 3 });
  });

  test('has one empty page when there is nothing', () => {
    expect(pageOf([], 3, 20)).toEqual({ rows: [], page: 1, count: 1 });
  });
});

describe('sortRows', () => {
  const rows = [
    { name: 'Tidewhistle 10', price: 9 },
    { name: 'ember Acre', price: undefined },
    { name: 'Tidewhistle 2', price: 45 },
    { name: 'Little Comet', price: 9 },
  ];
  const names = (sorted: typeof rows) => sorted.map((row) => row.name);

  test('sorts text without looking at capitals, and numbers inside text by size', () => {
    expect(names(sortRows(rows, (row) => row.name, 'ascending'))).toEqual(['ember Acre', 'Little Comet', 'Tidewhistle 2', 'Tidewhistle 10']);
  });

  test('keeps equal rows in their order, and empty values at the end both ways', () => {
    expect(names(sortRows(rows, (row) => row.price, 'ascending'))).toEqual(['Tidewhistle 10', 'Little Comet', 'Tidewhistle 2', 'ember Acre']);
    expect(names(sortRows(rows, (row) => row.price, 'descending'))).toEqual(['Tidewhistle 2', 'Tidewhistle 10', 'Little Comet', 'ember Acre']);
  });

  test('leaves the given rows alone', () => {
    const before = structuredClone(rows);
    sortRows(rows, (row) => row.name, 'descending');
    expect(rows).toEqual(before);
  });
});

test('a click on the sorted column turns it around, and on another column starts from A', () => {
  expect(nextSort({ key: 'brand', direction: 'ascending' }, 'brand')).toEqual({ key: 'brand', direction: 'descending' });
  expect(nextSort({ key: 'brand', direction: 'descending' }, 'brand')).toEqual({ key: 'brand', direction: 'ascending' });
  expect(nextSort({ key: 'brand', direction: 'descending' }, 'price')).toEqual({ key: 'price', direction: 'ascending' });
  expect(nextSort(undefined, 'price')).toEqual({ key: 'price', direction: 'ascending' });
});

describe('keys in a list', () => {
  test.each([
    ['ArrowDown', 0, 1],
    ['ArrowDown', 2, 0],
    ['ArrowUp', 0, 2],
    ['ArrowRight', 1, 2],
    ['ArrowLeft', 0, 2],
    ['Home', 2, 0],
    ['End', 0, 2],
    ['ArrowDown', -1, 0],
    ['ArrowUp', -1, 2],
    ['a', 1, undefined],
  ])('%s from %i goes to %s', (key, from, to) => {
    expect(movedIndex(key, from, 3)).toBe(to);
  });

  test('an empty list has nowhere to go', () => {
    expect(movedIndex('ArrowDown', -1, 0)).toBeUndefined();
  });

  test('a letter goes to the next entry that starts with it', () => {
    const labels = ['Edit', 'Reassign', 'Deactivate', 'Remove'];
    expect(typedIndex('r', 0, labels)).toBe(1);
    expect(typedIndex('R', 1, labels)).toBe(3);
    expect(typedIndex('r', 3, labels)).toBe(1);
    expect(typedIndex('x', 0, labels)).toBeUndefined();
  });
});

describe('placeBelow', () => {
  const view = { width: 400, height: 600 };
  const size = { width: 160, height: 136 };

  test('opens 4 px under the button, from its left edge, as the real menu does', () => {
    expect(placeBelow({ left: 185, top: 373, bottom: 401 }, size, view)).toEqual({ left: 185, top: 405, maxHeight: 187 });
  });

  test('moves left when it would leave the screen', () => {
    expect(placeBelow({ left: 380, top: 100, bottom: 128 }, size, view).left).toBe(232);
  });

  test('opens above when there is no room below and more above', () => {
    expect(placeBelow({ left: 20, top: 540, bottom: 568 }, size, view)).toEqual({ left: 20, top: 400, maxHeight: 528 });
  });

  test('stays below, and scrolls, when there is even less room above', () => {
    expect(placeBelow({ left: 20, top: 60, bottom: 88 }, { width: 160, height: 900 }, view)).toEqual({ left: 20, top: 92, maxHeight: 500 });
  });
});
