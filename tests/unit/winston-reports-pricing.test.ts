import { describe, expect, test } from 'vitest';
import { NEARBY, STORES, YOU, menuOf } from '../../src/demos/winston-reports/market/menus';
import { categoryLines, cutOf, fullCategories, fullRank, fullSizes, indexOf, isSplit, markdowns, matches, mostMatched, priceRank, sizeLines, storeRows, weighted } from '../../src/demos/winston-reports/pricing/compare';
import { foundProducts, lowRows, productsView } from '../../src/demos/winston-reports/pricing/explorer';
import { ALL_PRODUCTS, START, type Explorer } from '../../src/demos/winston-reports/pricing/state';
import { marketView, sortedStores } from '../../src/demos/winston-reports/pricing/stores';
import { snapshotView } from '../../src/demos/winston-reports/pricing/top';
import { csvText } from '../../src/demos/winston-reports/shared/report';
import { fullName } from '../../src/demos/winston-reports/pricing/words';

describe('the index', () => {
  test('identical products: 3.8% above the market, sixth of seven. Without the tax-inclusive menu: 7% above, last of six', () => {
    expect([indexOf(YOU, true), indexOf(YOU, false)]).toEqual([103.8, 107]);
    expect([priceRank(storeRows(true)), priceRank(storeRows(false))]).toEqual([{ rank: 6, of: 7 }, { rank: 6, of: 6 }]);
    expect(matches(true)).toHaveLength(40);
  });

  test('the full menu: 2.5% below the market, third of eight. Without the tax-inclusive menu: 0.3% below, third of seven', () => {
    expect([weighted(fullSizes(true)), weighted(fullSizes(false))]).toEqual([-2.5, -0.3]);
    expect([fullRank(true), fullRank(false)]).toEqual([{ rank: 3, of: 8 }, { rank: 3, of: 7 }]);
  });

  test('each store: its index, and its products that cost less, the same, and more than yours', () => {
    const rows = storeRows(true).filter(({ store }) => store !== YOU).map(({ store, index, shared, versusYou: { below, same, above } }) => [store.id, index, shared, below, same, above]);
    expect(rows).toEqual([
      ['copperfinch', 98.6, 24, 18, 5, 1], ['fogbell', null, 0, 0, 0, 0], ['inkwell', 130.6, 26, 0, 0, 26], ['lantern-loom', 91, 29, 24, 3, 2],
      ['ninepin', 90.3, 23, 23, 0, 0], ['saltbrick', 96.4, 32, 27, 0, 5], ['tidepool', 102.8, 19, 11, 5, 3], ['underbridge', null, 6, 3, 3, 0],
    ]);
    expect(storeRows(false).find(({ store }) => store.id === 'inkwell')!.index).toBeNull();
  });

  test('stores with no index stay last when the table sorts by index', () => {
    const ids = (isUp: boolean) => sortedStores({ ...START, stores: { column: 'index', isUp, isAll: true } }).map(({ store }) => store.id);
    expect(ids(true).slice(-2)).toEqual(['fogbell', 'underbridge']);
    expect(ids(false).slice(-2)).toEqual(['fogbell', 'underbridge']);
    expect(ids(true)[0]).toBe('ninepin');
  });
});

describe('categories', () => {
  test('identical products, with the most matches first', () => {
    const rows = mostMatched(categoryLines(true));
    expect(rows.map(({ key, matched, gap, typical, below, same, above }) => [key, matched, gap, typical, below, same, above])).toEqual([
      ['Flower', 9, -5.1, 0.6, 4, 0, 5], ['Vapes', 7, 18.8, 20.1, 0, 0, 7], ['Pre-rolls', 6, 20.3, 21.8, 0, 0, 6], ['Edibles', 6, 4.6, 8.7, 0, 2, 4],
      ['Concentrates', 5, 2.9, 2.9, 0, 1, 4], ['Drinks', 5, 1.4, 4.9, 1, 3, 1], ['Topicals', 2, 3.9, 3.9, 0, 0, 2],
    ]);
  });

  test('only flower points both ways, and only while the tax-inclusive menu counts', () => {
    expect(categoryLines(true).filter(isSplit).map(({ key }) => key)).toEqual(['Flower']);
    expect(categoryLines(false).filter(isSplit)).toEqual([]);
    expect(sizeLines(true).filter(({ matched }) => matched >= 7).map(({ key }) => key)).toEqual(['Flower · 3.5g']);
  });

  test('the full menu counts a size as often as you have products in it', () => {
    const gaps = Object.fromEntries(fullCategories(fullSizes(true)).map(({ category, gap }) => [category, gap]));
    expect(gaps).toEqual({ Concentrates: -17.1, Drinks: 13.4, Edibles: -6.4, Flower: -22.2, 'Pre-rolls': 17.8, Topicals: 11.3, Vapes: 18.6 });
  });
});

