import { describe, expect, test } from 'vitest';
import { hintFor as hint, mixUpsIn, type Page } from '../../src/demos/brand-cleanup/logic/coach';
import { viewOf } from '../../src/demos/brand-cleanup/logic/finder';
import { correctPiles, planFor } from '../../src/demos/brand-cleanup/logic/match';
import { isActiveJob, reducer, START, type State } from '../../src/demos/brand-cleanup/logic/store';
import { listFrom, SHEET_START, verify, type SheetState } from '../../src/demos/brand-cleanup/logic/verify';

const settle = (state: State): State =>
  state.jobs.some(isActiveJob) ? settle(reducer(state, { type: 'tick', ms: 5000, now: 'now' })) : state;
const FIXED: SheetState = { website: 'tidewick.example', checks: { name: true, website: true, states: true, description: true }, hasLogo: true };
function hintFor(state: State, page: Page, sheet = FIXED): string {
  const text = hint(state, page, sheet);
  expect(text.split(/\s+/).length, text).toBeLessThanOrEqual(14);
  return text;
}
const load = (state: State, states: string[], sheet = FIXED) => reducer(state, { type: 'load-curated', states, list: listFrom(sheet) });
const all = planFor(correctPiles(START.brands));

test('the hint follows the visitor from the first merge to the shared list', () => {
  expect(hintFor(START, 'my-brands')).toBe('One brand, six spellings. Group the lookalikes, then check before you merge.');
  const started = reducer(START, { type: 'reassign', from: 'b02', to: 'b01' });
  expect(hintFor(started, 'my-brands')).toMatch(/^The job is running\./);
  expect(hintFor(settle(started), 'my-brands')).toMatch(/^20 more to fix\./);
  const queued = reducer(START, { type: 'run-plan', plan: all });
  expect(hintFor(queued, 'jobs')).toMatch(/^19 jobs left, one at a time\./);
  const few = settle(started);
  const two = [['b03', 'b01'], ['b04', 'b01']].reduce((state, [from, to]) => reducer(state, { type: 'reassign', from: from!, to: to! }), few);
  expect(hintFor(two, 'jobs')).toMatch(/^2 jobs left/);
  const clean = settle(queued);
  expect(hintFor(clean, 'jobs')).toBe('30 records were 9 brands. Most still have no logo.');
  expect(hintFor(clean, 'curated')).toMatch(/California/);
  const california = hintFor(load(clean, ['CA']), 'my-brands');
  expect(california).toMatch(/Only blanks.*Vesper & Thyme .*New Jersey/);
  expect(hintFor(load(clean, ['CA', 'NJ']), 'my-brands')).not.toMatch(/Vesper/);
  expect(hintFor(load(START, ['CA']), 'my-brands')).toBe('Only blanks got filled. Merge the duplicates, then load again.');
});

test('after any load, the hint claims no logo that did not arrive', () => {
  const logos = ({ brands }: State) => brands.map(({ id, logo }) => [id, logo]);
  const nevada = load(START, ['NV']);
  expect(nevada.message?.text).toBe('1 brand synced.');
  expect(logos(nevada)).toEqual(logos(START));
  expect(hintFor(nevada, 'my-brands')).not.toMatch(/logo/);
});

test('the last count is about the records from the start, and looks at the logos', () => {
  const clean = settle(reducer(START, { type: 'run-plan', plan: all }));
  const draft = { name: 'My Own', website: '', description: '', logo: undefined };
  expect(hintFor(reducer(clean, { type: 'save', draft }), 'my-brands')).toBe('30 records were 9 brands. Most still have no logo.');
  const drawn = clean.brands.reduce((state, { id, name }) => reducer(state, { type: 'save', id, draft: { ...draft, name, logo: 'tidewick' } }), clean);
  expect(hintFor(drawn, 'my-brands')).toBe('30 records were 9 brands.');
});

