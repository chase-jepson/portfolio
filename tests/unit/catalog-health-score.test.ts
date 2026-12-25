import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { BANDS, CHECKS, SECTIONS } from '../../src/demos/catalog-health-score/rubric';
import { bandOf, mentions, scoreListing, type ScoreInput, type ScoreSize, type Scored } from '../../src/demos/catalog-health-score/score';
import rubric from '../fixtures/catalog-health-score/rubric.json';
import samples from '../fixtures/catalog-health-score/sample-products.json';
import script from '../fixtures/catalog-health-score/demo-script.json';
import { listFiles } from '../e2e/dist-files';
import { EXAMPLE_LIMITS, bandLimits } from '../fixtures/catalog-health-score/band-limits';

interface Sample extends ScoreInput {
  id: string;
  sizes: (ScoreSize & { id: string })[];
  expected: { score: number; band: string; sections: Record<string, number>; checks: Record<string, string> };
}
const products = samples.products as unknown as Sample[];
const scored = (input: ScoreInput): Scored => {
  const result = scoreListing(input);
  if (!result.isScored) throw new Error(`${input.name} got no score`);
  return result;
};
const checkText = ({ passed, of }: { passed: number; of: number }) => (passed === of ? 'pass' : passed === 0 ? 'fail' : `${passed} of ${of} sizes`);
const byId = (id: string) => products.find((product) => product.id === id)!;

function apply(product: Sample, changes: Record<string, unknown>): Sample {
  return Object.entries(changes).reduce<Sample>((next, [path, value]) => {
    const size = /^sizes\[(\d+)\]\.(\w+)$/.exec(path);
    if (!size) return { ...next, [path]: value };
    const [, index, field] = size;
    return { ...next, sizes: next.sizes.map((each, at) => (at === Number(index) ? { ...each, [field!]: value } : each)) };
  }, product);
}

test.each(products.map((product) => [product.name, product] as const))('%s gets the score that the research expects', (_, product) => {
  const result = scored(product);
  expect(result.score).toBe(product.expected.score);
  expect(result.band.label).toBe(product.expected.band);
  expect(result.sections).toEqual(product.expected.sections);
  expect(Object.fromEntries(CHECKS.map(({ id }) => [id, checkText(result.checks[id])]))).toEqual(product.expected.checks);
});

test('inactive products and store supplies get no score', () => {
  for (const product of samples.not_scored_examples) {
    expect(scoreListing(product)).toEqual({ isScored: false, reason: product.expected.reason });
  }
});

test('the main path goes from 0 to 100 in the steps of the demo script, with every gain', () => {
  let product = byId(script.main_path.product);
  let before = scored(product).score;
  expect(before).toBe(script.main_path.start.score);
  for (const step of script.main_path.steps) {
    product = apply(product, step.changes);
    const result = scored(product);
    expect({ step: step.step, score: result.score, band: result.band.label, gain: result.score - before, sections: result.sections }).toEqual({ step: step.step, ...step.expected });
    before = result.score;
  }
});

test('the best moment: one photo takes the empty listing from 0 to 44', () => {
  const empty = byId('sample-02');
  const withPhoto = apply(empty, { 'sizes[0].has_photo': true });
  expect(scored(empty).score).toBe(0);
  expect(scored(withPhoto).score).toBe(44);
  expect(scored(withPhoto).band.label).toBe('Needs Work');
});

test('the side paths reach 100 in one step', () => {
  for (const path of script.side_paths) {
    const start = byId(path.product);
    expect(scored(start).score).toBe(path.start.score);
    const end = apply(start, path.steps[0]!.changes);
    expect(scored(end).score).toBe(path.steps[0]!.expected.score);
    expect(scored(end).sections).toEqual(path.steps[0]!.expected.sections);
  }
});

test('the steps work in any order', () => {
  const steps = script.main_path.steps.slice(0, 5).toReversed();
  const product = steps.reduce((next, step) => apply(next, step.changes), byId('sample-02'));
  expect(scored(product).score).toBe(86);
});

test.each(rubric.mention_rule.examples.map((example) => [example.why, example] as const))('word matching: %s', (_, { description, term, matches }) => {
  expect(mentions(description, term)).toBe(matches);
});

test('word matching needs every long word of a term, and a blank never matches', () => {
  expect(mentions('Made by the Night crew', 'Night Orchard')).toBe(false);
  expect(mentions('Picked in a night orchards tour', 'Night Orchard')).toBe(true);
  expect(mentions('', 'Hybrid')).toBe(false);
  expect(mentions('A hybrid', '')).toBe(false);
  expect(mentions('A calm CBD drop', 'CBD')).toBe(true);
  expect(mentions('A calm drop', 'CBD')).toBe(false);
});

test('a subcategory with General or Other as a whole word fails, and Mother does not', () => {
  const base = byId('sample-01');
  expect(scored({ ...base, subcategory: 'General Flower' }).checks.specificSubcategory.passed).toBe(0);
  expect(scored({ ...base, subcategory: 'Other Topicals' }).checks.specificSubcategory.passed).toBe(0);
  expect(scored({ ...base, subcategory: 'Mother Plants' }).checks.specificSubcategory.passed).toBe(1);
  expect(scored({ ...base, subcategory: null }).checks.specificSubcategory.passed).toBe(0);
});

