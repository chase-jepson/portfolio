import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import {
  CATEGORIES, EMPTY_CATEGORY_STORE, LANDRACE_SEED, LONG_NAME_STORE, MARKET_STATE, PICKABLE_IDS,
  SCRAPED_AT, STORE_COUNT, generateMarket, serializeMarket,
} from '../../../src/demos/landrace/fixture/generate';
import { TEMPLATES } from '../../../src/demos/landrace/fixture/catalog';
import { mulberry32, pick, intBetween } from '../../../src/demos/landrace/fixture/prng';
import { PICKABLE_PROFILES } from '../../../src/demos/landrace/fixture/profiles';
import { SOURCE_LABELS, type MenuItem } from '../../../src/demos/landrace/fixture/types';

const MARKET_PATH = fileURLToPath(
  new URL('../../../src/demos/landrace/fixture/market.json', import.meta.url),
);
const ITEM_KEYS = [
  'id', 'name', 'brand', 'category', 'subcategory', 'strainType', 'thc', 'cbd', 'price',
  'weight', 'description', 'imageUrl', 'contentAgeDays', 'externalId', 'source',
];
const PERCENT_CATEGORIES = ['flower', 'preroll', 'vape', 'concentrate'];

const market = generateMarket(LANDRACE_SEED);
const allItems: MenuItem[] = market.stores.flatMap((s) => s.scrape.items);

describe('determinism', () => {
  test('same seed gives byte-identical JSON', () => {
    expect(serializeMarket(generateMarket(LANDRACE_SEED))).toBe(serializeMarket(generateMarket(LANDRACE_SEED)));
  });

  test('different seed gives different JSON', () => {
    expect(serializeMarket(generateMarket(1))).not.toBe(serializeMarket(generateMarket(LANDRACE_SEED)));
  });

  test('committed market.json matches the generator', () => {
    expect(readFileSync(MARKET_PATH, 'utf8')).toBe(serializeMarket(generateMarket(LANDRACE_SEED)));
  });
});

describe('prng', () => {
  test('floats stay in [0, 1) and repeat per seed', () => {
    const a = mulberry32(7);
    const b = mulberry32(7);
    for (let i = 0; i < 500; i += 1) {
      const v = a();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      expect(b()).toBe(v);
    }
  });

  test('intBetween is inclusive on both ends', () => {
    const rng = mulberry32(3);
    const seen = new Set(Array.from({ length: 400 }, () => intBetween(rng, 2, 4)));
    expect([...seen].sort()).toEqual([2, 3, 4]);
  });

  test('pick returns a list member', () => {
    expect(['a', 'b']).toContain(pick(mulberry32(1), ['a', 'b']));
  });
});

describe('shape', () => {
  test('15 stores, exactly the pickable ids are pickable, 30 to 90 items each', () => {
    expect(market.stores).toHaveLength(STORE_COUNT);
    expect(market.stores.filter((s) => s.pickable).map((s) => s.id)).toEqual([...PICKABLE_IDS]);
    for (const s of market.stores) {
      expect(s.scrape.items.length).toBeGreaterThanOrEqual(30);
      expect(s.scrape.items.length).toBeLessThanOrEqual(90);
      expect(s.state).toBe(MARKET_STATE);
      expect(Object.keys(s)).not.toContain('menuAgeDays');
    }
  });

  test('every item has every MenuItem key, in order, and only known categories', () => {
    for (const item of allItems) {
      expect(Object.keys(item)).toEqual(ITEM_KEYS);
      expect(CATEGORIES as readonly string[]).toContain(item.category);
    }
  });

  test('item ids and external ids are unique across the market', () => {
    expect(new Set(allItems.map((i) => i.id)).size).toBe(allItems.length);
    expect(new Set(allItems.map((i) => i.externalId)).size).toBe(allItems.length);
  });

  test('source ids, platform, slug, and totals are consistent', () => {
    const sources = new Set(Object.keys(SOURCE_LABELS));
    market.stores.forEach((s, index) => {
      const expected = ['source-a', 'source-b', 'source-c'][index % 3];
      expect(sources.has(s.scrape.platform)).toBe(true);
      expect(s.scrape.platform).toBe(expected);
      expect(s.scrape.slug).toBe(s.id);
      expect(s.scrape.scrapedAt).toBe(SCRAPED_AT);
      expect(s.scrape.totalProducts).toBe(s.scrape.items.length);
      for (const item of s.scrape.items) expect(item.source).toBe(s.scrape.platform);
    });
  });
});