describe('the explorer', () => {
  const find = (explorer: Partial<Explorer>) => foundProducts({ isTaxedIn: true, explorer: { ...ALL_PRODUCTS, ...explorer } });

  test.each<[Partial<Explorer>, number]>([
    [{}, 40], [{ position: 'above' }, 29], [{ position: 'below' }, 5], [{ position: 'tie' }, 6], [{ store: 'saltbrick' }, 32], [{ store: 'underbridge' }, 6],
    [{ cap: '8' }, 8], [{ line: 'Flower ' }, 9], [{ line: 'Flower · 3.5g' }, 7], [{ search: 'zzz' }, 0], [{ cap: 'abc' }, 40], [{ cap: '0' }, 40], [{ cap: '-5' }, 40],
  ])('%o finds %i products', (explorer, count) => expect(find(explorer)).toHaveLength(count));

  test('with a competitor chosen, the limit is about that store, and the line names it', () => {
    const found = find({ store: 'inkwell', cap: '20' });
    expect(found.length).toBeGreaterThan(0);
    for (const { others } of found) expect(others.find(({ store }) => store.id === 'inkwell')!.price).toBeLessThanOrEqual(20);
    expect(productsView({ ...START, explorer: { ...ALL_PRODUCTS, store: 'inkwell', cap: '20' } })).toContain('Inkwell &amp; Thistle sells at ≤ $20');
    expect(productsView({ ...START, explorer: { ...ALL_PRODUCTS, cap: '20' } })).toContain('someone sells at ≤ $20');
  });

  test.each([true, false])('the Compare button promises what both menus hold and what the explorer shows (tax-inclusive menus in: %s)', (isTaxedIn) => {
    const yours = new Set(menuOf(YOU).map(({ product }) => product));
    let pressed = 0;
    for (const store of STORES.filter((one) => one !== YOU && menuOf(one).length >= 10)) {
      for (const cap of ['5', '10', '15', '20', '25']) {
        const promised = Number(/Compare the (\d+) you both carry/.exec(lowRows({ ...START, isTaxedIn, low: { cap, store: store.id } }))?.[1] ?? 0);
        const shown = foundProducts({ isTaxedIn, explorer: { ...ALL_PRODUCTS, store: store.id, cap } }).length;
        const isLeftOut = !isTaxedIn && store.id === 'inkwell';
        const both = menuOf(store).filter(({ product, price }) => yours.has(product) && price <= Number(cap)).length;
        expect([store.id, cap, promised, shown]).toEqual([store.id, cap, isLeftOut ? 0 : both, isLeftOut ? 0 : both]);
        pressed += promised ? 1 : 0;
      }
    }
    expect(pressed).toBeGreaterThan(10);
  });

  test('the low-price count takes in a price that is exactly the limit', () => {
    const exact = menuOf(NEARBY[0]!)[0]!.price;
    const count = menuOf(NEARBY[0]!).filter(({ price }) => price <= exact).length;
    expect(lowRows({ ...START, low: { cap: String(exact), store: NEARBY[0]!.id } })).toContain(`${count} products at or below`);
  });

  test('"Widest market range" starts with the widest', () => {
    const widths = find({ sort: 'range' }).map(({ others, market }) => (Math.max(...others.map(({ price }) => price)) - Math.min(...others.map(({ price }) => price))) / market);
    expect(widths).toEqual(widths.toSorted((a, b) => b - a));
    expect(widths[0]).toBeGreaterThan(widths.at(-1)!);
  });

  test('the Stores column counts the competitors that sell the product', () => {
    const first = find({})[0]!;
    const cells = [...productsView(START).matchAll(/<div role="cell"[^>]*>([^<]*)/g)].map(([, text]) => text);
    expect(cells[5]).toBe(String(first.others.length));
  });

  test('the biggest gaps lead, and a product with one rival never does', () => {
    expect(find({ sort: 'above' }).slice(0, 2).map(fullName)).toEqual(['Halfpenny Rollers Tin Whistle 1g', 'Halfpenny Rollers Blue Umbrella 1g']);
    expect(find({ sort: 'below' }).slice(0, 2).map(fullName)).toEqual(['Thimbleroot Porch Light 28g', 'Owlhatch Farm Velvet Anchor 3.5g']);
    for (const sort of ['above', 'below']) expect(find({ sort }).at(-1)!.others).toHaveLength(1);
  });
});

test('markdowns: a storewide deal, an everyday one, and an "up to" deal that names no price', () => {
  const rows = markdowns().map(({ store, down, items, depth }) => [store.id, down, items, depth]);
  expect(rows).toEqual([['quillfeather', 22, 69, 20], ['copperfinch', 0, 44, 0], ['inkwell', 0, 46, 0], ['lantern-loom', 6, 42, 15], ['ninepin', 1, 34, 25], ['saltbrick', 48, 48, 10], ['tidepool', 0, 38, 0]]);
  expect(cutOf({ deal: 'UP TO 50% OFF EDIBLES' } as never)).toBe(0);
});

describe('the charts and the ranks', () => {
  const topOf = (html: string, name: string) => Number(new RegExp(`top:\\s*([\\d.]+)%[^>]*aria-label="${name}: \\d+ menu items|aria-label="${name}: \\d+ menu items[^>]*top:\\s*([\\d.]+)%`).exec(html)?.slice(1).find(Boolean));
  const plot = (isTaxedIn: boolean) => marketView({ ...START, isTaxedIn }).split('wn-scatter--pricing')[1]!.split('wn-plot__note')[0]!;

  test('a bigger menu sits higher on the chart, and the switches do not move it', () => {
    const [big, small] = [topOf(plot(true), 'Saltbrick Supply'), topOf(plot(true), 'Underbridge Cannabis')];
    expect(big).toBeLessThan(small);
    expect(plot(false)).toBe(plot(true));
  });

  test('brand coverage: 7 of the 10 brands that most nearby stores carry, seventh of eight', () => {
    expect(snapshotView(START)).toMatch(/#7<\/b>[^#]*brand coverage[^#]*7 of 10 market-standard brands/);
  });
});

test('a CSV cell keeps its quote marks', () => expect(csvText([['A "big" one', 2]])).toBe('"A ""big"" one","2"'));
