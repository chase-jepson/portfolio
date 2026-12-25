import { describe, expect, test } from 'vitest';
import type { MenuItem } from '../../../src/demos/landrace/fixture/types';
import { CARD_COPY } from '../../../src/demos/landrace/score/improvement-copy';
import { item, peers, scored, store } from './small-market';

describe('pricing card', () => {
  const sku = (category: string, subcategory: string, weight: string, price: number | null) =>
    item({ category, subcategory, weight, price });
  const card = (home: MenuItem[], nearby: MenuItem[], stores = 3) =>
    CARD_COPY.menu_prices(scored(store('home', 0, home), peers(nearby, stores)));
  const nearby = [sku('edible', 'Gummies', '10 pk', 10), sku('edible', 'Gummies', '20 pk', 20), sku('flower', 'Smalls', '3.5g', 16)];

  test('says which SKUs, at which size, against what nearby price', () => {
    const home = [
      sku('edible', 'Gummies', '20 pk', 24), sku('edible', 'Gummies', '20 pk', 25), sku('edible', 'Gummies', '10 pk', 10),
      sku('flower', 'Smalls', '3.5g', 20), sku('flower', 'Smalls', '', 20),
    ];
    const copy = card(home, nearby);
    expect(copy.title).toBe('Review 3 SKUs priced 10% or more above nearby stores');
    expect(copy.observation).toBe(
      'We compared 4 of your 5 SKUs with nearby SKUs of the same type and package size. 3 of them sell at least 10% above the nearby median.',
    );
    expect(copy.action).toBe(
      'Start with edibles: 2 SKUs of Gummies, 20 pk, sell for $24.00 to $25.00. The nearby median is $20.00 across 3 stores. ' +
        'Keep a higher price where brand or quality earns it. Bring the others down to the nearby median for their own type and size. ' +
        'The estimate assumes you move all 3.',
    );
    expect(copy.proof_number).toBe('SKUs compared: 4. SKUs 10% or more above nearby: 3.');
    expect(copy.csv_predicted_count).toBe(3);
  });

  test('one SKU reads in the singular', () => {
    const copy = card([sku('edible', 'Gummies', '20 pk', 24)], nearby);
    expect(copy.title).toBe('Review 1 SKU priced 10% or more above nearby stores');
    expect(copy.observation).toBe(
      'We compared 1 of your 1 SKU with nearby SKUs of the same type and package size. 1 of them sells at least 10% above the nearby median.',
    );
    expect(copy.action).toBe(
      'Start with edibles: 1 SKU of Gummies, 20 pk, sells for $24.00. The nearby median is $20.00 across 3 stores. ' +
        'Keep the higher price if brand or quality earns it. If not, bring it down to the nearby median. The estimate assumes you move it.',
    );
  });

  test('10% above is named, and 9.9% above is not', () => {
    expect(card([sku('edible', 'Gummies', '10 pk', 11)], nearby).title).toContain('Review 1 SKU');
    expect(card([sku('edible', 'Gummies', '10 pk', 10.99)], nearby).title).toBe('Your prices sit close to nearby stores');
  });

  test('a 20-pack at the nearby 20-pack price is never named, even where 10-packs are the rule', () => {
    const tenPacks = Array.from({ length: 6 }, () => sku('edible', 'Gummies', '10 pk', 10));
    const copy = card([sku('edible', 'Gummies', '20 pk', 20), sku('flower', 'Smalls', '3.5g', 20)], [...tenPacks, ...nearby]);
    expect(copy.title).toContain('Review 1 SKU');
    expect(copy.action).toContain('Start with flower: 1 SKU of Smalls, 3.5g,');
  });

  test('starts with the type and size that has the most SKUs to review; a tie goes to the bigger gap', () => {
    const home = [
      sku('flower', 'Smalls', '3.5g', 32), sku('edible', 'Gummies', '20 pk', 23), sku('edible', 'Gummies', '20 pk', 23),
    ];
    expect(card(home, nearby).action).toMatch(/^Start with edibles: 2 SKUs of Gummies, 20 pk,/);
    expect(card(home.slice(0, 2), nearby).action).toMatch(/^Start with flower: 1 SKU of Smalls, 3\.5g,/);
  });

  test('no SKU 10% away: it says so, and asks for no price change', () => {
    const copy = card([sku('edible', 'Gummies', '10 pk', 10.5)], nearby);
    expect(copy.title).toBe('Your prices sit close to nearby stores');
    expect(copy.observation).toBe(
      'We compared 1 of your 1 SKU with nearby SKUs of the same type and package size. None sells 10% or more above or below the nearby median.',
    );
    expect(copy.action).toBe('No price needs a review now. Compare again when you change prices.');
    expect(copy.csv_predicted_count).toBeUndefined();
    expect(copy.after).toEqual({});
  });

  test('SKUs priced well below nearby have room to raise, and a low price may stay on purpose', () => {
    const home = [
      sku('edible', 'Gummies', '20 pk', 16), sku('edible', 'Gummies', '20 pk', 17), sku('edible', 'Gummies', '10 pk', 10),
      sku('flower', 'Smalls', '3.5g', 12), sku('flower', 'Smalls', '3.5g', 20),
    ];
    const copy = card(home, nearby);
    expect(copy.title).toBe('Review 3 SKUs with room to raise, priced 10% or more below nearby stores');
    expect(copy.observation).toBe(
      'We compared 5 of your 5 SKUs with nearby SKUs of the same type and package size. ' +
        '3 of them sell at least 10% below the nearby median, and 1 sells at least 10% above it.',
    );
    expect(copy.action).toBe(
      'Start with edibles: 2 SKUs of Gummies, 20 pk, sell for $16.00 to $17.00. The nearby median is $20.00 across 3 stores. ' +
        'Keep a low price where it brings shoppers in. Raise the others to the nearby median for their own type and size. ' +
        'The estimate assumes you move all 3.',
    );
    expect(copy.moves_kpi).toBe('SKUs priced 10% or more below the nearby median for their type and size');
    expect(copy.protects_kpi).toBe('Traffic: a low price stays where it brings shoppers in');
    expect(copy.proof_number).toBe('SKUs compared: 5. SKUs 10% or more below nearby: 3.');
    expect(copy.csv_predicted_count).toBe(3);
  });

  test('one SKU with room to raise reads in the singular', () => {
    const copy = card([sku('edible', 'Gummies', '20 pk', 16)], nearby);
    expect(copy.title).toBe('Review 1 SKU with room to raise, priced 10% or more below nearby stores');
    expect(copy.action).toContain(
      'Keep the low price if it brings shoppers in. If not, raise it to the nearby median. The estimate assumes you move it.',
    );
  });

  test('10% below is named, and 9.9% below is not', () => {
    expect(card([sku('edible', 'Gummies', '10 pk', 9)], nearby).title).toContain('Review 1 SKU with room to raise');
    expect(card([sku('edible', 'Gummies', '10 pk', 9.01)], nearby).title).toBe('Your prices sit close to nearby stores');
  });

  test('the side with more SKUs leads. A tie goes to the high prices, which cost customers', () => {
    const [high, low] = [sku('edible', 'Gummies', '20 pk', 24), sku('edible', 'Gummies', '10 pk', 8)];
    expect(card([high, low, low], nearby).title).toContain('Review 2 SKUs with room to raise');
    const tie = card([high, low], nearby);
    expect(tie.title).toBe('Review 1 SKU priced 10% or more above nearby stores');
    expect(tie.observation).toContain('1 of them sells at least 10% above the nearby median, and 1 sells at least 10% below it.');
  });
});