describe('edge cases the report must survive', () => {
  test('long store name, long brand name, and a store with no edibles', () => {
    const longStore = market.stores.find((s) => s.id === LONG_NAME_STORE);
    expect(longStore?.name.length).toBeGreaterThanOrEqual(48);
    expect(allItems.some((i) => i.brand.length >= 32)).toBe(true);
    const noEdible = market.stores.find((s) => s.id === EMPTY_CATEGORY_STORE);
    const cats = new Set(noEdible?.scrape.items.map((i) => i.category));
    expect(cats.has('edible')).toBe(false);
    expect(cats.size).toBeGreaterThanOrEqual(3);
    const cohortHasEdible = market.stores
      .filter((s) => s.id !== EMPTY_CATEGORY_STORE)
      .some((s) => s.scrape.items.some((i) => i.category === 'edible'));
    expect(cohortHasEdible).toBe(true);
  });

  test('no store has more than 3 percent of items with an empty brand', () => {
    for (const s of market.stores) {
      const empty = s.scrape.items.filter((i) => i.brand === '').length;
      expect(empty / s.scrape.items.length).toBeLessThanOrEqual(0.03);
    }
  });

  test('store-09 is among the 10 nearest of at least 3 pickable stores', () => {
    const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
    const target = market.stores.find((s) => s.id === EMPTY_CATEGORY_STORE)!;
    const hits = market.stores
      .filter((s) => s.pickable)
      .filter((p) => {
        const nearest = market.stores
          .filter((o) => o.id !== p.id)
          .sort((a, b) => dist(p, a) - dist(p, b))
          .slice(0, 10);
        return nearest.some((o) => o.id === target.id);
      });
    expect(hits.length).toBeGreaterThanOrEqual(3);
  });
});

describe('neighborhoods', () => {
  const storeOf = (id: string) => market.stores.find((s) => s.id === id)!;
  const milesFrom = (id: string) => {
    const home = storeOf(id);
    return market.stores
      .filter((s) => s.id !== id)
      .map((s) => ({ ...s, miles: Math.round(Math.hypot(s.x - home.x, s.y - home.y) * 10) / 10 }))
      .sort((a, b) => a.miles - b.miles);
  };
  const within = (id: string, miles: number) => milesFrom(id).filter((s) => s.miles <= miles).length;

  test('the city store has one competitor within a mile, and at least four within two', () => {
    expect(storeOf('store-01').tradeArea).toBe('urban');
    expect(within('store-01', 1)).toBeGreaterThanOrEqual(1);
    expect(within('store-01', 2)).toBeGreaterThanOrEqual(4);
  });

  test('the store in the visitor district has two competitors within two miles', () => {
    expect(storeOf('store-04').tradeArea).toBe('tourism');
    expect(within('store-04', 2)).toBe(2);
  });

  test('the suburb and the two highway towns keep longer distances', () => {
    expect(storeOf('store-03').tradeArea).toBe('suburban_arterial');
    const [suburb, east, west] = ['store-03', 'store-02', 'store-05'].map((id) => milesFrom(id)[0]!.miles) as [number, number, number];
    expect(suburb).toBeGreaterThan(1);
    expect(suburb).toBeLessThan(3);
    for (const [id, miles] of [['store-02', east], ['store-05', west]] as const) {
      expect(storeOf(id).tradeArea).toBe('corridor');
      expect(miles).toBeGreaterThan(2);
      expect(miles).toBeLessThan(5);
    }
  });

  test('stores of one city sit together: the nearest store is always in the same city', () => {
    for (const { id, city } of market.stores) expect(milesFrom(id)[0]!.city, id).toBe(city);
  });

  test('the three closest competitors are clear: the fourth shows a longer distance than the third', () => {
    for (const id of PICKABLE_IDS) {
      const [, , third, fourth] = milesFrom(id);
      expect(fourth!.miles, id).toBeGreaterThan(third!.miles);
    }
  });

  test('no two stores share a spot, and no scan reaches past 15 miles', () => {
    for (const { id } of market.stores) expect(milesFrom(id)[0]!.miles, id).toBeGreaterThanOrEqual(0.5);
    for (const id of PICKABLE_IDS) expect(milesFrom(id)[9]!.miles, id).toBeLessThanOrEqual(15);
  });
});

