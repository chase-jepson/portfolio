import { describe, expect, test } from 'vitest';
import data from '../../src/demos/go-live-forecast/data/stores.json';
import { dayLabel, dayOf } from '../../src/demos/go-live-forecast/days';
import { buildModel, type StoreFile } from '../../src/demos/go-live-forecast/model';
import { goalPoints, launchPoints, promisedPoints, valueAt, yearEnd } from '../../src/demos/go-live-forecast/series';

const file = data as StoreFile;
const model = buildModel(file);
const round1 = (value: number) => Math.round(value * 10) / 10;
const monthEnds = ['01-31', '02-28', '03-31', '04-30', '05-31', '06-30', '07-31', '08-31', '09-30', '10-31', '11-30', '12-31']
  .map((day) => dayOf(`2030-${day}`));

describe('days', () => {
  test('counts from January 1 and names the day', () => {
    expect(dayOf('2030-01-01')).toBe(0);
    expect(dayOf('2030-12-31')).toBe(364);
    expect(dayLabel(dayOf('2030-06-01'))).toBe('Jun 1');
    expect(dayLabel(dayOf('2030-05-20'))).toBe('May 20');
  });
});

describe('the model', () => {
  test('counts the stores that are live, open, dated this year, and undated', () => {
    expect(model.liveDays).toHaveLength(31);
    expect(model.openStores).toBe(155);
    expect(model.undatedStores).toBe(109);
    const types = model.promised.map(([, type]) => type);
    expect(types.filter((type) => type === 'new')).toHaveLength(25);
    expect(types.filter((type) => type === 'existing')).toHaveLength(7);
  });

  test("takes last year's launch rate for each type of shop", () => {
    expect(model.history).toEqual({ new: { signed: 96, launched: 37 }, existing: { signed: 32, launched: 23 } });
  });

  test('knows what happened next, by what was known about each store', () => {
    const count = (group: string) => model.laterLaunches.filter(([, known]) => known === group).length;
    expect({ dated: count('dated'), undated: count('undated'), signedLater: count('signedLater') }).toEqual({
      dated: 16,
      undated: 17,
      signedLater: 30,
    });
    expect(model.signedLater).toEqual({ new: 57, existing: 25 });
  });

  test('leaves delivery-only businesses out of every count', () => {
    expect(file.stores.some((store) => store.deliveryOnly && store.liveLater)).toBe(true);
    const withThem = buildModel({ ...file, stores: file.stores.map(({ deliveryOnly, ...store }) => store) });
    expect(withThem.laterLaunches).toHaveLength(64);
    expect(model.laterLaunches).toHaveLength(63);
  });
});

describe('the lines', () => {
  const { rates } = model;
  const actual = launchPoints(model);
  const promised = promisedPoints(model);
  const forecast = promisedPoints(model, rates);

  test('the goal climbs in even monthly steps, faster from July', () => {
    expect(monthEnds.map((day) => Math.round(valueAt(goalPoints(model), day)! * 100) / 100)).toEqual([
      6.67, 13.33, 20, 26.67, 33.33, 40, 50, 60, 70, 80, 90, 100,
    ]);
  });

  test('the actual line stops today, at 31', () => {
    expect(monthEnds.slice(0, 4).map((day) => valueAt(actual, day))).toEqual([7, 15, 22, 30]);
    expect(actual.at(-1)).toEqual([dayOf('2030-05-20'), 31]);
    expect(valueAt(actual, dayOf('2030-05-21'))).toBeUndefined();
  });

  test('the promised dates end the year at 63, with a cliff of 11 stores on June 1', () => {
    expect(monthEnds.slice(4).map((day) => valueAt(promised, day))).toEqual([34, 52, 54, 57, 58, 60, 61, 63]);
    expect(valueAt(promised, dayOf('2030-06-01'))! - valueAt(promised, dayOf('2030-05-31'))!).toBe(11);
  });

  test('the forecast discounts the same stores, and ends the year at 45.7', () => {
    expect(monthEnds.slice(4).map((day) => round1(valueAt(forecast, day)!))).toEqual([
      33.2, 41.4, 42.2, 43.4, 43.7, 44.5, 44.9, 45.7,
    ]);
    expect(round1(model.gap)).toBe(54.3);
  });

  test('what happened ends the year at 94', () => {
    const later = launchPoints(model, 'later');
    expect(later[0]).toEqual([model.today, 31]);
    expect(monthEnds.slice(4).map((day) => valueAt(later, day))).toEqual([34, 41, 46, 60, 66, 74, 85, 94]);
    expect(yearEnd(later)).toBe(94);
  });
});