describe('breadth card', () => {
  const rich = [item(), item({ category: 'edible' }), item({ category: 'tincture' })];

  test('names the category most nearby stores carry', () => {
    const neighbors = [
      store('p0', 1, rich), store('p1', 2, rich),
      store('p2', 3, [item(), item({ category: 'edible' })]),
    ];
    const copy = CARD_COPY.menu_breadth(scored(store('home', 0, [item()]), neighbors));
    expect(copy.title).toBe('Add edibles: 3 of 3 nearby stores carry them');
    expect(copy.observation).toContain('3 of 3 nearby stores carry edibles. You do not.');
  });

  test('equal carrier counts: the earlier category in the fixed order wins', () => {
    const withBoth = [item(), item({ category: 'edible' }), item({ category: 'tincture' })];
    const neighbors = [store('p0', 1, withBoth), store('p1', 2, withBoth)];
    const copy = CARD_COPY.menu_breadth(scored(store('home', 0, [item()]), neighbors));
    expect(copy.title).toBe('Add edibles: 2 of 2 nearby stores carry them');
  });

  test('flower has no plural, so the title says "it"; one carrier says "carries"', () => {
    const withFlower = [item(), item({ category: 'edible' })];
    const copy = CARD_COPY.menu_breadth(
      scored(store('home', 0, [item({ category: 'edible' })]), [store('p0', 1, withFlower), store('p1', 2, [item({ category: 'edible' })])]),
    );
    expect(copy.title).toBe('Add flower: 1 of 2 nearby stores carries it');
    expect(copy.observation).toContain('1 of 2 nearby stores carries flower.');
  });

  test('uses the brand version when the home carries every nearby category', () => {
    const brandy = ['a', 'b', 'c'].map((brand) => item({ brand }));
    const copy = CARD_COPY.menu_breadth(scored(store('home', 0, [item({ brand: 'a' })]), peers(brandy)));
    expect(copy.title).toBe('Widen your brand mix: 1 brand vs a nearby median of 3');
    expect(copy.observation).toBe('You carry 1 brand. The nearby median is 3.');
  });
});