describe('how old the content is', () => {
  const hasContent = (i: MenuItem) => i.description !== '' || i.imageUrl !== '';

  test('a SKU has an age when it has a description or a photo, and none when it has neither', () => {
    for (const i of allItems) {
      if (!hasContent(i)) expect(i.contentAgeDays, i.id).toBeNull();
      else expect(Number.isInteger(i.contentAgeDays) && i.contentAgeDays! > 0, i.id).toBe(true);
    }
    expect(allItems.some((i) => !hasContent(i))).toBe(true);
  });

  test('each pickable store has the stale share its profile asks for', () => {
    for (const id of PICKABLE_IDS) {
      const items = market.stores.find((s) => s.id === id)!.scrape.items.filter(hasContent);
      const stale = items.filter((i) => i.contentAgeDays! >= 183).length;
      expect(stale, id).toBe(Math.round(items.length * PICKABLE_PROFILES[id]!.staleContentRate));
    }
  });
});

describe('formats and realism', () => {
  test('thc format matches the category when non-empty', () => {
    for (const item of allItems.filter((i) => i.thc !== '')) {
      const isPercent = PERCENT_CATEGORIES.includes(item.category);
      expect(item.thc).toMatch(isPercent ? /^\d{1,2}\.\d%$/ : /^\d+mg$/);
    }
  });

  test('cbd is empty or a percent or mg value', () => {
    for (const item of allItems.filter((i) => i.cbd !== '')) {
      expect(item.cbd).toMatch(/^\d+\.\d(%|mg)$/);
    }
  });

  test('flower and vape potency sit in adult-use ranges', () => {
    const pct = (i: MenuItem) => parseFloat(i.thc);
    for (const i of allItems.filter((x) => x.category === 'flower' && x.thc)) {
      expect(pct(i)).toBeGreaterThanOrEqual(12);
      expect(pct(i)).toBeLessThanOrEqual(31.5);
    }
    for (const i of allItems.filter((x) => x.category === 'vape' && x.thc)) {
      expect(pct(i)).toBeGreaterThanOrEqual(72);
      expect(pct(i)).toBeLessThanOrEqual(92);
    }
  });

  test('prices are positive and no more than 15 percent null per store', () => {
    for (const s of market.stores) {
      const nulls = s.scrape.items.filter((i) => i.price === null).length;
      expect(nulls / s.scrape.items.length).toBeLessThanOrEqual(0.15);
    }
    for (const i of allItems.filter((x) => x.price !== null)) {
      expect(i.price as number).toBeGreaterThanOrEqual(3);
      expect(i.price as number).toBeLessThanOrEqual(260);
    }
  });

  test('flower sizes fit their category when non-empty', () => {
    for (const i of allItems.filter((x) => x.weight !== '' && x.category === 'flower')) {
      expect(i.weight).toMatch(/^(1|3\.5|7|14|28)g$/);
    }
  });

  test('image urls are placeholders on a reserved domain', () => {
    for (const i of allItems.filter((x) => x.imageUrl !== '')) {
      expect(i.imageUrl).toBe(`https://example.com/img/${i.id}.jpg`);
    }
  });
});

const gramsOf = (weight: string): number | null => {
  const m = /^(?:(\d+) x )?(\d+(?:\.\d+)?)g$/.exec(weight);
  return m ? Number(m[1] ?? 1) * Number(m[2]) : null;
};
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] as number;
const medianOf = (sub: string, weight: string, category?: string) =>
  median(
    allItems
      .filter((i) => i.price !== null && i.subcategory === sub && i.weight === weight && (!category || i.category === category))
      .map((i) => i.price as number),
  );

