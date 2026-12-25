import { describe, expect, test } from 'vitest';
import data from '../../src/demos/go-live-forecast/data/stores.json';
import { dayLabel, dayOf } from '../../src/demos/go-live-forecast/days';
import {
  NOTHING, adds, evenMix, lastUsefulDay, lineEnds, mixPoints, rideLine, sentence, withExisting, withNew, yearEndWith,
} from '../../src/demos/go-live-forecast/mix';
import { buildModel, type StoreFile } from '../../src/demos/go-live-forecast/model';
import { valueAt } from '../../src/demos/go-live-forecast/series';

const model = buildModel(data as StoreFile);
const round1 = (value: number) => Math.round(value * 10) / 10;

describe('the break-even line', () => {
  test('its two ends match the file, when the gap is rounded as the file rounds it', () => {
    const ends = lineEnds({ ...model, gap: round1(model.gap) });
    expect(round1(ends.existing)).toBe(75.5);
    expect(round1(ends.new)).toBe(140.9);
  });

  test('one existing shop does the work of about two new ones', () => {
    expect(model.rates.existing / model.rates.new).toBeCloseTo(1.87, 1);
  });

  test('a store signed after the last useful day cannot launch this year', () => {
    expect(dayLabel(lastUsefulDay(model, 'new'))).toBe('Aug 29');
    expect(dayLabel(lastUsefulDay(model, 'existing'))).toBe('Nov 9');
  });
});

describe('the dot', () => {
  test('whole stores at both ends of the line always reach the goal', () => {
    for (const mix of [withExisting(model, NOTHING, 76), withNew(model, NOTHING, 141)]) {
      expect(yearEndWith(model, mix)).toBeGreaterThanOrEqual(100);
    }
    expect(yearEndWith(model, { new: 0, existing: 75 })).toBeLessThan(100);
    expect(yearEndWith(model, { new: 140, existing: 0 })).toBeLessThan(100);
  });

  test('below the line it rounds to whole stores', () => {
    expect(rideLine(model, { new: 20.4, existing: 9.6 })).toEqual({ new: 20, existing: 10 });
    expect(rideLine(model, { new: -4, existing: -9 })).toEqual(NOTHING);
  });

  test('past the line, or close to it, it rides the line', () => {
    for (const pull of [{ new: 190, existing: 140 }, { new: 60, existing: 90 }, { new: 200, existing: 0 }, { new: 0, existing: 149 }, { new: 70, existing: 37 }]) {
      const mix = rideLine(model, pull);
      expect(adds(model, mix)).toBeGreaterThanOrEqual(model.gap);
      expect(mix.existing === 0 || adds(model, { ...mix, existing: mix.existing - 1 }) < model.gap).toBe(true);
    }
    expect(rideLine(model, { new: 0, existing: 149 })).toEqual({ new: 0, existing: 76 });
    expect(rideLine(model, { new: 200, existing: 0 })).toEqual({ new: 141, existing: 0 });
  });

  test('at the goal, more of one type trades away the other', () => {
    const start = withExisting(model, NOTHING, 76);
    expect(withNew(model, start, 60)).toEqual({ new: 60, existing: 44 });
    expect(withExisting(model, { new: 60, existing: 44 }, 60)).toEqual({ new: 30, existing: 60 });
    expect(withNew(model, { new: 10, existing: 10 }, 40)).toEqual({ new: 40, existing: 10 });
  });

  test('the even mix reaches the goal with about as many of each', () => {
    const { new: newShops, existing } = evenMix(model);
    expect(Math.abs(newShops - existing)).toBeLessThanOrEqual(1);
    expect(yearEndWith(model, evenMix(model))).toBeGreaterThanOrEqual(100);
    expect(evenMix(model)).toEqual({ new: 50, existing: 49 });
  });
});

describe('the line that bends up', () => {
  test('with nothing signed it is the forecast', () => {
    expect(round1(valueAt(mixPoints(model, NOTHING), 364)!)).toBe(45.7);
  });

  test('existing shops lift it from 52 days after today, new shops from 124', () => {
    const forecastOn = (day: number) => valueAt(mixPoints(model, NOTHING), day)!;
    const { today } = model;
    const existing = mixPoints(model, { new: 0, existing: 76 });
    expect(valueAt(existing, today + 52)).toBeCloseTo(forecastOn(today + 52), 6);
    expect(valueAt(existing, today + 80)! - forecastOn(today + 80)).toBeGreaterThan(5);
    const newShops = mixPoints(model, { new: 141, existing: 0 });
    expect(valueAt(newShops, today + 124)).toBeCloseTo(forecastOn(today + 124), 6);
    expect(valueAt(newShops, 364)).toBeCloseTo(yearEndWith(model, { new: 141, existing: 0 }), 6);
  });

  test('it never falls', () => {
    const values = mixPoints(model, { new: 60, existing: 44 }).map(([, value]) => value);
    expect(values.every((value, i) => i === 0 || value >= values[i - 1]!)).toBe(true);
    expect(dayOf('2030-05-20')).toBe(mixPoints(model, NOTHING)[0]![0]);
  });
});

describe('the sentence', () => {
  test.each([
    [NOTHING, 'Sign nothing more: the year ends at 45.7, still 54.3 short.'],
    [{ new: 1, existing: 0 }, 'Sign 1 new shop: the year ends at 46.1, still 53.9 short.'],
    [{ new: 60, existing: 20 }, 'Sign 60 new and 20 existing shops: the year ends at 83.2, still 16.8 short.'],
    [{ new: 60, existing: 44 }, 'Sign 60 new and 44 existing shops: the forecast reaches the goal.'],
    [{ new: 0, existing: 76 }, 'Sign 76 existing shops: the forecast reaches the goal.'],
  ])('%o', (mix, text) => {
    expect(sentence(model, mix)).toBe(text);
  });

  test('never says "0.0 short"', () => {
    const almost = { ...model, gap: model.rates.existing * 76 + 0.02 };
    expect(sentence(almost, { new: 0, existing: 76 })).toBe(
      'Sign 76 existing shops: the year ends at 99.9, still 0.1 short.',
    );
  });
});
