import { describe, expect, test } from 'vitest';
import { CURATED, type Brand } from '../../src/demos/brand-cleanup/data/brands';
import { hintFor, mixUpsIn } from '../../src/demos/brand-cleanup/logic/coach';
import { costOf, viewOf } from '../../src/demos/brand-cleanup/logic/finder';
import { correctPiles, isMixed, pilesAt, planFor } from '../../src/demos/brand-cleanup/logic/match';
import { extrasLeft, misplacedIn } from '../../src/demos/brand-cleanup/logic/owners';
import { isActiveJob, reducer, START, type State } from '../../src/demos/brand-cleanup/logic/store';
import { SHEET_START } from '../../src/demos/brand-cleanup/logic/verify';

const COMPANIES: Readonly<Record<string, readonly string[]>> = {
  Lanternfig: ['Lanternfig', 'LANTERNFIG', 'Lantern Fig', 'Lanternfgi', 'Lantrenfig', 'Lanternfig Extracts'],
  'Moss Otter': ['Moss Otter', 'moss otter', 'Moss Oter', 'Moss-Otter', 'Moss Otter Farms', 'Moss Otter x Lanternfig'],
  Quillbrook: ['Quillbrook', 'Quilbrook', 'QUILLBROOK', 'Quillbrook Co.'],
  'Quill & Brook': ['Quill & Brook'],
  Tidewick: ['Tidewick', 'Tide Wick', 'Tidewik'],
  Tidewink: ['Tidewink'],
  'Nine Kettles': ['Nine Kettles', '9 Kettles', 'NINE KETTLES'],
  'Dr. Plumhollow': ['Dr. Plumhollow', 'Dr Plumhollow', 'Doctor Plumhollow'],
  'Vesper & Thyme': ['Vesper & Thyme', 'Vesper and Thyme', 'Vesper+Thyme'],
};
const companyByName = (name: string) => Object.keys(COMPANIES).find((company) => COMPANIES[company]!.includes(name)) ?? name;
const duplicatesByHand = (brands: readonly Brand[]) => brands.length - new Set(brands.map(({ name }) => companyByName(name))).size;

const settle = (state: State): State =>
  state.jobs.some(isActiveJob) ? settle(reducer(state, { type: 'tick', ms: 5000, now: 'now' })) : state;
const idOf = ({ brands }: State, name: string) => brands.find((brand) => brand.name === name)!.id;
const merge = (state: State, from: string, to: string) => settle(reducer(state, { type: 'reassign', from: idOf(state, from), to: idOf(state, to) }));
const load = (state: State) => reducer(state, { type: 'load-curated', states: ['CA', 'CO', 'MI', 'NJ', 'NV'], list: CURATED });
const finish = (state: State) => settle(reducer(state, { type: 'run-plan', plan: planFor(correctPiles(state.brands)) }));

const KEPT = Object.entries(COMPANIES).flatMap(([company, names]) => names.slice(1).map((kept) => ({ company, kept })));

const keep = merge;
const keepOnly = (state: State, company: string, kept: string) =>
  COMPANIES[company]!.filter((name) => name !== kept).reduce((now, name) => {
    const isEmpty = now.brands.find((brand) => brand.name === name)!.products === 0;
    return isEmpty ? reducer(now, { type: 'delete', ids: [idOf(now, name)] }) : merge(now, name, kept);
  }, state);

describe('a company stays one company after a load', () => {
  test.each(KEPT)('$company, kept as $kept', ({ company, kept }) => {
    const mergedFirst = load(keep(START, company, kept));
    const loadedFirst = load(keep(load(START), company, kept));
    const onlyOne = load(keepOnly(START, company, kept));
    for (const state of [mergedFirst, load(mergedFirst), loadedFirst, load(loadedFirst), onlyOne]) {
      expect(extrasLeft(state.brands)).toBe(duplicatesByHand(state.brands));
      const mixed = [1, 2, 3].flatMap((level) => pilesAt(state.brands, level).filter(isMixed));
      for (const pile of mixed) expect(new Set(pile.map(({ name }) => companyByName(name))).size).toBeGreaterThan(1);
      const done = finish(state);
      expect(done.brands.map(({ name }) => companyByName(name)).toSorted()).toEqual([...new Set(done.brands.map(({ name }) => companyByName(name)))].toSorted());
      expect(misplacedIn(done)).toBe(0);
      expect(mixUpsIn(done)).toEqual([]);
      const again = load(done);
      expect(again.brands).toHaveLength(done.brands.length);
      expect(extrasLeft(again.brands)).toBe(0);
    }
  });

  test.each(CURATED.map(({ name }) => name))('%s counts once when a load adds it a second time', (name) => {
    const first = load(finish(START));
    const renamed = reducer(first, { type: 'save', id: idOf(first, name), draft: { name: 'Another Name', website: '', description: '', logo: undefined } });
    const second = load(renamed);
    expect(second.brands).toHaveLength(first.brands.length + 1);
    expect(extrasLeft(second.brands)).toBe(1);
  });

  test('Dr Plumhollow and the loaded Dr. Plumhollow are no mix-up, in the panel or in the hint', () => {
    const state = load(merge(START, 'Dr. Plumhollow', 'Dr Plumhollow'));
    const { mixed } = viewOf(state.brands, { level: 2, pulled: new Set(), isPersonal: false }, true);
    expect(mixed.map((pile) => pile.map(({ name }) => name).toSorted())).toEqual([['QUILLBROOK', 'Quill & Brook', 'Quillbrook']]);
    expect(costOf(mixed, state).reduce((sum, { products }) => sum + products, 0)).toBe(18);
    const kept = load(finish(merge(START, 'Dr. Plumhollow', 'Dr Plumhollow')));
    expect(extrasLeft(kept.brands)).toBe(1);
    expect(hintFor(kept, 'my-brands', SHEET_START)).toBe('Only blanks got filled. Merge the duplicates, then load again.');
    expect(hintFor(merge(kept, 'Dr Plumhollow', 'Dr. Plumhollow'), 'my-brands', SHEET_START)).not.toMatch(/is gone/);
  });
});
