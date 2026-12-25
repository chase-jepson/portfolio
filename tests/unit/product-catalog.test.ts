import { expect, test } from 'vitest';
import { activePrices, demoTime, listDate, logDate, priceText, sizeLabel, skuName } from '../../src/demos/product-catalog/format';
import { change, changesBetween, changesOfNew, sentence, titlePiece, type Change } from '../../src/demos/product-catalog/history';
import { findProducts, optionsOf, sortProducts } from '../../src/demos/product-catalog/list';
import { isComplete } from '../../src/demos/product-catalog/ProductDrawer';
import { emptyProduct, products } from '../../src/demos/product-catalog/products';
import { listings } from '../../src/demos/catalog-health-score/listings';
import type { Product, Sku } from '../../src/demos/product-catalog/types';

const byId = (id: string) => products.find((product) => product.id === id)!;
const lemon = byId('lemon-static');
const words = (item: Parameters<typeof sentence>[0]) => sentence(item).map(({ text }) => text).join('');
const withSku = (product: Product, part: Partial<Sku>): Product => ({ ...product, skus: product.skus.map((sku, index) => (index === 0 ? { ...sku, ...part } : sku)) });

test('sizes, names, and prices read as in the app', () => {
  expect(byId('campfire-pre-roll').skus.map(sizeLabel)).toEqual(['1 g', '1 g - Sample', '2 g - 2 Pack']);
  expect(byId('pocket-grinder').skus.map(sizeLabel)).toEqual(['One size']);
  expect(skuName(lemon, lemon.skus[0]!)).toBe('Lemon Static - 3.5 g');
  expect(priceText(lemon)).toBe('$20.00 - $180.00');
  expect(priceText(byId('open-jar-haze'))).toBe('By the Gram');
  expect(priceText(byId('night-porter'))).toBe('$10.00');
  expect(priceText(emptyProduct('x'))).toBe('-');
});

test('dates read as in the list and in the log', () => {
  expect(listDate('2027-01-14T11:30')).toBe('Thu, Jan 14, 11:30 AM');
  expect(logDate('2027-01-14T16:05')).toBe('14 January 2027, 04:05 PM');
  expect(logDate('2027-01-14T00:00')).toBe('14 January 2027, 12:00 AM');
  expect(demoTime(0)).toBe('2027-01-15T14:05');
  expect(demoTime(61.9)).toBe('2027-01-15T15:06');
});

test('options in one filter add up, and filters narrow each other', () => {
  const flower = findProducts(products, { Category: ['Flower'] }, '');
  const two = findProducts(products, { Category: ['Flower', 'Preroll'] }, '');
  expect(two.length).toBeGreaterThan(flower.length);
  expect(findProducts(products, { Category: ['Flower'], Classification: ['Sativa'] }, '').map(({ name }) => name)).toEqual(['Open Jar Haze', 'Lemon Static']);
  expect(findProducts(products, { Status: [] }, '')).toHaveLength(products.length);
});

test('the search reads the name and the brand', () => {
  expect(findProducts(products, {}, ' lemon ').map(({ id }) => id)).toEqual(['lemon-static', 'lemon-orbit-gummies']);
  expect(findProducts(products, {}, 'tidewhistle').every(({ brand }) => brand === 'Tidewhistle')).toBe(true);
});

test('every filter has something to offer', () => {
  for (const filter of ['Aroma', 'Effects', 'Flavor', 'General', 'Ingredients', 'Internal Tags', 'Size / Amount'] as const) {
    expect(optionsOf(products, filter).length, filter).toBeGreaterThan(1);
  }
});

test('the list starts with the newest change, and a price sorts by its lowest', () => {
  expect(sortProducts(products, { key: 'updated', direction: 'descending' }).map(({ id }) => id)).toEqual(products.map(({ id }) => id));
  expect(sortProducts(products.slice(0, 5), { key: 'price', direction: 'descending' })[0]!.id).toBe('open-jar-haze');
});

test('the log says "updated" with a before and an after, and "set" without a before', () => {
  expect(words(change('Subcategory', 'Pre-Ground', 'Pre-Pack')!)).toBe('Subcategory was updated from Pre-Ground to Pre-Pack');
  expect(words(change('Strain', '', 'Haze')!)).toBe('Strain was set to Haze');
  expect(change('Strain', 'Haze', 'Haze')).toBeUndefined();
});

test('a save writes one group for the product and one for each size that changed', () => {
  const after = withSku({ ...lemon, brand: 'Tidewhistle' }, { price: '32.00', isHidden: false, description: 'New' });
  const groups = changesBetween(lemon, after);
  expect(groups.map(({ title }) => title)).toEqual(['Product updated', '3.5 g SKU updated']);
  expect(groups[0]!.changes.map(words)).toEqual(['Brand was updated from Quillbright to Tidewhistle']);
  const [hidden, description, price] = groups[1]!.changes.map(words);
  expect(price).toBe('Base Price was updated from $20 to $32');
  expect(description).toMatch(/^Description was updated from "Lemon Static: .*" to "New"$/);
  expect(hidden).toBe('Hide from menu was disabled');
});

