import { expect, test } from 'vitest';
import { BLOCK, GROW_MS, TOTAL_MS, fruit, grow, momentAt } from '../../src/components/about/mycology/growth';

const center = { x: BLOCK.width / 2, y: BLOCK.height / 2 };

test('the same seed and spots grow the same threads', () => {
  const spots = [center, { x: 100, y: 60 }];
  expect(grow(42, spots)).toEqual(grow(42, spots));
  expect(grow(43, spots).segments).not.toEqual(grow(42, spots).segments);
});

test('threads grow until they fill the block, and stay inside it', () => {
  const { segments, ticks } = grow(7, [center]);
  expect(ticks).toBeGreaterThan(100);
  expect(ticks).toBeLessThan(6000);
  for (let i = 0; i < segments.length; i += 6) {
    for (const [x, y] of [[segments[i]!, segments[i + 1]!], [segments[i + 2]!, segments[i + 3]!]]) {
      expect(x >= 0 && x <= BLOCK.width && y >= 0 && y <= BLOCK.height).toBe(true);
    }
  }
});

test('mushrooms come up along the whole block, inside its edges', () => {
  for (let seed = 1; seed < 60; seed++) {
    const xs = fruit(seed).map(({ x }) => x);
    expect(xs.length).toBeGreaterThanOrEqual(12);
    expect(Math.min(...xs)).toBeGreaterThan(20);
    expect(Math.max(...xs)).toBeLessThan(BLOCK.width - 20);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(BLOCK.width / 2);
  }
});

test('the time-lapse starts bare, fills the block before any mushroom, and rests on its last frame', () => {
  const mushrooms = fruit(3);
  const none = mushrooms.map(() => 0);
  const all = mushrooms.map(() => 1);
  expect(momentAt(0, mushrooms)).toEqual({ threads: 0, risen: none, isOver: false });
  expect(momentAt(GROW_MS, mushrooms)).toEqual({ threads: 1, risen: none, isOver: false });
  expect(momentAt(TOTAL_MS - 1, mushrooms).isOver).toBe(false);
  const last = { threads: 1, risen: all, isOver: true };
  expect(momentAt(TOTAL_MS, mushrooms)).toEqual(last);
  expect(momentAt(TOTAL_MS * 10, mushrooms)).toEqual(last);
});

test('nothing in the time-lapse ever shrinks back', () => {
  const mushrooms = fruit(3);
  const frames = Array.from({ length: 100 }, (_, i) => momentAt((TOTAL_MS * i) / 99, mushrooms));
  frames.slice(1).forEach((frame, i) => {
    expect(frame.threads).toBeGreaterThanOrEqual(frames[i]!.threads);
    frame.risen.forEach((risen, k) => expect(risen).toBeGreaterThanOrEqual(frames[i]!.risen[k]!));
  });
});

test('the time-lapse is over within five seconds, so it needs no stop button', () => {
  expect(TOTAL_MS).toBeLessThanOrEqual(5000);
});
