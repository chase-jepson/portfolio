import { describe, expect, test } from 'vitest';
import { AXES, breakEvenCard, breakEvenScales } from '../../src/demos/go-live-forecast/break-even-chart';
import data from '../../src/demos/go-live-forecast/data/stores.json';
import { LAST_DAY, dayOf } from '../../src/demos/go-live-forecast/days';
import { FORECAST_LOOK } from '../../src/demos/go-live-forecast/look';
import { START, forecastLines, forecastGrid, readDay, scales } from '../../src/demos/go-live-forecast/forecast-chart';
import { NOTHING, evenMix, lineEnds, sentence, withExisting, withNew, yearEndWith, type Mix } from '../../src/demos/go-live-forecast/mix';
import { buildModel, type StoreFile } from '../../src/demos/go-live-forecast/model';

const model = buildModel(data as StoreFile);
const SIZE = { width: 470, height: 330 };
const ALL_NEW = withNew(model, NOTHING, 141);
const ALL_EXISTING = withExisting(model, NOTHING, 76);

const forecastWith = (mix: Mix) => forecastLines(model, { ...START, mix }, SIZE);

function corners(svg: string, name: string): { x: number; y: number }[] {
  const path = [...svg.matchAll(/<path ([^>]*)>/g)].map(([, attributes]) => attributes!).find((text) => text.includes(`data-line="${name}"`));
  if (!path) throw new Error(`no line named ${name}`);
  return [...path.match(/ ?d="([^"]+)"/)![1]!.matchAll(/([\d.-]+) ([\d.-]+)/g)].map(([, x, y]) => ({ x: Number(x), y: Number(y) }));
}

describe('the rust line on the forecast card', () => {
  const { x, y } = scales(SIZE, START.view);
  const end = (mix: Mix, name = 'mix') => corners(forecastWith(mix), name).at(-1)!;

  test('starts where today ends, at 31 stores', () => {
    const [start] = corners(forecastWith(ALL_EXISTING), 'mix');
    expect(start!.x).toBeCloseTo(x(model.today), 0);
    expect(start!.y).toBeCloseTo(y(31), 0);
  });

  test.each([
    ['all new', ALL_NEW],
    ['all existing', ALL_EXISTING],
    ['half and half', evenMix(model)],
  ])('ends at the goal on December 31: %s', (_name, mix) => {
    const goal = end(mix, 'goal');
    expect(end(mix).x).toBeCloseTo(x(LAST_DAY), 0);
    expect(goal.y).toBeCloseTo(y(100), 0);
    expect(end(mix).y).toBeLessThanOrEqual(goal.y);
    expect(goal.y - end(mix).y).toBeLessThan(y(0) - y(1));
  });

  test('ends between the forecast and the goal for a smaller mix, at the height that the sentence says', () => {
    const mix = { new: 60, existing: 20 };
    expect(end(mix).y).toBeCloseTo(y(83.2), 0);
    expect(end(mix).y).toBeLessThan(end(mix, 'forecast').y);
    expect(end(mix).y).toBeGreaterThan(end(mix, 'goal').y);
  });

  test('is not there until something is signed', () => {
    expect(() => corners(forecastWith(NOTHING), 'mix')).toThrow('no line named mix');
  });
});

describe('the green line on the break-even card', () => {
  const { x, y, box } = breakEvenScales(SIZE);
  const [start, end] = corners(breakEvenCard(lineEnds(model), SIZE), 'break-even');

  test('starts on the existing-shops axis, just under 76', () => {
    expect(start!.x).toBeCloseTo(box.left, 0);
    expect(start!.y).toBeCloseTo(y(75.6), 0);
  });

  test('ends on the new-shops axis, just under 141', () => {
    expect(end!.x).toBeCloseTo(x(140.97), 0);
    expect(end!.y).toBeCloseTo(box.bottom, 0);
  });

  test('passes under the dot at every mix that just reaches the goal', () => {
    const heightAt = (newShops: number) => {
      const share = (x(newShops) - start!.x) / (end!.x - start!.x);
      return start!.y + (end!.y - start!.y) * share;
    };
    const oneStore = y(0) - y(1);
    for (const mix of [ALL_EXISTING, evenMix(model), withNew(model, ALL_EXISTING, 100)]) {
      expect(Math.abs(y(mix.existing) - heightAt(mix.new)), JSON.stringify(mix)).toBeLessThanOrEqual(oneStore + 0.2);
    }
    expect(AXES.x.max).toBeGreaterThan(141);
  });
});