test('store prices and attributes have their own sentences', () => {
  const fog = byId('harbor-fog');
  const last = fog.skus.at(-1)!;
  const after = { ...fog, attributes: { ...fog.attributes, Effects: ['Focused', 'Social'] }, skus: [...fog.skus.slice(0, -1), { ...last, storePrices: {} }] };
  const [product, sku] = changesBetween(fog, after);
  expect(product!.changes).toEqual([
    { kind: 'list', title: 'Effects attributes added', items: ['Social'] },
    { kind: 'list', title: 'Effects attributes removed', items: ['Happy'] },
  ]);
  expect(sku!.changes.map(words)).toEqual(['Store price of $48 was removed for Lookout Road']);
});

test('the marker goes only on words that the live log was seen with', () => {
  const marked = (item: Change) => sentence(item).filter(({ isFixed }) => isFixed).map(({ text }) => text);
  expect(marked({ kind: 'updated', field: 'Brand', from: 'A', to: 'B' })).toEqual([' was updated from ', ' to ']);
  expect(marked({ kind: 'set', field: 'Brand', to: 'B' })).toEqual([' was set to ']);
  expect(marked({ kind: 'images', title: 'Images added', images: [] })).toEqual(['Images added']);
  const unseen: Change[] = [
    { kind: 'removed', field: 'Brand', from: 'A' },
    { kind: 'switched', field: 'Hide from menu', isOn: true },
    { kind: 'store-price', store: 'Lookout Road', from: '$28', to: '' },
    { kind: 'store-price', store: 'Lookout Road', from: '', to: '$28' },
    { kind: 'images', title: 'Images removed', images: [] },
    { kind: 'list', title: 'General attributes added', items: [] },
  ];
  expect(unseen.flatMap(marked)).toEqual([]);
  const titles = ['Product updated', '3.5 g SKU updated', '28 g SKU created', 'Flower product created'];
  expect(titles.filter((title) => titlePiece(title).isFixed)).toEqual(['Product updated', '3.5 g SKU updated']);
});

test('nothing changed means nothing to log', () => {
  expect(changesBetween(lemon, { ...lemon })).toEqual([]);
});

test('a new product starts its log with what was set', () => {
  const [created] = changesOfNew({ ...lemon, id: 'copy' });
  expect(created!.title).toBe('Flower product created');
  expect(created!.changes.map(words)[0]).toBe('Name was set to Lemon Static');
});

test('a price that is not a number blocks the save and never shows as one', () => {
  const broken = withSku(lemon, { price: '12,5' });
  expect([isComplete(lemon), isComplete(broken), isComplete(withSku(lemon, { price: '' }))]).toEqual([true, false, true]);
  expect(isComplete(withSku(lemon, { storePrices: { 'Wickerby - Ferry Lane': 'ten' } }))).toBe(false);
  expect(isComplete(withSku(lemon, { amount: ' ' }))).toBe(false);
  expect(priceText(broken)).toBe('$50.00 - $180.00');
});

test.each([
  ['amount', ['-2', '0', 'abc', '1e3', '9'.repeat(309)], ['3.5', '.5', '100']],
  ['count', ['abc', '0', '-1', '1.5', '9'.repeat(309)], ['1', '12']],
  ['price', ['9'.repeat(309), '9'.repeat(17), '-1'], ['0', '19.99', '']],
] as const)('an impossible %s blocks the save', (field, wrong, right) => {
  expect(wrong.filter((value) => isComplete(withSku(lemon, { [field]: value })))).toEqual([]);
  expect(right.filter((value) => !isComplete(withSku(lemon, { [field]: value })))).toEqual([]);
});

test('every invented product passes its own checks', () => {
  expect([...products, ...listings].filter((product) => !isComplete(product)).map(({ name }) => name)).toEqual([]);
});

test('tier prices replace hidden flat prices and overrides only when saved', () => {
  const draft = withSku(lemon, { tier: 'Sample tier', price: 'wrong', storePrices: { 'Ferry Lane': '8' } });
  expect(isComplete(draft)).toBe(true);
  expect(activePrices(draft).skus[0]).toMatchObject({ tier: 'Sample tier', price: '', storePrices: {} });
  expect(draft.skus[0]!.price).toBe('wrong');
  expect(activePrices(lemon)).toEqual(lemon);
});

test('the released history log distinguishes an override, a correction, and clearing a field', () => {
  const store = 'Wickerby - Lookout Road';
  const first = withSku(lemon, { storePrices: { [store]: '23' } });
  const updated = withSku(first, { storePrices: { [store]: '23.50' } });
  const messages = (from: Product, to: Product) => changesBetween(from, to).flatMap((group) => group.changes.map(words));
  expect(messages(withSku(lemon, { storePrices: {} }), first)).toEqual(['Store price was set to $23 for Lookout Road']);
  expect(messages(first, updated)).toEqual(['Store price was updated from $23 to $23.50 for Lookout Road']);
  expect(messages(first, withSku(first, { storePrices: { [store]: '23.00' } }))).toEqual([]);
  expect(messages(first, withSku(first, { isActive: false }))).toEqual(['Status was updated from active to deactivated']);
  expect(words(change('Description', '"Blue"', '')!)).toBe('Description of "Blue" was removed');
});