describe('price realism', () => {
  const bands: [string, string, string, number, number][] = [
    ['flower', 'Whole Flower', '1g', 7, 10],
    ['flower', 'Whole Flower', '3.5g', 20, 25],
    ['flower', 'Whole Flower', '14g', 45, 65],
    ['flower', 'Whole Flower', '28g', 75, 110],
    ['preroll', 'Single', '1g', 5, 8],
    ['vape', 'Cartridge', '1g', 28, 35],
    ['vape', 'Disposable', '1g', 35, 45],
    ['concentrate', 'Live Resin', '1g', 20, 30],
    ['concentrate', 'Badder', '1g', 20, 30],
    ['concentrate', 'Rosin', '1g', 30, 45],
    ['edible', 'Gummies', '20 pk', 15, 22],
  ];
  test.each(bands)('%s %s %s median sits in $%i to $%i', (category, sub, weight, low, high) => {
    const m = medianOf(sub, weight, category);
    expect(m).toBeGreaterThanOrEqual(low);
    expect(m).toBeLessThanOrEqual(high);
  });

  test('no store price factor pushes a profile above 1.1', () => {
    for (const p of Object.values(PICKABLE_PROFILES)) expect(p.priceFactor).toBeLessThanOrEqual(1.1);
  });

  test('store-04 reads pricey next to every other pickable store', () => {
    const avgRatio = (id: string) => {
      const items = market.stores.find((s) => s.id === id)!.scrape.items;
      const ratios = items
        .filter((i) => i.price !== null && i.category === 'flower' && i.weight === '3.5g' && !/Smalls/.test(i.name))
        .map((i) => (i.price as number) / 22);
      return ratios.reduce((a, b) => a + b, 0) / ratios.length;
    };
    for (const id of PICKABLE_IDS.filter((x) => x !== 'store-04')) expect(avgRatio('store-04')).toBeGreaterThan(avgRatio(id));
  });

  test('inside each store, a bigger size costs less per gram than every smaller size', () => {
    for (const store of market.stores) {
      const groups = new Map<string, { grams: number; perGram: number }[]>();
      for (const i of store.scrape.items) {
        const grams = gramsOf(i.weight);
        if (i.price === null || i.subcategory === '' || grams === null) continue;
        const key = `${i.category}|${i.subcategory}`;
        groups.set(key, [...(groups.get(key) ?? []), { grams, perGram: i.price / grams }]);
      }
      for (const [key, rows] of groups) {
        for (const big of rows) {
          for (const small of rows.filter((r) => r.grams < big.grams)) {
            expect(big.perGram, `${store.id} ${key}`).toBeLessThan(small.perGram);
          }
        }
      }
    }
  });

  test('template prices drop per gram as the size grows', () => {
    const groups = new Map<string, { grams: number; perGram: number }[]>();
    for (const t of TEMPLATES) {
      const grams = gramsOf(t.weight);
      if (grams === null) continue;
      const key = `${t.category}|${t.subcategory}`;
      groups.set(key, [...(groups.get(key) ?? []), { grams, perGram: t.basePrice / grams }]);
    }
    for (const [key, rows] of groups) {
      const sorted = [...rows].sort((a, b) => a.grams - b.grams);
      sorted.slice(1).forEach((r, i) => {
        if (r.grams > (sorted[i] as { grams: number }).grams) {
          expect(r.perGram, key).toBeLessThan((sorted[i] as { perGram: number }).perGram);
        }
      });
    }
  });
});

describe('a type and a size name one product', () => {
  test('no two products share a category, type, and size', () => {
    const keys = TEMPLATES.map((t) => `${t.category}, ${t.subcategory}, ${t.weight}`);
    expect(keys.filter((key, i) => keys.indexOf(key) !== i)).toEqual([]);
  });
});

describe('edibles', () => {
  test('every counted edible pack holds 5mg per piece', () => {
    for (const t of TEMPLATES.filter((x) => x.category === 'edible' && /^\d+ pk$/.test(x.weight))) {
      expect((t.thcMg as number) / Number(t.weight.split(' ')[0])).toBe(5);
    }
  });

  test('beverages hold 5mg or 10mg and say two servings', () => {
    const drinks = allItems.filter((i) => /Beverage$/.test(i.subcategory) && i.weight !== '');
    expect(drinks.length).toBeGreaterThan(0);
    for (const d of drinks) {
      expect(d.weight).toBe('12 fl oz (2 servings)');
      expect(['5mg', '10mg']).toContain(d.thc === '' ? '5mg' : d.thc);
    }
  });

  test('no text states a legal limit', () => {
    for (const i of allItems) expect(`${i.name} ${i.description}`).not.toMatch(/limit|legal|maximum|cap\b/i);
  });
});
