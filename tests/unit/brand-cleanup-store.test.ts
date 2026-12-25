import { CURATED } from '../../src/demos/brand-cleanup/data/brands';
import { describe, expect, test } from 'vitest';
import { actionsFor, draftErrors, isActiveJob, reducer, START, type Action, type State } from '../../src/demos/brand-cleanup/logic/store';
import { erasedByFirstRule } from '../../src/demos/brand-cleanup/logic/rule';
import { correctPiles, planFor } from '../../src/demos/brand-cleanup/logic/match';
import { extrasLeft } from '../../src/demos/brand-cleanup/logic/owners';

const NOW = 'Mon, Dec 21, 2:00 PM';
const run = (state: State, ...actions: Action[]) => actions.reduce(reducer, state);
const brandOf = (state: State, name: string) => state.brands.find((brand) => brand.name === name);

function settle(state: State): State {
  let next = state;
  for (let step = 0; next.jobs.some(isActiveJob); step += 1) {
    if (step > 2000) throw new Error('a job never ends');
    next = reducer(next, { type: 'tick', ms: 100, now: NOW });
    expect(next.jobs.filter(({ status }) => status === 'In Progress').length).toBeLessThanOrEqual(1);
  }
  return next;
}

describe('reassign', () => {
  const started = run(START, { type: 'reassign', from: 'b02', to: 'b01' });

  test('starts a job, and leaves the list alone until it ends', () => {
    expect(started.message).toMatchObject({ text: 'Reassignment started.', hasJob: true });
    expect(started.jobs[0]).toMatchObject({ before: 'LANTERNFIG', after: 'Lanternfig', products: 148, status: 'Queued', progress: 0 });
    const halfway = run(started, { type: 'tick', ms: 1200, now: NOW });
    expect(halfway.jobs[0]).toMatchObject({ status: 'In Progress', start: NOW, complete: '' });
    expect(brandOf(halfway, 'LANTERNFIG')).toBeDefined();
  });

  test('moves the products and the collections, then deletes the old brand', () => {
    const done = settle(started);
    expect(done.jobs[0]).toMatchObject({ status: 'Completed', progress: 1, complete: NOW });
    expect(brandOf(done, 'LANTERNFIG')).toBeUndefined();
    expect(brandOf(done, 'Lanternfig')).toMatchObject({ products: 160, collections: 2 });
    expect(done.brands).toHaveLength(29);
    expect(extrasLeft(done.brands)).toBe(20);
  });

  test('puts the next ones in line, and names their place', () => {
    const second = run(started, { type: 'reassign', from: 'b03', to: 'b01' });
    expect(second.message?.text).toBe('Reassignment queued at position 1.');
    const third = run(second, { type: 'reassign', from: 'b04', to: 'b01' });
    expect(third.message?.text).toBe('Reassignment queued at position 2.');
    expect(brandOf(settle(third), 'Lanternfig')?.products).toBe(12 + 148 + 31 + 3);
  });

  test('fails when the other brand is gone, and keeps the old one', () => {
    const lost = settle(run(started, { type: 'reassign', from: 'b03', to: 'b02' }));
    expect(lost.jobs[0]).toMatchObject({ before: 'Lantern Fig', status: 'Failed' });
    expect(brandOf(lost, 'Lantern Fig')?.products).toBe(31);
  });

  test('skips a job when the old brand is already gone', () => {
    const twice = settle(run(started, { type: 'reassign', from: 'b02', to: 'b07' }));
    expect(twice.jobs[0]).toMatchObject({ after: 'Moss Otter', status: 'Skipped' });
    expect(brandOf(twice, 'Moss Otter')?.products).toBe(86);
  });
});

