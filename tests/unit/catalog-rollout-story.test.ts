import { describe, expect, test } from 'vitest';
import { PHASES } from '../../src/demos/catalog-rollout/data';
import {
  captionAt,
  dayOf,
  drawnShare,
  longDate,
  measuredAt,
  phaseAt,
  phasesLive,
  pointAnswer,
  type Calls,
} from '../../src/demos/catalog-rollout/story';

const BEFORE: Calls = { outage: null, stock: null };
const HELD: Calls = { outage: 'hold', stock: null };
const phase = (number: number) => PHASES[number - 1]!;

describe('dates', () => {
  test('day 0 is Tuesday, September 16, 2025', () => {
    expect(longDate(0)).toBe('Tuesday, September 16');
    expect(longDate(34)).toBe('Monday, October 20');
    expect(longDate(77)).toBe('Tuesday, December 2');
    expect(dayOf('2025-09-16')).toBe(0);
    expect(dayOf('2025-04-30')).toBe(-139);
  });

  test('a part of a day still shows that day', () => {
    expect(longDate(33.9)).toBe('Sunday, October 19');
    expect(longDate(-17.5)).toBe('Friday, August 29');
  });
});

describe('phaseAt', () => {
  test('goes from waiting to preview to live', () => {
    expect(phaseAt(phase(4), 2, BEFORE).status).toBe('waiting');
    expect(phaseAt(phase(4), 3, BEFORE).status).toBe('preview');
    expect(phaseAt(phase(4), 20.9, BEFORE).status).toBe('preview');
    expect(phaseAt(phase(4), 21, BEFORE)).toEqual({ status: 'live', day: 21 });
  });

  test('phase 6 is due on day 35 until the outage, and on day 42 after the team calls it off', () => {
    expect(phaseAt(phase(6), 30, BEFORE)).toEqual({ status: 'preview', day: 35 });
    expect(phaseAt(phase(6), 34, BEFORE)).toEqual({ status: 'preview', day: 35 });
    expect(phaseAt(phase(6), 34, HELD)).toEqual({ status: 'preview', day: 42 });
    expect(phaseAt(phase(6), 41, HELD).status).toBe('preview');
    expect(phaseAt(phase(6), 42, HELD)).toEqual({ status: 'live', day: 42 });
  });

  test('going back before the outage shows the first plan again', () => {
    expect(phaseAt(phase(6), 30, HELD).day).toBe(35);
  });

  test('the other two calls show what they would do to phase 6, and only to phase 6', () => {
    expect(phaseAt(phase(6), 34, { ...BEFORE, outage: 'go' })).toEqual({ status: 'stale', day: 35 });
    expect(phaseAt(phase(6), 34, { ...BEFORE, outage: 'wait' })).toEqual({ status: 'unsure', day: 35 });
    expect(phaseAt(phase(7), 34, { ...BEFORE, outage: 'go' })).toEqual({ status: 'preview', day: 42 });
  });
});

describe('phasesLive', () => {
  test('counts the phases that are live, and gives no share of customers', () => {
    expect([-1, 0, 34, 41.9, 42, 77, 196].map(phasesLive)).toEqual([
      '0 of 10 phases live', '1 of 10 phases live', '5 of 10 phases live', '5 of 10 phases live', '7 of 10 phases live',
      '10 of 10 phases live', '10 of 10 phases live',
    ]);
  });
});

describe('measuredAt', () => {
  test('holds the last real number, and never makes one up between two points', () => {
    expect(measuredAt(-18).stores).toBe(31);
    expect(measuredAt(-16).stores).toBe(42);
    expect(measuredAt(13.9).stores).toBe(42);
    expect(measuredAt(34).stores).toBe(46);
    expect(measuredAt(45).stores).toBe(65);
    expect(measuredAt(77).stores).toBe(74);
    expect(measuredAt(196).stores).toBe(90);
  });
});

describe('drawnShare', () => {
  test('is a straight line between two points, for drawing only', () => {
    expect(drawnShare(-139)).toBe(13);
    expect(drawnShare(14)).toBe(46);
    expect(drawnShare(29.5)).toBeCloseTo(55.5);
    expect(drawnShare(196)).toBe(90);
  });
});

describe('captionAt', () => {
  test('is the latest event', () => {
    expect(captionAt(-18).title).toBe('The previews start.');
    expect(captionAt(13).title).toBe('Phase 2 is live.');
    expect(captionAt(56.5).title).toBe('Stock counts are back.');
    expect(captionAt(77).title).toBe('Phase 10 is live.');
  });
});

describe('pointAnswer', () => {
  test('says what kind of number it is', () => {
    expect(pointAnswer({ date: '2025-10-31', stores: 65, basis: 'measured' })).toBe('End of October 2025: 65%');
    expect(pointAnswer({ date: '2025-05-31', stores: 24, basis: 'estimate' })).toBe(
      'End of May 2025: 24%, an estimate',
    );
    expect(pointAnswer({ date: '2026-03-31', stores: 90, basis: 'update' })).toBe(
      'End of March 2026: 90%, from my own update at the time',
    );
    expect(pointAnswer({ date: '2025-12-02', stores: 74, basis: 'measured' })).toBe('December 2, 2025: 74%');
    expect(pointAnswer({ date: '2026-02-04', stores: 82, basis: 'measured' })).toBe('February 4, 2026: 82%');
  });
});