test('a blank field fails, and its points do not move to the other checks', () => {
  const base = byId('sample-01');
  const noBrand = scored({ ...base, brand: null });
  expect(noBrand.sections.description).toBe(90);
  expect(noBrand.score).toBe(98);
});

test('a size with no photo halves the image score, and sizes that do not count change nothing', () => {
  const base = byId('sample-01');
  const size = base.sizes[0]!;
  const twoSizes = { ...base, sizes: [size, { ...size, id: 'two', has_photo: false }] };
  expect(scored(twoSizes).sections.image).toBe(50);
  const ignored = [{ is_sample: true }, { is_promo: true }, { is_child: true }, { status: 'inactive' }].map((part, at) => ({ ...size, id: `x${at}`, has_photo: false, description: null, ...part }));
  expect(scored({ ...base, sizes: [size, ...ignored] }).score).toBe(100);
});

test('a product with no size that counts scores 0 for image and description, and keeps the rest', () => {
  const base = byId('sample-01');
  const result = scored({ ...base, sizes: base.sizes.map((size) => ({ ...size, status: 'inactive' })) });
  expect(result.sections).toEqual({ image: 0, description: 0, productDetails: 100, attributes: 100 });
  expect(result.score).toBe(33);
  expect(result.tips.map(({ check }) => check)).toContain('imageExists');
});

test('a section average of 37.5 rounds up to 38', () => {
  const base = byId('sample-07');
  const [size] = base.sizes;
  const short = { ...size!, id: 'a', has_photo: true };
  const long = { ...size!, id: 'b', has_photo: false, description: 'x'.repeat(101) };
  const result = scored({ ...base, classification: null, subcategory: 'General', flavors: ['Mint'], sizes: [short, long] });
  expect(result.sections).toEqual({ image: 50, description: 38, productDetails: 0, attributes: 100 });
  expect(result.score).toBe(43);
});

test('a total of 54.5 rounds up to 55', () => {
  const base = byId('sample-01');
  const [size] = base.sizes;
  const named = { ...size!, id: 'a', description: 'A bright hybrid, cured slowly and packed by hand in small glass jars for a smooth, even smoke every time.' };
  const plain = { ...size!, id: 'b', has_photo: false, description: 'x'.repeat(101) };
  const result = scored({ ...base, effects: [], flavors: [], sizes: [named, plain] });
  expect(named.description.length).toBeGreaterThan(100);
  expect(result.sections).toEqual({ image: 50, description: 50, productDetails: 100, attributes: 0 });
  expect(result.score).toBe(55);
});

test('the bands start at the example limits, 60 and 90', () => {
  expect([0, 59, 60, 89, 90, 100].map((score) => bandOf(score).label)).toEqual(['Needs Work', 'Needs Work', 'Fair', 'Fair', 'Strong', 'Strong']);
  expect(BANDS.map(({ label, min, max, hex }) => ({ label, min, max, hex }))).toEqual(rubric.bands.map(({ label, min, max, hex }) => ({ label, min, max, hex })));
});

test('no source, test, or fixture defines any other limits', () => {
  const files = ['src/demos', 'src/pages', 'src/content', 'tests'].flatMap((dir) => listFiles(dir)).filter((file) => /\.(tsx?|astro|json|md)$/.test(file));
  const found = files.flatMap((file) => bandLimits(readFileSync(file, 'utf8')).map((limits) => ({ file, limits })));
  expect(found.length).toBeGreaterThanOrEqual(2 * EXAMPLE_LIMITS.length);
  expect(found.filter(({ limits }) => !EXAMPLE_LIMITS.includes(limits))).toEqual([]);
});

test('the weights are the real ones and add up to 100', () => {
  expect(SECTIONS.map(({ id, weight }) => [id, weight])).toEqual(rubric.sections.map(({ id, weight }) => [id, Math.round(weight * 100)]));
  expect(SECTIONS.reduce((sum, { weight }) => sum + weight, 0)).toBe(100);
  const points = rubric.sections.flatMap(({ checks }) => checks.map(({ id, points }) => [id, points]));
  expect(CHECKS.map(({ id, section, share }) => [id, (SECTIONS.find((each) => each.id === section)!.weight * share) / 100])).toEqual(points);
});

test('the card shows the new tips, in the rubric\'s order, and promises no sales', () => {
  const tips = scored(byId('sample-02')).tips;
  const order = rubric.tip_order.flatMap((section) => rubric.sections.find(({ id }) => id === section)!.checks.map(({ id, tip }) => ({ check: id, text: tip })));
  expect(tips.map(({ check, text }) => ({ check, text }))).toEqual(order);
  for (const { text } of tips) expect(text).not.toMatch(/%|sell|sales|drive|boost|increase|uplift|improve/i);
});

test('a tip shows when any size that counts fails its check', () => {
  const tips = scored(byId('sample-06')).tips.map(({ check }) => check);
  expect(tips).toEqual(['containsClassification', 'containsEffectAttribute', 'containsBrand', 'containsCategory', 'containsProductName', 'containsFlavorAttribute', 'imageExists']);
  expect(scored(byId('sample-01')).tips).toEqual([]);
});