test('the whole plan runs one by one and leaves 9 brands with all 688 products', () => {
  const queued = run(START, { type: 'run-plan', plan: planFor(correctPiles(START.brands)) });
  expect(queued.jobs.filter(isActiveJob)).toHaveLength(19);
  expect(queued.brands).toHaveLength(28);
  const done = settle(queued);
  expect(done.brands.map(({ name }) => name).toSorted()).toEqual([
    'Dr. Plumhollow', 'Lanternfig', 'Moss Otter', 'Nine Kettles', 'Quill & Brook', 'Quillbrook', 'Tidewick', 'Tidewink', 'Vesper & Thyme',
  ]);
  expect(done.brands.reduce((sum, { products }) => sum + products, 0)).toBe(688);
  expect(done.jobs.every(({ status }) => status === 'Completed')).toBe(true);
});

describe('load curated brands', () => {
  const clean = settle(run(START, { type: 'run-plan', plan: planFor(correctPiles(START.brands)) }));
  const loaded = run(clean, { type: 'load-curated', states: ['CA'], list: CURATED });

  test('fills the blanks of six brands and adds one', () => {
    expect(loaded.message?.text).toBe('7 brands synced.');
    expect(loaded.brands).toHaveLength(10);
    expect(loaded.brands.filter(({ isCurated }) => isCurated).map(({ name }) => name).toSorted()).toEqual([
      'Dr. Plumhollow', 'Fennel & Fog', 'Lanternfig', 'Moss Otter', 'Nine Kettles', 'Quillbrook', 'Tidewick',
    ]);
    expect(brandOf(loaded, 'Lanternfig')).toMatchObject({ logo: 'lanternfig', description: "Small-batch extracts pressed the day they’re picked.", products: 239 });
    expect(brandOf(loaded, 'Fennel & Fog')).toMatchObject({ products: 0, website: 'fennelandfog.example' });
  });

  test("keeps the store's own words, and leaves another state's brand alone", () => {
    expect(brandOf(loaded, 'Quillbrook')).toMatchObject({ description: 'Our best-selling pre-roll brand. Ask about the seasonal box.', logo: 'quillbrook' });
    expect(brandOf(loaded, 'Vesper & Thyme')).toMatchObject({ isCurated: false, description: '' });
    expect(brandOf(loaded, 'Vesper & Thyme')?.logo).toBeUndefined();
  });

  test('a store’s own website and logo stay, where my first rule replaced both', () => {
    expect(brandOf(loaded, 'Nine Kettles')).toMatchObject({ website: 'wickerby.example/nine-kettles', logo: 'nine-kettles', isCurated: true });
    expect(brandOf(loaded, 'Moss Otter')).toMatchObject({ website: 'mossotter.example', logo: 'moss-otter-store', isCurated: true });
    expect(erasedByFirstRule(loaded.brands)).toEqual([
      { brand: 'Moss Otter', field: 'logo', own: 'moss-otter-store', shared: 'moss-otter' },
      { brand: 'Nine Kettles', field: 'website', own: 'wickerby.example/nine-kettles', shared: 'ninekettles.example' },
    ]);
    expect(erasedByFirstRule(clean.brands)).toEqual([]);
  });

  test('has nothing to do the second time', () => {
    const again = run(loaded, { type: 'load-curated', states: ['CA'], list: CURATED });
    expect(again.message?.text).toBe('No brands synced.');
    expect(again.brands).toEqual(loaded.brands);
  });

  test('a renamed curated brand and a second load never share a record, so a merge makes no products', () => {
    const total = (state: State) => state.brands.reduce((sum, { products }) => sum + products, 0);
    const first = run(START, { type: 'load-curated', states: ['CA'], list: CURATED });
    const { id, website, description, logo } = brandOf(first, 'Fennel & Fog')!;
    const renamed = run(first, { type: 'save', id, draft: { name: 'Fog', website, description, logo } });
    const again = run(renamed, { type: 'load-curated', states: ['CA'], list: CURATED });
    const ids = again.brands.map((brand) => brand.id);
    expect(new Set(ids).size).toBe(ids.length);
    const done = settle(run(again, { type: 'reassign', from: 'b02', to: brandOf(again, 'Fog')!.id }));
    expect(total(done)).toBe(688);
    expect(done.brands.filter(({ name }) => name === 'Fog').map(({ products }) => products)).toEqual([148]);
  });

  test('before the cleanup, only one of the six spellings gets the logo', () => {
    const early = run(START, { type: 'load-curated', states: ['CA'], list: CURATED });
    expect(early.brands.filter(({ logo }) => logo === 'lanternfig').map(({ name }) => name)).toEqual(['Lanternfig']);
  });

  test('ignores capitals when it matches', () => {
    const shouting = run({ ...START, brands: START.brands.filter(({ id }) => id === 'b02') }, { type: 'load-curated', states: ['MI'], list: CURATED });
    expect(brandOf(shouting, 'LANTERNFIG')).toMatchObject({ isCurated: true, website: 'lanternfig.example' });
    expect(brandOf(shouting, 'Lanternfig')).toBeUndefined();
  });
});

