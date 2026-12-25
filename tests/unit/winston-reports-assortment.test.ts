import { describe, expect, test } from 'vitest';
import { categoryCounts, insight, rangeCounts, sizesOf, sliceOf, typeCounts, typeSupport } from '../../src/demos/winston-reports/assortment/counts';
import { found } from '../../src/demos/winston-reports/assortment/list';
import { sortedRows, tipOf } from '../../src/demos/winston-reports/assortment/market';
import { brandRows, productRows } from '../../src/demos/winston-reports/assortment/popular';
import { START } from '../../src/demos/winston-reports/assortment/state';
import { difference, packageOf, sliceTitle } from '../../src/demos/winston-reports/assortment/words';
import { NEARBY, PRODUCTS, menuOf } from '../../src/demos/winston-reports/market/menus';

const short = (rows: readonly { name: string; yours: number; typical: number; carriers: number }[]) => rows.map(({ name, yours, typical, carriers }) => [name, yours, typical, carriers]);

describe('counts by category and type', () => {
  test('each category has your items, the middle count nearby, and the stores that carry it', () => {
    expect(short(categoryCounts())).toEqual([
      ['Concentrates', 7, 4.5, 6], ['Drinks', 7, 6, 6], ['Edibles', 10, 7, 6], ['Flower', 22, 8.5, 6], ['Pre-rolls', 11, 8, 6], ['Topicals', 2, 1, 5], ['Vapes', 10, 7, 6],
    ]);
  });

  test('a store with items of no known type is left out of the comparison by type, and "Unknown" comes last', () => {
    const { stores, leftOut } = typeSupport('Edibles');
    expect(stores).toHaveLength(3);
    expect(leftOut.map(({ store, unknown }) => [store.name, unknown])).toEqual([['Copperfinch Collective', 1], ['Inkwell & Thistle', 1], ['Saltbrick Supply', 1]]);
    const rows = typeCounts('Edibles');
    expect(rows.map(({ name, yours }) => [name, yours])).toEqual([['Baked goods', 0], ['Caramels', 1], ['Chocolates', 1], ['Gummies', 3], ['Mints', 2], ['Unknown', 3]]);
    expect(rows.map(({ stores: of }) => of.length)).toEqual([3, 3, 3, 3, 3, 6]);
  });

  test('the insight on flower: 22 items, 32% of the menu, and 8 to 10.5 items in the middle half', () => {
    const { yours, typical, share, typicalShare, middle } = insight('Flower');
    expect([yours, typical, Math.round(share * 100), Math.round(typicalShare * 100), ...middle]).toEqual([22, 8.5, 32, 21, 8, 10.5]);
  });
});

describe('price ranges', () => {
  test('the zero: no half-gram vape from $20 to under $30, where a typical store has 2.5', () => {
    const rows = rangeCounts({ ...sliceOf('Vapes'), size: '0.5g' });
    expect(short(rows)).toEqual([['$10 to under $20', 1, 0, 0], ['$20 to under $30', 0, 2.5, 6], ['$30 to under $40', 3, 0, 1]]);
    expect(rows[1]!.listings).toHaveLength(13);
  });

  test('a new category starts at the size that you carry most, and pre-rolls wait for a type', () => {
    expect([sliceOf('Flower').size, sliceOf('Vapes').size, sliceOf('Pre-rolls', 'Joints').size]).toEqual(['3.5g', '1g', '1g']);
    expect(sliceOf('Pre-rolls').size).toBe('');
    expect(rangeCounts(sliceOf('Pre-rolls'))).toEqual([]);
    expect(sizesOf(sliceOf('Flower', 'Ground'))).toEqual([{ size: '3.5g', stores: 0, yours: 1 }, { size: '28g', stores: 5, yours: 0 }]);
  });

  test('a price on the line belongs to the range that starts there', () => {
    for (const row of rangeCounts(sliceOf('Flower'))) {
      const from = Number(/\$(\d+) to/.exec(row.name)![1]);
      expect(row.listings.every(({ price }) => price >= from && price < from + 10), row.name).toBe(true);
    }
  });

  test('the words: more, fewer, the same, and a gap that is not confirmed', () => {
    expect([difference(22, 8.5), difference(0, 2.5), difference(1, 1), difference(2, 3, 'fewer identified items · not a confirmed gap')]).toEqual([
      '13.5 more items', '2.5 fewer items', 'Same number of items', '1 fewer identified items · not a confirmed gap',
    ]);
    expect(sliceTitle(sliceOf('Edibles', 'Gummies'))).toBe('Edibles · Gummies · 100mg total per package · All pack counts');
  });
});

describe('the market, the brands, and the lists', () => {
  test('a store with no readable menu stays last when the table sorts by a number, both ways', () => {
    const names = (isUp: boolean) => sortedRows({ ...START.market, column: 'items', isUp }).map(({ store }) => store.id);
    expect(names(false)).toEqual(['quillfeather', 'saltbrick', 'inkwell', 'copperfinch', 'lantern-loom', 'tidepool', 'ninepin', 'fogbell', 'underbridge']);
    expect(names(true)).toEqual(['ninepin', 'tidepool', 'lantern-loom', 'copperfinch', 'inkwell', 'saltbrick', 'quillfeather', 'fogbell', 'underbridge']);
  });

  test('the card beside a dot gives the store’s rank, or says why it has none', () => {
    expect(tipOf('saltbrick')).toContain('Depth rank #2 of 7');
    expect(tipOf('fogbell')).toContain('Not benchmarked: incomplete or unavailable menu');
  });

  test('brands go by the stores that carry them, then by name', () => {
    const rows = brandRows('');
    expect(rows).toHaveLength(11);
    expect(rows.slice(7).map(({ name, carriers, nearby, yours }) => [name, carriers, nearby, yours.length])).toEqual([['Tin & Twine', 6, 12, 0], ['Brassbird Extracts', 5, 16, 5], ['Thimbleroot', 5, 7, 10], ['Quillfeather', 0, 0, 22]]);
  });

  test('products filter by brand, by category, and by your own menu', () => {
    const all = { search: '', brand: '', category: '', yours: '' };
    expect(productRows(all)).toHaveLength(95);
    expect(productRows({ ...all, brand: 'Candlewick Confections' })).toHaveLength(6);
    expect(productRows({ ...all, yours: 'yes' }).every(({ yours }) => yours.length > 0)).toBe(true);
    expect(productRows({ ...all, yours: 'yes' }).length + productRows({ ...all, yours: 'no' }).length).toBe(95);
  });

  test('a list goes from cheap to dear, and a store and a search narrow it', () => {
    const listings = rangeCounts({ ...sliceOf('Vapes'), size: '0.5g' })[1]!.listings;
    const all = found({ listings, search: '', store: '' });
    expect(all.map(({ price }) => price)).toEqual(all.map(({ price }) => price).toSorted((a, b) => a - b));
    expect(found({ listings, search: 'weekender', store: '' })).toHaveLength(4);
    expect(found({ listings, search: '', store: 'lantern-loom' }).map(({ price }) => price)).toEqual([20, 22.1, 24.65]);
  });

  test('a menu with only a few items read is never one of the stores in a comparison', () => {
    expect(NEARBY).toHaveLength(6);
    expect(NEARBY.every((store) => menuOf(store).length >= 30)).toBe(true);
    expect(packageOf(PRODUCTS.find(({ category, pack }) => category === 'Pre-rolls' && pack === 5)!)).toBe('0.5g · 5-pack');
  });
});