describe('freshness card', () => {
  const card = (items: MenuItem[]) => CARD_COPY.menu_freshness(scored(store('home', 0, items), peers([item()])));
  const aged = (category: string, n: number, stale: number) =>
    Array.from({ length: n }, (_, i) => item({ category, contentAgeDays: i < stale ? 400 : 20 }));
  const blank = item({ description: '', imageUrl: '', contentAgeDays: null });

  const noPhoto = (n: number) => Array.from({ length: n }, () => item({ imageUrl: '', contentAgeDays: 400 }));

  test('names complete but old SKUs only, and says what the other stale ones need', () => {
    const copy = card([...aged('flower', 6, 2), ...aged('vape', 5, 4), ...noPhoto(3), blank]);
    expect(copy.title).toBe('Refresh stale descriptions and photos on 6 SKUs');
    expect(copy.observation).toBe(
      'On 6 of the 11 SKUs with a photo and a description of 40+ characters, neither one has changed in 6 months or more. ' +
        'The weakest category is vapes: 4 of 5 SKUs. 3 more stale SKUs still need a photo or a longer description.',
    );
    expect(copy.action).toBe(
      'Start with vapes. Check each one against the product on your shelf. Rewrite text that no longer fits, ' +
        'and replace photos that show an old package. The estimate assumes you update all 6.',
    );
    expect(copy.moves_kpi).toBe('SKUs with a description or photo changed in the last 6 months');
    expect(copy.protects_kpi).toBe('Trust: what shoppers read and see is what they get');
    expect(copy.proof_number).toBe('SKUs with a photo and a full description: 11. Unchanged for 6 months or more: 6.');
    expect(copy.csv_predicted_count).toBe(6);
  });

  test('one SKU reads in the singular', () => {
    const copy = card([...aged('flower', 3, 1), ...noPhoto(1)]);
    expect(copy.title).toBe('Refresh stale descriptions and photos on 1 SKU');
    expect(copy.observation).toBe(
      'On 1 of the 3 SKUs with a photo and a description of 40+ characters, neither one has changed in 6 months or more. ' +
        '1 more stale SKU still needs a photo or a longer description.',
    );
    expect(copy.action).toContain('The estimate assumes you update it.');
  });

  test('the content card says which stale SKUs it refreshes on the way', () => {
    const write = (items: MenuItem[]) => CARD_COPY.descriptions_and_photos(scored(store('home', 0, items), peers([item()]))).action;
    expect(write([...noPhoto(3), ...aged('flower', 3, 2)])).toMatch(/Add a photo wherever one is missing\. This also refreshes 3 stale SKUs\.$/);
    expect(write([...noPhoto(1), item()])).toContain('This also refreshes 1 stale SKU.');
    expect(write([item({ imageUrl: '' }), ...aged('flower', 3, 2)])).not.toContain('refreshes');
  });

  test('says nothing about prices, stock, or the menu, however many prices are missing', () => {
    const copy = card([...aged('flower', 5, 5), item({ price: null })]);
    expect(JSON.stringify(copy)).not.toMatch(/price|stock|menu|days/i);
  });
});