describe('the row menu hides what cannot work', () => {
  const [full, empty] = [brandOf(START, 'LANTERNFIG')!, brandOf(START, 'Tide Wick')!];
  test.each([
    ['a brand with products', full, 30, ['edit', 'reassign', 'deactivate']],
    ['an empty brand', empty, 30, ['edit', 'deactivate', 'delete']],
    ['an inactive brand', { ...full, isActive: false }, 30, ['edit', 'reassign', 'activate']],
    ['the only brand', full, 1, ['edit', 'deactivate']],
  ] as const)('%s', (_name, brand, count, expected) => {
    expect(actionsFor(brand, count)).toEqual(expected);
  });
});

describe('delete, deactivate, and save', () => {
  test('deletes empty brands and skips the others', () => {
    const next = run(START, { type: 'delete', ids: ['b19', 'b24', 'b01'] });
    expect(next.brands).toHaveLength(28);
    expect(next.message?.text).toBe('Brands deleted.');
    expect(run(START, { type: 'delete', ids: ['b01'] })).toMatchObject({
      brands: START.brands,
      message: { text: "Reassign this brand's products before deleting it." },
    });
  });

  test('a deactivated brand keeps its products', () => {
    const next = run(START, { type: 'set-active', ids: ['b21'], isActive: false });
    expect(brandOf(next, 'Tidewink')).toMatchObject({ isActive: false, products: 15 });
  });

  test('saves a new brand and an edit', () => {
    const draft = { name: ' Copper Heron ', website: '', description: '' };
    const added = run(START, { type: 'save', draft });
    expect(brandOf(added, 'Copper Heron')).toMatchObject({ products: 0, isActive: true });
    const edited = run(added, { type: 'save', id: 'b01', draft: { ...draft, name: 'Lanternfig Co' } });
    expect(brandOf(edited, 'Lanternfig Co')).toMatchObject({ id: 'b01', products: 12 });
    expect(edited.message?.text).toBe('Brand saved.');
  });
});

test('two brands that are added after a message closes get different ids', () => {
  const add = (name: string): Action => ({ type: 'save', draft: { name, website: '', description: '' } });
  const next = run(START, add('One'), { type: 'close-message' }, add('Two'));
  expect(new Set(next.brands.map(({ id }) => id)).size).toBe(32);
});

describe('draftErrors', () => {
  const draft = { name: 'New one', website: '', description: '' };
  test.each([
    ['a new name', draft, undefined, {}],
    ['a name that exists, in other capitals', { ...draft, name: 'moss OTTER' }, undefined, { name: 'A brand with this name already exists' }],
    ['one of two spellings that already exist', { ...draft, name: 'LANTERNFIG' }, 'b02', {}],
    ['a rename to a name that exists', { ...draft, name: 'lanternfig' }, 'b03', { name: 'A brand with this name already exists' }],
    ['a website', { ...draft, website: 'https://lanternfig.example/' }, undefined, {}],
    ['something else', { ...draft, website: 'lanternfig' }, undefined, { website: 'Enter a valid website URL' }],
  ])('%s', (_name, values, id, expected) => {
    expect(draftErrors(START.brands, values, id)).toEqual({ name: undefined, website: undefined, ...expected });
  });
});

test('start over brings everything back', () => {
  expect(run(START, { type: 'delete', ids: ['b19'] }, { type: 'start-over' })).toEqual(START);
});
