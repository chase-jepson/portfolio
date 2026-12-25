import { describe, expect, test } from 'vitest';
import { START_BRANDS } from '../../src/demos/brand-cleanup/data/brands';
import { costOf, FINDER_START, viewOf, type FinderState } from '../../src/demos/brand-cleanup/logic/finder';
import { START } from '../../src/demos/brand-cleanup/logic/store';

const view = (state: Partial<FinderState>, isChecked = true) => viewOf(START_BRANDS, { ...FINDER_START, ...state }, isChecked);
const topOf = (state: Partial<FinderState>, count: number) => view(state).piles.slice(0, count).map(([first]) => first!.name);

describe('the lookalike panel', () => {
  test('the new piles show before the red marks', () => {
    expect(view({ level: 3 }, false)).toMatchObject({ mixed: [], text: 'Down to 14 brands. That was quick.' });
    expect(view({ level: 3 }).text).toMatch(/^Wait\. 2 piles mix different companies\./);
    expect(view({ level: 2 }).text).toMatch(/^Wait\. One pile mixes different companies\. Pull out/);
  });

  test('the two mixed piles go to the top, and no button can merge them', () => {
    expect(topOf({ level: 3 }, 2)).toEqual(['Quillbrook', 'Tidewick']);
    expect(view({ level: 3 }).next).toBeUndefined();
    expect(view({ level: 3, pulled: new Set(['b17']) }).next).toBeUndefined();
  });

  test('after both are apart, a person places the last 7 names', () => {
    const apart = view({ level: 3, pulled: new Set(['b17', 'b21']) });
    expect(apart).toMatchObject({ mixed: [], next: 'place', text: 'Spelling gets you to 16 brands. A person places the last 7.' });
    expect(apart.piles.slice(0, 7).flat().map(({ id }) => id).toSorted()).toEqual(apart.left.map(({ id }) => id).toSorted());
  });

  test('ends with 9 brands, ready to reassign', () => {
    const done = view({ level: 3, pulled: new Set(['b17', 'b21']), isPersonal: true });
    expect(done.piles).toHaveLength(9);
    expect(done).toMatchObject({ next: 'run', text: '9 brands. The computer placed 14 names, a person 7.' });
  });

  test('a level without a mix-up points to the next one', () => {
    expect(view({ level: 1 }).text).toBe('26 brands, and no mix-ups. Go one step further.');
    expect(view({}).text).toMatch(/^Move the slider/);
  });
});

describe('what a wrong merge costs', () => {
  test('names each company that disappears, and where its products go', () => {
    const { mixed } = view({ level: 3 });
    expect(costOf(mixed, START).map(({ gone, products, kept }) => [gone, products, kept.name])).toEqual([
      ['Quill & Brook', 18, 'Quillbrook'],
      ['Tidewink', 15, 'Tidewick'],
    ]);
  });

  test('counts every product under another name, when the pulled record was the wrong one', () => {
    const { mixed } = view({ level: 3, pulled: new Set(['b13', 'b18']) });
    expect(mixed).toHaveLength(2);
    expect(costOf(mixed, START).map(({ gone, products, kept }) => [gone, products, kept.name])).toEqual([
      ['Quillbrook', 29, 'Quill & Brook'],
      ['Tidewick', 5, 'Tidewink'],
    ]);
  });

  test('a pile of one company costs nothing', () => {
    expect(costOf(view({ level: 1 }).piles, START)).toEqual([]);
  });
});
