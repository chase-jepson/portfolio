import { expect, test } from 'vitest';
import { nextIndex } from '../../src/components/about/timeline';

test('left and right move one role and stop at the ends', () => {
  expect(nextIndex(3, 'ArrowRight', 7, true)).toBe(4);
  expect(nextIndex(3, 'ArrowLeft', 7, true)).toBe(2);
  expect(nextIndex(6, 'ArrowRight', 7, true)).toBe(6);
  expect(nextIndex(0, 'ArrowLeft', 7, true)).toBe(0);
});

test('up and down move only in the vertical layout', () => {
  expect(nextIndex(3, 'ArrowDown', 7, false)).toBe(4);
  expect(nextIndex(3, 'ArrowUp', 7, false)).toBe(2);
  expect(nextIndex(3, 'ArrowDown', 7, true)).toBeNull();
});

test('home and end jump to the first and last role', () => {
  expect(nextIndex(3, 'Home', 7, true)).toBe(0);
  expect(nextIndex(3, 'End', 7, false)).toBe(6);
});

test('other keys do nothing', () => {
  expect(nextIndex(3, 'Enter', 7, false)).toBeNull();
  expect(nextIndex(3, 'a', 7, true)).toBeNull();
});