describe('content and metadata cards', () => {
  test('images only: the title and action do not ask for descriptions', () => {
    const noImages = [item({ imageUrl: '' }), item({ imageUrl: '' }), item()];
    const copy = CARD_COPY.descriptions_and_photos(scored(store('home', 0, noImages), peers([item()])));
    expect(copy.title).toBe('Add images to 2 SKUs with no image');
    expect(copy.observation).toContain('Every SKU has a description of 40+ characters.');
    expect(copy.action).not.toContain('Write');
    expect(copy.csv_predicted_count).toBe(2);
  });

  test('a missing description and a missing image count the SKU once in the CSV', () => {
    const items = [item({ description: '', imageUrl: '' }), item({ description: 'short' }), item()];
    const copy = CARD_COPY.descriptions_and_photos(scored(store('home', 0, items), peers([item()])));
    expect(copy.title).toBe('Write descriptions for 2 SKUs with a missing or very short description');
    expect(copy.csv_predicted_count).toBe(2);
  });

  test('metadata: strain type counts for flower but not for edibles', () => {
    const edibles = [item({ category: 'edible', strainType: '', subcategory: 'Gummy', thc: '10mg', weight: '10 x 10mg' })];
    const okay = CARD_COPY.menu_details(scored(store('home', 0, edibles), peers([item()])));
    expect(okay.csv_predicted_count).toBe(0);
    const flower = [item({ strainType: '' })];
    const gap = CARD_COPY.menu_details(scored(store('home', 0, flower), peers([item()])));
    expect(gap.csv_predicted_count).toBe(1);
    expect(gap.title).toBe('Fill in missing details on 1 SKU');
  });

  test('singular and plural: "1 of 3 SKUs has", "2 of 3 SKUs have"', () => {
    const one = [item({ description: '' }), item(), item()];
    const two = [item({ description: '' }), item({ description: '' }), item()];
    const a = CARD_COPY.descriptions_and_photos(scored(store('home', 0, one), peers([item()])));
    expect(a.observation).toContain('1 of 3 SKUs has no description of 40+ characters.');
    const b = CARD_COPY.descriptions_and_photos(scored(store('home', 0, two), peers([item()])));
    expect(b.observation).toContain('2 of 3 SKUs have no description of 40+ characters.');
    const c = CARD_COPY.descriptions_and_photos(scored(store('home', 0, [item({ imageUrl: '' }), item(), item()]), peers([item()])));
    expect(c.observation).toContain('1 has no image.');
    const d = CARD_COPY.descriptions_and_photos(scored(store('home', 0, [item({ imageUrl: '' }), item({ imageUrl: '' }), item()]), peers([item()])));
    expect(d.observation).toContain('2 have no image.');
  });

  test('a missing price is a missing detail, like a missing size', () => {
    const copy = CARD_COPY.menu_details(scored(store('home', 0, [item({ price: null }), item({ weight: '' }), item()]), peers([item()])));
    expect(copy.title).toBe('Fill in missing details on 2 SKUs');
    expect(copy.observation).toBe('Missing potency, size, strain type, subcategory, or price: 2 of 3 SKUs.');
    expect(copy.action).toBe("Pull the missing values from the package, the brand's spec sheet, or your POS, then work through the rest.");
    expect(copy.moves_kpi).toBe('SKUs with potency, size, strain type, subcategory, and price all filled in');
    expect(copy.protects_kpi).toBe('Accuracy: every value you add matches the package and the shelf tag');
    expect(copy.csv_predicted_count).toBe(2);
  });
});

