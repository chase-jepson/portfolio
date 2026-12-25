import { emptySku } from '../../src/demos/product-catalog/blank';
import { describe, expect, test } from 'vitest';
import { sizeLabel } from '../../src/demos/product-catalog/format';
import { nextStep, noteOf, sizeToFix } from '../../src/demos/catalog-health-score/guide';
import { HERO, listings, newPhoto, startPhotos, toScoreInput } from '../../src/demos/catalog-health-score/listings';
import { scoreListing, scoreOfSize } from '../../src/demos/catalog-health-score/score';
import { reduce, resultOf, startState, type State } from '../../src/demos/catalog-health-score/store';
import type { Product } from '../../src/demos/product-catalog/types';
import samples from '../fixtures/catalog-health-score/sample-products.json';

const all = [...samples.products, ...samples.not_scored_examples];
const listingOf = (name: string) => listings.find((product) => product.name === name)!;
const readOf = ({ name, brand, category, subcategory, classification, effects, flavors, status, sizes }: (typeof all)[number]) => ({
  name, brand, category, subcategory, classification, effects, flavors, status,
  sizes: sizes.map(({ status, is_sample, is_promo, is_child, has_photo, description }) => ({ status, is_sample, is_promo, is_child, has_photo, description })),
});

test('the demo has the twelve products of the research, and the score reads the same fields from them', () => {
  expect(listings.map(({ name }) => name).toSorted()).toEqual(all.map(({ name }) => name).toSorted());
  for (const sample of all) expect(toScoreInput(listingOf(sample.name), startPhotos)).toEqual(readOf(sample));
});

test('every product in the list starts with the score that the research expects', () => {
  for (const sample of samples.products) {
    const result = scoreListing(toScoreInput(listingOf(sample.name), startPhotos));
    expect(result.isScored && [result.score, result.band.label]).toEqual([sample.expected.score, sample.expected.band]);
  }
  for (const sample of samples.not_scored_examples) expect(scoreListing(toScoreInput(listingOf(sample.name), startPhotos))).toEqual({ isScored: false, reason: sample.expected.reason });
});

test('the hero starts empty, and a new photo takes it to 44', () => {
  const hero = listings.find(({ id }) => id === HERO)!;
  const size = hero.skus[0]!;
  expect(scoreListing(toScoreInput(hero, startPhotos))).toMatchObject({ score: 0 });
  const photos = { ...startPhotos, [size.id]: [newPhoto(hero, [])] };
  expect(photos[size.id]).toEqual(['tube-1']);
  expect(scoreListing(toScoreInput(hero, photos))).toMatchObject({ score: 44, band: { label: 'Needs Work' } });
});

test('the guide keeps the 33 points from product fields when no size counts', () => {
  const open = reduce(startState, { type: 'open', id: HERO });
  const hero = open.drawer!.draft;
  const draft = {
    ...hero, classification: 'Sativa', subcategory: 'Single Preroll',
    attributes: { ...hero.attributes, Effects: ['Uplifted'], Flavor: ['Berry'] },
    skus: hero.skus.map((sku) => ({ ...sku, isActive: false })),
  };
  const edited = reduce(open, { type: 'edit', draft });
  const result = resultOf(draft, edited.drawer!.photos);
  if (!result.isScored) throw new Error('The active product should still have a score');
  expect(result.score).toBe(33);
  expect(result.tips).toHaveLength(8);
  expect(noteOf(edited)).toMatchObject({ text: '33, Needs Work. No size counts. Activate a size to score its photo and description.', action: { step: 'size' } });
  expect(nextStep(result)).toBe('size');
  const saved = reduce(edited, { type: 'save', minutes: 0, andClose: true });
  expect(noteOf(saved)).toMatchObject({ text: expect.stringContaining('at 33'), action: { step: 'open' } });
  expect(noteOf(reduce(edited, { type: 'edit', draft: { ...draft, skus: hero.skus } })).action?.step).toBe('photo');
});

test('the ring of each size shows which one pulls the average down', () => {
  const ginger = listingOf('Ginger Telescope');
  const input = toScoreInput(ginger, startPhotos);
  expect(ginger.skus.map(sizeLabel)).toEqual(['10 mg', '10 mg - 4 Pack', '10 mg - Sample', '10 mg - 12 Pack', 'Loose can']);
  expect(ginger.skus.map((_, index) => scoreOfSize(input, index))).toEqual([100, 42, undefined, undefined, undefined]);
});