describe('the number at the end of the rust line', () => {
  const label = (mix: Mix) => forecastWith(mix).match(/class="added strong"[^>]*>([\d.]+)</)?.[1];

  const NEW_SHOPS = [0, 1, 2, 5, 16, 126, 141];

  test('agrees with the sentence, on ties and just below the goal too', () => {
    const wrong: string[] = [];
    for (const newShops of NEW_SHOPS) {
      for (let existing = 0; existing <= 76; existing += 1) {
        const mix = withExisting(model, { new: newShops, existing: 0 }, existing);
        if (mix.new + mix.existing === 0) continue;
        const said = sentence(model, mix).match(/ends at ([\d.]+)/)?.[1];
        const isReached = yearEndWith(model, mix) >= 100;
        const shown = Number(label(mix));
        const agrees = isReached ? said === undefined && shown >= 100 : Number(said) === shown && shown < 100;
        if (!agrees) wrong.push(`${mix.new} new, ${mix.existing} existing: the chart shows ${shown}, the sentence says ${said}`);
      }
    }
    expect(wrong).toEqual([]);
  });
});

test('the daily card matches the saved legend and highlights one line at a time', () => {
  const svg = forecastLines(model, { ...START, picked: 'projected' }, SIZE);
  expect(svg).toMatch(/stroke="#a882c3"[^>]*data-line="projected"/);
  expect(svg.match(/stroke="#e4e5e5"/g)).toHaveLength(3);
  expect(forecastGrid(SIZE, 0).match(/<path /g)).toHaveLength(6);
  expect(FORECAST_LOOK.lines.map(({ label }) => label)).toEqual(['activations', 'forecast_projections', 'goal', 'projected']);
  expect(FORECAST_LOOK.lines.map(({ name }) => name)).toEqual(['Actual', 'Forecast', 'Goal', 'Promised']);
});

function onWhite(color: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((at) => parseInt(color.slice(at, at + 2), 16) / 255)
    .map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
  return 1.05 / (0.2126 * r! + 0.7152 * g! + 0.0722 * b! + 0.05);
}

test('every line stands out from the card, and has a pattern of its own', () => {
  for (const { key, color } of FORECAST_LOOK.lines) expect(onWhite(color), key).toBeGreaterThanOrEqual(3);
  const svg = forecastLines(model, START, SIZE);
  const patterns = FORECAST_LOOK.lines.map(({ key }) => {
    const path = svg.match(new RegExp(`<path [^>]*data-line="${key}"`))![0];
    return path.match(/stroke-dasharray="([^"]+)"/)?.[1] ?? 'solid';
  });
  expect(new Set(patterns).size).toBe(FORECAST_LOOK.lines.length);
});

test('a day reads as words too, with every line that has a value', () => {
  expect(readDay(model, START, dayOf('2030-07-01')).text).toMatch(/^Jul 1, 2030\. Forecast 41\.8, Goal [\d.]+, Promised [\d.]+$/);
  expect(readDay(model, START, 10).rows.map(({ name }) => name)).toEqual(['Actual', 'Goal']);
  expect(readDay(model, { ...START, revealUntil: LAST_DAY }, LAST_DAY).text).toContain('What happened 94');
  expect(readDay(model, { ...START, mix: ALL_EXISTING }, LAST_DAY).text).toContain('With your mix');
});
