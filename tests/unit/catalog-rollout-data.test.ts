import { describe, expect, test } from 'vitest';
import {
  CAPTIONS,
  DECISIONS,
  FIRST_DAY,
  LAST_DAY,
  PHASES,
  POINTS,
  STEPS,
  STOCK_DAY,
  STOCK_LIVE_DAY,
  WAVES,
} from '../../src/demos/catalog-rollout/data';
import { dayOf } from '../../src/demos/catalog-rollout/story';

describe('the ten phases', () => {
  test('run in order', () => {
    expect(PHASES.map(({ number }) => number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    PHASES.slice(1).forEach((phase, i) => {
      expect(phase.liveDay).toBeGreaterThanOrEqual(PHASES[i]!.liveDay);
    });
  });

  test('give every shop a preview of at least two weeks', () => {
    for (const { previewDay, liveDay } of PHASES) expect(liveDay - previewDay).toBeGreaterThanOrEqual(14);
  });

  test('only phase 6 moved off its date, by one week, onto the night of phase 7', () => {
    const moved = PHASES.filter(({ plannedDay, liveDay }) => plannedDay !== liveDay);
    expect(moved.map(({ number }) => number)).toEqual([6]);
    expect(moved[0]!.liveDay - moved[0]!.plannedDay).toBe(7);
    expect(moved[0]!.liveDay).toBe(PHASES[6]!.liveDay);
  });

  test('take 11 weeks from the first go-live to the last', () => {
    expect((LAST_DAY - PHASES[0]!.liveDay) / 7).toBe(11);
    expect(PHASES[0]!.previewDay).toBe(FIRST_DAY);
  });
});

describe('the adoption points', () => {
  test('are the approved ones: 13% in April 2025, 90% in March 2026', () => {
    expect(POINTS.map(({ stores }) => stores)).toEqual([13, 24, 31, 42, 46, 65, 71, 74, 76, 82, 90]);
    expect(POINTS[0]).toMatchObject({ date: '2025-04-30', stores: 13 });
    expect(POINTS.at(-1)).toMatchObject({ date: '2026-03-31', stores: 90 });
  });

  test('mark what was not measured', () => {
    const others = POINTS.filter(({ basis }) => basis !== 'measured');
    expect(others.map(({ date, basis }) => [date, basis])).toEqual([
      ['2025-05-31', 'estimate'],
      ['2026-03-31', 'update'],
    ]);
  });

  test('the three waves cover them without a gap', () => {
    expect(WAVES[0].from).toBe(dayOf(POINTS[0]!.date));
    expect(WAVES[2].to).toBe(dayOf(POINTS.at(-1)!.date));
    expect([WAVES[1].from, WAVES[2].from]).toEqual([WAVES[0].to, WAVES[1].to]);
  });
});

describe('the two decisions', () => {
  test('each have three choices, and one that the team made', () => {
    for (const { options } of DECISIONS) {
      expect(options).toHaveLength(3);
      expect(options.filter(({ isReal }) => isReal)).toHaveLength(1);
    }
  });

  test('never state an invented result as a fact', () => {
    const invented = DECISIONS.flatMap(({ options }) => options.filter(({ isReal }) => !isReal));
    for (const { result } of invented) expect(result).toMatch(/would|answer/);
  });

  test('the stock list went live three weeks after the decision', () => {
    expect(STOCK_LIVE_DAY - STOCK_DAY).toBe(21);
    const caption = CAPTIONS.find(({ day }) => day === STOCK_LIVE_DAY);
    expect(caption?.text).toContain('Product List shows stock');
    expect(caption?.text).toContain('“Edit Product” opens Catalog');
  });
});

test('every place where "Next step" stops has its own caption', () => {
  const days = CAPTIONS.map(({ day }) => day);
  for (const step of STEPS) expect(days).toContain(step);
  expect(days).toEqual(days.toSorted((a, b) => a - b));
});