describe('the guide agrees with the ring on every other product', () => {
  const open = (id: string) => reduce(startState, { type: 'open', id });
  const edit = (state: State, part: Partial<Product>) => reduce(state, { type: 'edit', draft: { ...state.drawer!.draft, ...part } });
  const textOf = (state: State) => noteOf(state).text;

  test('an inactive product that becomes active shows its score, and loses it again', () => {
    const pear = open('pear-lagoon');
    expect(textOf(pear)).toBe('No score: inactive products get none.');
    const active = edit(pear, { isActive: true });
    expect(resultOf(active.drawer!.draft, active.drawer!.photos)).toMatchObject({ isScored: true, score: 87 });
    expect(textOf(active)).toBe('Pear Lagoon is active now, so it gets a score: 87, Fair.');
    expect(textOf(edit(active, { isActive: false }))).toBe('No score: inactive products get none.');
  });

  test('a complete product that is deactivated has no score', () => {
    const cloud = open('cloud-ladder');
    expect(textOf(cloud)).toBe('100: A complete listing: every check passes.');
    expect(textOf(edit(cloud, { isActive: false }))).toBe('No score: inactive products get none.');
    expect(textOf(edit(cloud, { strain: 'Any' }))).toBe('100: A complete listing: every check passes.');
  });

  test('store supplies stay store supplies, active or not', () => {
    expect(textOf(edit(open('paper-exit-bag'), { isActive: false }))).toBe('No score: store supplies aren’t inventory.');
  });

  test('the lesson about a listing goes when the listing changes, even at the same score', () => {
    const peach = open('peach-telegraph');
    expect(textOf(peach)).toMatch(/“hybrid”/);
    const [sku] = peach.drawer!.draft.skus;
    const reworded = edit(peach, { skus: [{ ...sku!, description: sku!.description.replace('hybrid ', '') }] });
    expect(resultOf(reworded.drawer!.draft, reworded.drawer!.photos)).toMatchObject({ score: (resultOf(peach.drawer!.draft, peach.drawer!.photos) as { score: number }).score });
    expect(textOf(reworded)).not.toMatch(/“hybrid”/);
  });
});

describe('the guide with a second size on the hero', () => {
  const open = reduce(startState, { type: 'open', id: HERO });
  const hero = open.drawer!.draft;
  const [first] = hero.skus;
  const second = { ...emptySku('second'), amount: '2' };
  const two = reduce(open, { type: 'edit', draft: { ...hero, skus: [first!, second] } });
  const addPhoto = (state: State, skuId: string) => reduce(state, { type: 'photos', skuId, photos: ['tube-1'] });
  const target = (state: State) => {
    const { draft, photos } = state.drawer!;
    return sizeToFix(noteOf(state).action!.step, draft, photos);
  };

  test('it leads to the size that lacks the photo, not to the one that has it', () => {
    const one = addPhoto(two, 'second');
    expect(target(one)).toBe(first!.id);
    expect(noteOf(one).text).toBe('22, Needs Work. 1 of 2 sizes has no photo yet. Each size, or SKU, has its own.');
    expect(target(addPhoto(two, first!.id))).toBe('second');
  });

  test('two photos are not praised as one', () => {
    const both = addPhoto(addPhoto(two, 'second'), first!.id);
    expect(resultOf(both.drawer!.draft, both.drawer!.photos)).toMatchObject({ score: 44 });
    expect(noteOf(both).text).not.toMatch(/^One photo/);
    expect(noteOf(addPhoto(open, first!.id)).text).toMatch(/^One photo: 0 to 44\./);
  });

  test('a size that does not count is never the target, and the description step finds its own size', () => {
    const off = reduce(open, { type: 'edit', draft: { ...hero, skus: [{ ...second, isActive: false }, first!] } });
    expect(target(off)).toBe(first!.id);
    const long = 'x'.repeat(120);
    const draft = { ...hero, classification: 'Sativa', subcategory: 'Single Preroll', skus: [{ ...first!, description: long }, second] };
    const words = addPhoto(addPhoto(reduce(open, { type: 'edit', draft }), 'second'), first!.id);
    expect(noteOf(words).action?.step).toBe('length');
    expect(target(words)).toBe('second');
  });

  test('a listing with a few words is not called empty', () => {
    const typed = reduce(open, { type: 'edit', draft: { ...hero, skus: [{ ...first!, description: 'Nice.' }] } });
    expect(noteOf(typed).text).toBe('0, Needs Work. It has no photo yet. Each size, or SKU, has its own.');
  });
});
