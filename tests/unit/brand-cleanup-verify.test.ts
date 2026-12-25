import { describe, expect, test } from 'vitest';
import { CURATED } from '../../src/demos/brand-cleanup/data/brands';
import { siteAt, summaryOf } from '../../src/demos/brand-cleanup/logic/sheet';
import { noteFor, SHEET_START, toneOf, verify, type SheetAction, type SheetState } from '../../src/demos/brand-cleanup/logic/verify';

const run = (...actions: SheetAction[]): SheetState => actions.reduce(verify, SHEET_START);
const tick = (check: 'name' | 'website' | 'states' | 'description'): SheetAction => ({ type: 'tick', check });
const ALL = [tick('name'), tick('website'), tick('states'), tick('description')];

describe('the sheet’s own rules', () => {
  test('a row is plain, then yellow with four checks, then green with a logo', () => {
    expect(toneOf(run({ type: 'fix-website' }, ...ALL.slice(1)))).toBe('plain');
    expect(toneOf(run({ type: 'fix-website' }, ...ALL))).toBe('yellow');
    expect(toneOf(run({ type: 'fix-website' }, ...ALL, { type: 'add-logo' }))).toBe('green');
  });

  test('a logo alone colors nothing', () => {
    expect(toneOf(run({ type: 'add-logo' }))).toBe('plain');
  });

  test('the dashboard counts every row and turns to 100% at the end', () => {
    expect(summaryOf(SHEET_START)).toEqual([
      { label: 'Name Verified', count: 9, percent: 90 },
      { label: 'Website Verified', count: 9, percent: 90 },
      { label: 'Description Verified', count: 9, percent: 90 },
      { label: 'States Verified', count: 9, percent: 90 },
      { label: 'Logo Uploaded', count: 9, percent: 90 },
      { label: 'Total Completed', count: 9, percent: 90 },
    ]);
    const yellow = summaryOf(run({ type: 'fix-website' }, ...ALL));
    expect(yellow.filter(({ percent }) => percent < 100).map(({ label }) => label)).toEqual(['Logo Uploaded']);
    const done = summaryOf(run({ type: 'fix-website' }, ...ALL, { type: 'add-logo' }));
    expect(done.every(({ count, percent }) => count === CURATED.length && percent === 100)).toBe(true);
  });
});

describe('the wrong website', () => {
  test('the open row starts on the other company’s website', () => {
    expect(SHEET_START.website).toBe('tidewink.example');
    expect(siteAt(SHEET_START.website)?.name).toBe('Tidewink');
  });

  test('the sheet accepts a wrong tick, and the note says who pays for it', () => {
    const wrong = run(tick('website'));
    expect(wrong.checks.website).toBe(true);
    expect(noteFor(wrong)).toMatch(/stores get that link/);
    const green = run(...ALL, { type: 'add-logo' });
    expect(toneOf(green)).toBe('green');
    expect(noteFor(green)).toMatch(/^Green, and wrong\./);
  });

  test('a new website takes the old tick away, because nobody has checked it yet', () => {
    const fixed = run(tick('website'), tick('name'), { type: 'fix-website' });
    expect(fixed.website).toBe('tidewick.example');
    expect(fixed.checks).toMatchObject({ website: false, name: true });
  });

  test('every website in the sheet opens', () => {
    for (const { website, name } of CURATED) expect(siteAt(website)?.name).toBe(name);
  });
});

test('the note leads from the wrong site to the load', () => {
  expect(noteFor(SHEET_START)).toMatch(/really Tidewick’s\?$/);
  expect(noteFor(run({ type: 'fix-website' }))).toMatch(/Tick/);
  expect(noteFor(run({ type: 'fix-website' }, ...ALL))).toMatch(/yellow/);
  expect(noteFor(run({ type: 'fix-website' }, ...ALL, { type: 'add-logo' }))).toMatch(/^All ten are verified\./);
});
