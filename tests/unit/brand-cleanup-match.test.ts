import { describe, expect, test } from 'vitest';
import { BELONGS_TO, NOTES, SELLS, START_BRANDS } from '../../src/demos/brand-cleanup/data/brands';
import { correctPiles, isMixed, isOneTypoAway, keeperOf, leftovers, pilesAt, planFor, type Pile } from '../../src/demos/brand-cleanup/logic/match';
import { extrasLeft } from '../../src/demos/brand-cleanup/logic/owners';

const idsOf = (piles: readonly Pile[]) =>
  piles.filter((pile) => pile.length > 1).map((pile) => pile.map(({ id }) => id).toSorted().join(' ')).toSorted();
const pairsOf = (pile: Pile) => pile.flatMap((a, index) => pile.slice(index + 1).map((b) => [a, b] as const));
const isSameCompany = (a: string, b: string) => (BELONGS_TO[a] ?? a) === (BELONGS_TO[b] ?? b);

describe('the invented list', () => {
  test('has 30 records and 688 products', () => {
    expect(START_BRANDS).toHaveLength(30);
    expect(START_BRANDS.reduce((sum, { products }) => sum + products, 0)).toBe(688);
    expect(extrasLeft(START_BRANDS)).toBe(21);
  });
});

describe('pilesAt', () => {
  test.each([
    { level: 0, brandsLeft: 30, correctPairs: 0, wrongPairs: 0, groups: [] },
    { level: 1, brandsLeft: 26, correctPairs: 4, wrongPairs: 0, groups: ['b01 b02', 'b07 b08', 'b13 b15', 'b22 b24'] },
    {
      level: 2, brandsLeft: 20, correctPairs: 11, wrongPairs: 2,
      groups: ['b01 b02 b03', 'b07 b08 b10', 'b13 b15 b17', 'b18 b19', 'b22 b24', 'b25 b26', 'b28 b30'],
    },
    {
      level: 3, brandsLeft: 14, correctPairs: 25, wrongPairs: 6,
      groups: ['b01 b02 b03 b04 b05', 'b07 b08 b09 b10', 'b13 b14 b15 b17', 'b18 b19 b20 b21', 'b22 b24', 'b25 b26', 'b28 b30'],
    },
  ])('level $level leaves $brandsLeft brands', ({ level, brandsLeft, correctPairs, wrongPairs, groups }) => {
    const piles = pilesAt(START_BRANDS, level);
    expect(piles).toHaveLength(brandsLeft);
    expect(idsOf(piles)).toEqual(groups);
    const pairs = piles.flatMap(pairsOf);
    const correct = pairs.filter(([a, b]) => isSameCompany(a.id, b.id));
    expect(correct).toHaveLength(correctPairs);
    expect(pairs.length - correct.length).toBe(wrongPairs);
  });

  test('does not depend on the order of the list', () => {
    expect(idsOf(pilesAt(START_BRANDS.toReversed(), 3))).toEqual(idsOf(pilesAt(START_BRANDS, 3)));
  });

  test('joins two different companies twice, until someone pulls them apart', () => {
    const mixed = pilesAt(START_BRANDS, 3).filter(isMixed);
    expect(mixed.map((pile) => pile.flatMap(({ id }) => SELLS[id] ?? []))).toEqual([
      ['pre-rolls', 'pocket tins'],
      ['cartridges', 'gummies'],
    ]);
    const apart = pilesAt(START_BRANDS, 3, new Set(['b17', 'b21']));
    expect(apart.filter(isMixed)).toEqual([]);
    expect(apart).toHaveLength(16);
  });

  test('the wrong name out of a mixed pile leaves it mixed', () => {
    expect(pilesAt(START_BRANDS, 3, new Set(['b13'])).filter(isMixed)).toHaveLength(2);
  });
});

describe('isOneTypoAway', () => {
  test.each([
    ['tidewick', 'tidewink', true],
    ['tidewick', 'tidewik', true],
    ['lanternfig', 'lanternfgi', true],
    ['lanternfig', 'lantrenfig', true],
    ['lanternfgi', 'lantrenfig', false],
    ['kettles', 'kettles', true],
    ['mossotter', 'mossotters', true],
    ['mossotter', 'mossottersx', false],
    ['drplumhollow', 'doctorplumhollow', false],
  ])('%s and %s: %s', (a, b, expected) => {
    expect(isOneTypoAway(a, b)).toBe(expected);
    expect(isOneTypoAway(b, a)).toBe(expected);
  });
});

describe('what a person decides', () => {
  const piles = correctPiles(START_BRANDS);

  test('ends with 9 brands, each kept under the name with a website', () => {
    expect(piles.map((pile) => [keeperOf(pile).name, pile.reduce((sum, { products }) => sum + products, 0)])).toEqual([
      ['Dr. Plumhollow', 29],
      ['Lanternfig', 239],
      ['Moss Otter', 133],
      ['Nine Kettles', 63],
      ['Quill & Brook', 18],
      ['Quillbrook', 98],
      ['Tidewick', 45],
      ['Tidewink', 15],
      ['Vesper & Thyme', 48],
    ]);
    expect(piles.some(isMixed)).toBe(false);
  });

  test('needs 19 reassignments and 2 deletions, and moves 350 products', () => {
    const { moves, empty } = planFor(piles);
    expect(moves).toHaveLength(19);
    expect(empty).toEqual(['b24', 'b19']);
    const productsOf = (id: string) => START_BRANDS.find((brand) => brand.id === id)!.products;
    expect(moves.reduce((sum, [from]) => sum + productsOf(from), 0)).toBe(350);
  });

  test('has a reason for each of the 7 names that spelling cannot place', () => {
    const left = leftovers(pilesAt(START_BRANDS, 3, new Set(['b17', 'b21'])));
    expect(left.map(({ id }) => id).toSorted()).toEqual(Object.keys(NOTES).toSorted());
  });
});
