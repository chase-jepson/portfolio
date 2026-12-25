import { expect, test } from 'vitest';
import { PRODUCTS } from '../../src/demos/migration-rules/data/data';
import { isRight } from '../../src/demos/migration-rules/logic/score';
import { outcomesOf, reduce, START } from '../../src/demos/migration-rules/logic/state';
import { readNumber } from '../../src/demos/migration-rules/ui/NumberCell';

const BALM = PRODUCTS[17]!;
const balmWith = (price: number) => outcomesOf(reduce(START, { type: 'edit-row', id: BALM.id, edit: { price } })).find(({ product }) => product === BALM)!;

test('a price is stored in cents, so the cell and the answer key read the same number', () => {
  expect(BALM.correct!.price).toBe(24);
  expect(readNumber('24.001', true)).toBe(24);
  expect(readNumber('24,004', true)).toBe(24);
  expect(readNumber('23.999', true)).toBe(24);
  expect(readNumber('24.50', true)).toBe(24.5);
  expect(isRight(balmWith(readNumber('24.001', true)!))).toBe(true);
});

test('a price that rounds to nothing is refused, like 0', () => {
  expect(readNumber('0.004', true)).toBeUndefined();
  expect(readNumber('0', true)).toBeUndefined();
  expect(readNumber('abc', true)).toBeUndefined();
  expect(readNumber(' ', true)).toBeUndefined();
});

test('an amount keeps its decimals', () => {
  expect(readNumber('0.755')).toBe(0.755);
  expect(readNumber('1,2')).toBe(1.2);
});
