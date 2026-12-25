import { describe, expect, test } from 'vitest';
import { PICKABLE_IDS } from '../../../src/demos/landrace/fixture/generate';
import market from '../../../src/demos/landrace/fixture/market.json';
import type { MarketFixture, MenuItem } from '../../../src/demos/landrace/fixture/types';
import { buildReport } from '../../../src/demos/landrace/score/build-report';
import { REPORT_NOW } from '../../../src/demos/landrace/score/constants';

const fixture = market as MarketFixture;
const NAMES: Record<string, string> = {
  flower: 'flower', 'pre-rolls': 'preroll', vapes: 'vape', concentrates: 'concentrate',
  edibles: 'edible', tinctures: 'tincture', topicals: 'topical',
};
const NO_STRAIN_TYPE = ['edible', 'tincture', 'topical'];
const isBlank = (text: string) => text.trim() === '';

const HAS_GAP: Record<string, (item: MenuItem) => boolean> = {
  menu_details: (i) =>
    i.price === null || isBlank(i.thc) || isBlank(i.weight) || isBlank(i.subcategory) || (!NO_STRAIN_TYPE.includes(i.category) && isBlank(i.strainType)),
  descriptions_and_photos: (i) => i.description.trim().length < 40 || isBlank(i.imageUrl),
};
const SENTENCE = /(The weakest category is|One of the weakest categories is) ([a-z-]+): (\d+) of (\d+) SKUs?\./;

const claims = PICKABLE_IDS.flatMap((id) =>
  buildReport(fixture, id, new Date(REPORT_NOW))
    .improvements.filter((i) => i.dimension! in HAS_GAP)
    .map((i) => ({ id, dimension: String(i.dimension), text: i.observation ?? '', action: i.action ?? '' })),
);

describe('the weakest category, checked against the menus', () => {
  test('stores 02 and 03 name one on both cards, and store-05 on its details card', () => {
    expect(claims.map(({ id }) => id).sort()).toEqual(['store-02', 'store-02', 'store-03', 'store-03', 'store-05']);
  });

  test.each(claims)('$id $dimension', ({ id, dimension, text, action }) => {
    expect(text).not.toMatch(/\bmost\b/i);
    const [, lead, name, flagged, total] = SENTENCE.exec(text)!;
    const shares = Object.entries(NAMES).flatMap(([label, category]) => {
      const items = fixture.stores.find((s) => s.id === id)!.scrape.items.filter((i) => i.category === category);
      const gaps = items.filter(HAS_GAP[dimension]!).length;
      return items.length === 0 ? [] : [{ label, gaps, total: items.length, share: gaps / items.length }];
    });
    const named = shares.find(({ label }) => label === name)!;
    expect([named.gaps, named.total]).toEqual([Number(flagged), Number(total)]);
    const isAlone = shares.every((other) => other === named || other.share < named.share);
    expect(lead).toBe(isAlone ? 'The weakest category is' : 'One of the weakest categories is');
    expect(shares.filter((other) => other.total >= 5 && other.share > named.share)).toEqual([]);
    expect(action.startsWith(`Start with ${name}.`)).toBe(true);
  });
});