describe('where to start', () => {
  const flower = (n: number, bad: number) =>
    Array.from({ length: n }, (_, i) => item({ category: 'flower', thc: i < bad ? '' : '20%' }));
  const vape = (n: number, bad: number) =>
    Array.from({ length: n }, (_, i) => item({ category: 'vape', thc: i < bad ? '' : '80%' }));
  const tincture = (n: number) => Array.from({ length: n }, () => item({ category: 'tincture', thc: '' }));
  const run = (items: MenuItem[]) => CARD_COPY.menu_details(scored(store('home', 0, items), peers([item()])));

  test('picks by the share of SKUs affected, not the count', () => {
    const copy = run([...flower(10, 6), ...vape(5, 4)]);
    expect(copy.observation).toContain('The weakest category is vapes: 4 of 5 SKUs.');
    expect(copy.action.startsWith('Start with vapes.')).toBe(true);
  });

  test('ignores a category with fewer than 5 SKUs, even at 100%', () => {
    const copy = run([...flower(10, 3), ...tincture(4)]);
    expect(copy.observation).toContain('One of the weakest categories is flower: 3 of 10 SKUs.');
  });

  test('two categories with the same share: neither is called the weakest', () => {
    const copy = run([...flower(6, 6), ...vape(5, 5)]);
    expect(copy.observation).toContain('One of the weakest categories is flower: 6 of 6 SKUs.');
  });

  test('with no category of 5 SKUs, names none and does not say "Start with"', () => {
    const copy = run([...flower(4, 2), ...vape(4, 2)]);
    expect(copy.observation).not.toContain('weakest');
    expect(copy.action).not.toContain('Start with');
    expect(copy.action.startsWith('Pull the missing values')).toBe(true);
  });

  test('the content card follows the same rule', () => {
    const noPhoto = (category: string, n: number, bad: number) =>
      Array.from({ length: n }, (_, i) => item({ category, imageUrl: i < bad ? '' : 'x' }));
    const copy = CARD_COPY.descriptions_and_photos(scored(store('home', 0, [...noPhoto('flower', 10, 6), ...noPhoto('vape', 5, 4), ...noPhoto('edible', 3, 3)]), peers([item()])));
    expect(copy.observation).toContain('One of the weakest categories is vapes: 4 of 5 SKUs.');
  });
});

describe('what a description should cover', () => {
  const bare = (category: string, n = 5) => Array.from({ length: n }, () => item({ category, description: '' }));
  const action = (items: MenuItem[]) => CARD_COPY.descriptions_and_photos(scored(store('home', 0, items), peers([item()]))).action;

  test.each([
    ['flower', 'Start with flower. Write one or two plain sentences on aroma, lineage, and effects.'],
    ['preroll', 'Start with pre-rolls. Write one or two plain sentences on aroma, flavor, and format.'],
    ['vape', 'Start with vapes. Write one or two plain sentences on flavor, effects, and format.'],
    ['concentrate', 'Start with concentrates. Write one or two plain sentences on aroma, flavor, and texture.'],
    ['edible', 'Start with edibles. Write one or two plain sentences on dose, flavor, and format.'],
    ['tincture', 'Start with tinctures. Write one or two plain sentences on dose, flavor, and how to take it.'],
    ['topical', 'Start with topicals. Write one or two plain sentences on dose, scent, and format.'],
  ])('%s', (category, text) => {
    expect(action(bare(category))).toBe(text);
  });

  test('a menu with no category to start with gets advice that fits every product', () => {
    expect(action(bare('flower', 4))).toBe('Write one or two plain sentences on what it is, how strong it is, and what to expect.');
  });
});

describe('proof lines never say 0', () => {
  test('content: only the part that is not zero', () => {
    const copy = CARD_COPY.descriptions_and_photos(scored(store('home', 0, [item({ imageUrl: '' }), item()]), peers([item()])));
    expect(copy.proof_number).toBe('Images to add: 1.');
  });
});

