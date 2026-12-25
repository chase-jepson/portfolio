import { describe, expect, test } from 'vitest';
import {
  POCKETS,
  R,
  TABLE,
  aim,
  bestPocket,
  cutAngle,
  isMoving,
  mouthOf,
  outcomeOf,
  plannedAngle,
  rack,
  settle,
  shoot,
  step,
  type Table,
} from '../../src/components/about/billiards/physics';
import { RACKS } from '../../src/components/about/billiards/racks';

const POWER = 0.55;
const DEGREE = Math.PI / 180;
const play = (table: Table, angle: number, power = POWER) => settle(shoot(table, angle, power));

describe.each(RACKS.map((layout, i): [number, (typeof RACKS)[number]] => [i, layout]))('layout %i', (_, layout) => {
  const table = rack(layout.white, layout.red);
  const pocket = bestPocket(table);

  test('its best pocket is an easy cut', () => {
    expect(cutAngle(table, pocket)).toBeLessThan(45);
  });

  test('the planned shot goes in, into the planned pocket, and the white ball stays up', () => {
    const end = play(table, plannedAngle(table, pocket));
    expect(end.balls[1].pocket).toBe(pocket);
    expect(outcomeOf(end)).toBe('clean');
  });

  test('the planned shot goes in at a soft and at a firm power too', () => {
    for (const power of [0.4, 0.75]) expect(play(table, plannedAngle(table, pocket), power).balls[1].pocket, `${power}`).toBe(pocket);
  });

  test('a shot four degrees off misses', () => {
    for (const off of [-4, 4]) {
      const end = play(table, plannedAngle(table, pocket) + off * DEGREE);
      expect(end.balls[1].pocket, `${off}°`).not.toBe(pocket);
      expect(outcomeOf(end)).not.toBe('clean');
    }
  });

  test('the aim line agrees with the shot: it points the red ball at the pocket', () => {
    const line = aim(table, plannedAngle(table, pocket));
    expect(line.hits).toBe(true);
    expect(line.pocket).toBe(pocket);
  });
});

test('the ghost ball touches the red ball at exactly two radii, with no room for a shadow', () => {
  const table = rack({ x: 200, y: 250 }, { x: 600, y: 250 });
  for (const degrees of [0, 2, -3, 4]) {
    const { ghost, hits } = aim(table, degrees * DEGREE);
    expect(hits).toBe(true);
    expect(Math.hypot(ghost.x - 600, ghost.y - 250)).toBeCloseTo(2 * R, 9);
  }
});

test('a straight shot sends the red ball straight on', () => {
  const { redPath } = aim(rack({ x: 200, y: 250 }, { x: 600, y: 250 }), 0);
  expect(redPath!.x).toBeCloseTo(1, 9);
  expect(redPath!.y).toBeCloseTo(0, 9);
});

test('an aim that passes the red ball says so, and stops at the cushion', () => {
  const { hits, ghost, pocket } = aim(rack({ x: 200, y: 250 }, { x: 600, y: 250 }), 30 * DEGREE);
  expect(hits).toBe(false);
  expect(pocket).toBeNull();
  expect(ghost.y).toBeCloseTo(TABLE.height - R, 6);
});

test('the same shot gives the same table, every time', () => {
  const table = rack(RACKS[0]!.white, RACKS[0]!.red);
  expect(play(table, 0.3)).toEqual(play(table, 0.3));
});

test('a ball never passes through the other ball, even with long frames', () => {
  let table = shoot(rack({ x: 100, y: 250 }, { x: 180, y: 250 }), 0, 1);
  for (let i = 0; i < 4; i++) table = step(table, 1 / 15);
  expect(table.touched).toBe(true);
  expect(table.balls[0].x).toBeLessThan(table.balls[1].x);
});

test('a ball passes a cushion line only in the open mouth of a pocket, and never leaves the table', () => {
  for (const angle of [0.7, 1.9, 2.6, 4.1, 5.5]) {
    let table = shoot(rack({ x: 300, y: 200 }, { x: 700, y: 300 }), angle, 1);
    while (isMoving(table)) {
      table = step(table);
      for (const ball of table.balls) {
        if (ball.pocket !== null) continue;
        const isInside = ball.x >= R - 1e-9 && ball.x <= TABLE.width - R + 1e-9 && ball.y >= R - 1e-9 && ball.y <= TABLE.height - R + 1e-9;
        if (!isInside) expect(mouthOf(ball), `${angle}: ${ball.x}, ${ball.y}`).not.toBeNull();
        expect(ball.x >= 0 && ball.x <= TABLE.width && ball.y >= 0 && ball.y <= TABLE.height).toBe(true);
      }
    }
  }
});

test('a ball always stops', () => {
  const end = play(rack({ x: 300, y: 200 }, { x: 700, y: 300 }), 1.1, 1);
  expect(isMoving(end)).toBe(false);
});

test('the table says what happened', () => {
  const table = rack({ x: 200, y: 250 }, { x: 600, y: 250 });
  expect(outcomeOf(play(table, Math.PI / 2, 0.2))).toBe('no-contact');
  const scratch = rack({ x: 100, y: 100 }, { x: 600, y: 300 });
  expect(outcomeOf(play(scratch, Math.atan2(POCKETS[0]!.y - 100, POCKETS[0]!.x - 100), 0.5))).toBe('scratch');
});