test('a duplicate counts until its company has one record, whichever spelling stays', () => {
  const move = (state: State, from: string, to: string) => settle(reducer(state, { type: 'reassign', from, to }));
  const first = move(START, 'b01', 'b02');
  expect(hintFor(first, 'my-brands')).toMatch(/^20 more to fix\./);
  const seven = [['b07', 'b08'], ['b13', 'b14'], ['b18', 'b20'], ['b22', 'b23'], ['b25', 'b26'], ['b28', 'b29']].reduce((state, [from, to]) => move(state, from!, to!), first);
  expect(seven.brands).toHaveLength(23);
  expect(hintFor(seven, 'my-brands')).toMatch(/^14 more to fix\./);
  const apart = viewOf(seven.brands, { level: 3, pulled: new Set(['b17', 'b21']), isPersonal: false }, true);
  expect(apart.next).toBe('place');
  const done = settle(reducer(seven, { type: 'run-plan', plan: planFor(correctPiles(seven.brands)) }));
  expect(hintFor(done, 'jobs')).toBe('30 records were 9 brands. Most still have no logo.');
});

describe('a mistake stays visible', () => {
  const wrong = settle(reducer(START, { type: 'reassign', from: 'b21', to: 'b18' }));
  const finish = (state: State) => settle(reducer(state, { type: 'run-plan', plan: planFor(correctPiles(state.brands)) }));

  test('a merge of two companies says so at once, after the cleanup, and after the load', () => {
    const cost = 'Tidewink is gone, and its 15 products say Tidewick.';
    expect(hintFor(wrong, 'my-brands')).toBe(`${cost} Reassign has no undo.`);
    const next = settle(reducer(wrong, { type: 'reassign', from: 'b02', to: 'b01' }));
    expect(hintFor(next, 'my-brands')).toMatch(/more to fix/);
    const done = finish(next);
    expect(hintFor(done, 'jobs')).toBe(`8 brands. ${cost}`);
    expect(hintFor(load(done, ['CA']), 'my-brands')).toBe(cost);
    expect(hintFor(load(done, ['CA'], SHEET_START), 'my-brands')).toBe(`${cost} Tidewick’s link is wrong too.`);
  });

  test('names the brand that holds the products now, after a second merge', () => {
    const first = settle(reducer(START, { type: 'reassign', from: 'b21', to: 'b20' }));
    expect(mixUpsIn(finish(first))).toEqual([{ gone: 'Tidewink', products: 15, now: 'Tidewick' }]);
  });

  test('counts a product once, however often it moved to a wrong name', () => {
    const move = (state: State, from: string, to: string) => settle(reducer(state, { type: 'reassign', from, to }));
    const twice = move(move(START, 'b01', 'b07'), 'b07', 'b13');
    expect(hintFor(twice, 'my-brands')).toBe('2 wrong merges: 98 products carry the wrong name. Reassign has no undo.');
    const back = move(move(START, 'b01', 'b07'), 'b07', 'b02');
    expect(hintFor(back, 'my-brands')).toBe('2 wrong merges: 86 products carry the wrong name. Reassign has no undo.');
  });

  test('counts more than one', () => {
    const both = finish(settle(reducer(wrong, { type: 'reassign', from: 'b17', to: 'b13' })));
    expect(hintFor(both, 'jobs')).toBe('7 brands. 2 wrong merges: 33 products carry the wrong name.');
  });

  test('a wrong link in the sheet reaches the store, and a new load does not replace it', () => {
    const clean = finish(START);
    expect(hintFor(clean, 'curated', SHEET_START)).toMatch(/isn’t verified yet/);
    const loaded = load(clean, ['CA'], SHEET_START);
    const tidewick = ({ brands }: State) => brands.find(({ name }) => name === 'Tidewick');
    expect(tidewick(loaded)).toMatchObject({ website: 'tidewink.example', isCurated: true });
    expect(tidewick(loaded)?.logo).toBeUndefined();
    expect(hintFor(loaded, 'my-brands')).toMatch(/links to another company/);
    const again = load(loaded, ['CA']);
    expect(again.message?.text).toBe('1 brand synced.');
    expect(tidewick(again)).toMatchObject({ website: 'tidewink.example', logo: 'tidewick' });
  });

  test('a right link without a logo points back to the sheet', () => {
    const sheet = verify(SHEET_START, { type: 'fix-website' });
    expect(hintFor(load(finish(START), ['CA'], sheet), 'my-brands')).toBe('Tidewick got no logo. Finish its row in Verify.');
  });
});
