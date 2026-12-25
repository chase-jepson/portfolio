import { expect, test } from 'vitest';
import { isSamePress } from '../../../src/demos/landrace/academy/same-press';

const FIRST = { at: 1000, x: 200, y: 400 };

test.each([
  ['a double click', { at: 1120, x: 200, y: 400 }, true],
  ['a slow double click that moved a little', { at: 1480, x: 206, y: 397 }, true],
  ['a double tap with a wandering finger', { at: 1200, x: 225, y: 420 }, true],
  ['a second look, then a press on the same spot', { at: 1500, x: 200, y: 400 }, false],
  ['a quick press somewhere else', { at: 1150, x: 200, y: 460 }, false],
])('%s', (_, second, expected) => {
  expect(isSamePress(FIRST, second)).toBe(expected);
});

test('the first press of a visit is never a second half', () => {
  expect(isSamePress(null, FIRST)).toBe(false);
});
