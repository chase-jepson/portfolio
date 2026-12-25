import { describe, expect, test } from 'vitest';
import { SLIDES, type Slide } from '../../src/demos/winston-adoption/data/slides';
import { leftOutFor, nextIndex, rotationFor, secondsFor } from '../../src/demos/winston-adoption/logic/rotation';
import { isPaused, statusLine, withReason } from '../../src/demos/winston-adoption/logic/pause';
import { charactersAt } from '../../src/demos/winston-adoption/logic/typing';

const ids = (slides: readonly Slide[]) => slides.map(({ id }) => id);
const JOBS_AND_HELLO = ['pricing', 'vendor', 'audit', 'hello'];

describe('who sees which slide', () => {
  test('a store that sells online sees the search slide first, and no holiday recap', () => {
    expect(ids(rotationFor(SLIDES, { sellsOnline: true }))).toEqual(['search-gaps', ...JOBS_AND_HELLO]);
  });

  test('a store that sells only in its shops sees the holiday recap first, and no search slide', () => {
    expect(ids(rotationFor(SLIDES, { sellsOnline: false }))).toEqual(['holiday-recap', ...JOBS_AND_HELLO]);
  });

  test('a store we know nothing about sees the general version', () => {
    expect(ids(rotationFor(SLIDES, { sellsOnline: null }))).toEqual(ids(rotationFor(SLIDES, { sellsOnline: false })));
  });

  test('both stores get the same number of slides, so the dots never change', () => {
    expect(rotationFor(SLIDES, { sellsOnline: true })).toHaveLength(rotationFor(SLIDES, { sellsOnline: false }).length);
  });

  test('the notes can say which slide each store doesn’t get', () => {
    expect(ids(leftOutFor(SLIDES, { sellsOnline: true }))).toEqual(['holiday-recap']);
    expect(ids(leftOutFor(SLIDES, { sellsOnline: false }))).toEqual(['search-gaps']);
  });

  test('a slide that replaces another only works for its own audience', () => {
    const extra: Slide = { ...SLIDES[2]!, id: 'extra', audience: 'sells-online', replaces: 'pricing' };
    expect(ids(rotationFor([...SLIDES, extra], { sellsOnline: false }))).toContain('pricing');
    expect(ids(rotationFor([...SLIDES, extra], { sellsOnline: true }))).not.toContain('pricing');
  });
});

describe('how long each slide stays', () => {
  test('the campaign slide that opens the page stays 20 seconds, every other slide 10', () => {
    const rotation = rotationFor(SLIDES, { sellsOnline: false });
    expect(rotation.map((_, index) => secondsFor(rotation, index))).toEqual([20, 10, 10, 10, 10]);
  });

  test('a first slide that is not a campaign gets 10 seconds', () => {
    const rotation = SLIDES.filter((slide) => slide.kind !== 'campaign');
    expect(secondsFor(rotation, 0)).toBe(10);
  });

  test('after the last slide, back to the first', () => {
    expect([nextIndex(0, 6), nextIndex(4, 6), nextIndex(5, 6)]).toEqual([1, 5, 0]);
    expect(nextIndex(0, 0)).toBe(0);
  });
});

describe('what pauses the rotation', () => {
  test('a reason can be added and taken away without changing the others', () => {
    const open = withReason([], 'example', true);
    const both = withReason(open, 'keyboard', true);
    expect(both).toEqual(['example', 'keyboard']);
    expect(withReason(both, 'example', false)).toEqual(['keyboard']);
    expect(withReason(withReason(both, 'example', false), 'keyboard', false)).toEqual([]);
    expect(open).toEqual(['example']);
  });

  test('with no reason it runs, and the notes say how long the slide stays', () => {
    expect(isPaused([])).toBe(false);
    expect(statusLine([], 0, 20)).toBe('Slide 1. It stays 20 seconds.');
  });

  test('less motion wins over every other reason', () => {
    expect(isPaused(['off-screen'])).toBe(true);
    expect(statusLine(['keyboard', 'reduced-motion'], 2, 10)).toBe('Not rotating: your device asks for less motion.');
    expect(statusLine(['keyboard', 'example'], 2, 10)).toBe('Paused while the example is open.');
  });
});

describe('the request types itself', () => {
  test('one character every 16 ms, and never more than the text', () => {
    expect([charactersAt(0, 50), charactersAt(16, 50), charactersAt(161, 50), charactersAt(10_000, 50)]).toEqual([0, 1, 10, 50]);
  });
});
