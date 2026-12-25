import { expect, test } from 'vitest';
import { round1 } from '../../../src/demos/landrace/score/numbers';

test('a half rounds up, even when the sum of two scores lands just under it', () => {
  expect(round1((50.8 + 50.9) / 2)).toBe(50.9);
  expect(round1(50.84)).toBe(50.8);
  expect(round1(-18.45)).toBe(-18.4);
});
