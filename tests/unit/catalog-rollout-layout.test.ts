import { describe, expect, test } from 'vitest';
import { PHASES, POINTS, WAVES } from '../../src/demos/catalog-rollout/data';
import { SQUARES, layoutOf, linePath, monthTicks, squaresPath, squaresWidth } from '../../src/demos/catalog-rollout/layout';
import { dayOf } from '../../src/demos/catalog-rollout/story';

const SIZES = [
  { width: 278, height: 320 },
  { width: 348, height: 330 },
  { width: 686, height: 420 },
  { width: 942, height: 420 },
  { width: 1038, height: 430 },
  { width: 1038, height: 270 },
  { width: 278, height: 150 },
];

describe('layoutOf', () => {
  test('the year fills the width from the first point to the last', () => {
    for (const size of SIZES) {
      const { x, left, right } = layoutOf(size, 0);
      expect(x(dayOf(POINTS[0]!.date))).toBeCloseTo(left);
      expect(x(WAVES[2].to)).toBeCloseTo(right);
      expect(right).toBeLessThan(size.width);
    }
  });

  test('up close, the squares of the last phase still fit', () => {
    for (const size of SIZES) {
      const layout = layoutOf(size, 1);
      expect(layout.x(-18)).toBeCloseTo(layout.left);
      const end = layout.x(77) + squaresWidth(15, layout.square);
      expect(end, `${size.width} wide`).toBeLessThanOrEqual(size.width);
    }
  });

  test('every row, the line, and the axis stay inside the picture, in order', () => {
    for (const size of SIZES) {
      for (const zoom of [0, 0.3, 0.7, 1]) {
        const layout = layoutOf(size, zoom);
        const rows = PHASES.map((_, i) => layout.rowTop(i));
        expect(layout.y(100)).toBeGreaterThanOrEqual(0);
        expect(layout.y(0)).toBeGreaterThan(layout.y(100));
        expect(rows[0]!).toBeGreaterThanOrEqual(layout.y(0));
        rows.slice(1).forEach((top, i) => expect(top).toBeGreaterThan(rows[i]!));
        expect(layout.rowTop(9) + layout.rowHeight).toBeLessThanOrEqual(layout.axisY + 0.01);
        expect(layout.axisY).toBeLessThan(size.height);
      }
    }
  });

  test('beside a question, rows with names stay 15 pixels apart, and the line keeps its three labels', () => {
    for (const size of [{ width: 1038, height: 254 }, { width: 1038, height: 285 }, { width: 942, height: 254 }]) {
      const { rowHeight, isTight, y } = layoutOf(size, 1);
      expect(isTight).toBe(true);
      expect(rowHeight, `${size.height} high`).toBeGreaterThanOrEqual(15);
      expect(y(0) - y(100)).toBeGreaterThanOrEqual(30);
    }
  });

  test('two rows of squares fit in one phase row', () => {
    for (const size of SIZES) {
      const { square, rowHeight } = layoutOf(size, 1);
      expect(square.size * 2 + square.gap).toBeLessThanOrEqual(rowHeight);
      expect(square.size).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('linePath', () => {
  const layout = layoutOf({ width: 1038, height: 430 }, 1);

  test('starts at the left edge and ends on the day', () => {
    const numbers = linePath(layout, 34).match(/-?[\d.]+/g)!.map(Number);
    expect(numbers[0]).toBeCloseTo(layout.left, 1);
    expect(numbers.at(-2)).toBeCloseTo(layout.x(34), 1);
    expect(numbers.at(-1)).toBeLessThan(layout.y(46));
    expect(numbers.at(-1)).toBeGreaterThan(layout.y(65));
  });

  test('passes through each real point on the way', () => {
    const y46 = layout.y(46).toFixed(1);
    expect(linePath(layout, 34)).toContain(`${layout.x(14).toFixed(1)} ${y46}`);
    expect(linePath(layout, 10)).not.toContain(y46);
  });
});

test('the squares give no scale: every small group looks alike, and so does every full-size one', () => {
  expect(new Set(PHASES.map(({ group }) => SQUARES[group])).size).toBe(2);
  expect(PHASES.flatMap((phase) => Object.keys(phase)).filter((key) => /pct|share|count|customers/i.test(key))).toEqual([]);
});

describe('squaresPath', () => {
  test('draws as many squares as it is asked for', () => {
    const square = { size: 6, gap: 2 };
    expect(squaresPath(3, square, 0).match(/M/g)).toHaveLength(3);
    expect(squaresPath(15, square, 0).match(/M/g)).toHaveLength(15);
    expect(squaresWidth(15, square)).toBe(8 * 6 + 7 * 2);
  });
});

describe('monthTicks', () => {
  test('names the first day of each month in view', () => {
    const names = monthTicks(layoutOf({ width: 1038, height: 430 }, 1)).map(({ name }) => name);
    expect(names).toEqual(['Sep', 'Oct', 'Nov', 'Dec']);
  });

  test('leaves out names that have no room', () => {
    const wide = monthTicks(layoutOf({ width: 1038, height: 430 }, 0)).filter(({ name }) => name);
    const narrow = monthTicks(layoutOf({ width: 278, height: 330 }, 0)).filter(({ name }) => name);
    expect(wide).toHaveLength(11);
    expect(narrow.length).toBeLessThan(8);
    narrow.slice(1).forEach(({ x }, i) => expect(x - narrow[i]!.x).toBeGreaterThanOrEqual(30));
  });
});
