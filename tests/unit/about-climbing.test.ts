import { describe, expect, test } from 'vitest';
import {
  ARM,
  BODY,
  HOLDS,
  LEG,
  POSES,
  REST,
  WALL,
  bend,
  between,
  distance,
  joints,
  poseIndexOfHold,
  type Pose,
} from '../../src/components/about/climbing/route';

const GRIP = 26;
const onHold = (hand: { x: number; y: number }, hold: number) => distance(hand, HOLDS[hold]!.at) <= GRIP;

function reachProblems(pose: Pose): string[] {
  const { shoulders, hips } = joints(pose);
  return [
    ...[0, 1].filter((i) => distance(shoulders[i]!, pose.hands[i]!) > ARM).map((i) => `arm ${i} too short`),
    ...[0, 1].filter((i) => distance(hips[i]!, pose.feet[i]!) > LEG).map((i) => `leg ${i} too short`),
  ];
}

test('the route has four holds, from the bottom up, inside the wall', () => {
  expect(HOLDS.map(({ grade }) => grade)).toEqual(['START', 'V2', 'V3', 'V4']);
  const heights = HOLDS.map(({ at }) => at.y);
  expect(heights).toEqual(heights.toSorted((a, b) => b - a));
  for (const { at } of HOLDS) {
    expect(at.x).toBeGreaterThan(0);
    expect(at.x).toBeLessThan(WALL.width);
  }
});

test('both hands are on the first hold, and both end on the last', () => {
  const first = POSES[poseIndexOfHold(0)]!;
  const last = POSES[poseIndexOfHold(HOLDS.length - 1)]!;
  expect(first.hands.every((hand) => onHold(hand, 0))).toBe(true);
  expect(last.hands.every((hand) => onHold(hand, HOLDS.length - 1))).toBe(true);
});

test('each middle hold has one hand on it, and the other hand stays on the hold before', () => {
  for (const hold of [1, 2]) {
    const { hands } = POSES[poseIndexOfHold(hold)]!;
    expect(hands.some((hand) => onHold(hand, hold)), `hold ${hold}`).toBe(true);
    expect(hands.some((hand) => onHold(hand, hold - 1)), `hold ${hold}`).toBe(true);
  }
});

describe.each([['rest', REST], ...POSES.map((pose, i): [string, Pose] => [`pose ${i}`, pose])])('%s', (_, pose) => {
  test('every hand and foot is within reach of its shoulder or hip', () => {
    expect(reachProblems(pose)).toEqual([]);
  });
});

test('arms and legs never stretch longer than they are, all through every move', () => {
  const chain = [REST, ...POSES];
  for (let move = 1; move < chain.length; move++) {
    for (let t = 0; t <= 1; t += 0.05) {
      expect(reachProblems(between(chain[move - 1]!, chain[move]!, t)), `move ${move} at ${t.toFixed(2)}`).toEqual([]);
    }
  }
});

test('a hand that stays on its hold never leaves it during a move', () => {
  for (let move = 1; move < POSES.length; move++) {
    const [from, to] = [POSES[move - 1]!, POSES[move]!];
    for (const i of [0, 1]) {
      if (from.hands[i]!.x !== to.hands[i]!.x || from.hands[i]!.y !== to.hands[i]!.y) continue;
      for (let t = 0; t <= 1; t += 0.1) expect(between(from, to, t).hands[i]).toEqual(from.hands[i]);
    }
  }
});

test('an elbow sits at the length of the upper arm, and bends to the side it is told', () => {
  const shoulder = { x: 0, y: 0 };
  const hand = { x: 0, y: -60 };
  const left = bend(shoulder, hand, BODY.upperArm, BODY.forearm, 1);
  const right = bend(shoulder, hand, BODY.upperArm, BODY.forearm, -1);
  expect(distance(shoulder, left)).toBeCloseTo(BODY.upperArm, 6);
  expect(distance(left, hand)).toBeCloseTo(BODY.forearm, 6);
  expect(left.x).toBeLessThan(0);
  expect(right.x).toBeGreaterThan(0);
});
