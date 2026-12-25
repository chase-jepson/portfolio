import { expect, test } from 'vitest';
import { sentence, type Entry } from '../../src/demos/product-catalog/history';
import { FEATURES } from '../../src/demos/prompt-to-product/copy';
import { inFirstWords, seedEntries } from '../../src/demos/prompt-to-product/log';
import { entriesOf, hasChanges, HERO, reduce, startState, type Action, type State } from '../../src/demos/prompt-to-product/store';

const run = (state: State, ...actions: Action[]) => actions.reduce(reduce, state);
const drawer = run(startState, { type: 'show', feature: 'drawer', version: 'shipped' });
const withPrice = (state: State, price: string): Action => {
  const { draft } = state.drawer!;
  return { type: 'edit', draft: { ...draft, skus: draft.skus.map((sku, index) => (index === 0 ? { ...sku, price } : sku)) } };
};
const texts = (entries: readonly Entry[]) => entries.flatMap(({ groups }) => groups.flatMap(({ changes }) => changes.map((item) => sentence(item).map(({ text }) => text).join(''))));

test('each tab starts with its own screen open', () => {
  expect(startState).toMatchObject({ feature: 'export', version: 'first', isExportOpen: true });
  expect(run(startState, { type: 'show', feature: 'log' })).toMatchObject({ isLogOpen: true, isExportOpen: false, drawer: { draft: { id: HERO } } });
  expect(drawer).toMatchObject({ isLogOpen: false, isExportOpen: false, drawer: { section: 'product' } });
});

test('switching versions keeps what the visitor did', () => {
  const edited = run(drawer, withPrice(drawer, '35.00'), { type: 'section', id: 'pricing' });
  const switched = run(edited, { type: 'show', version: 'first' });
  expect(switched.drawer).toBe(edited.drawer);
});

test('a save changes the list and writes an entry in the visitor\'s name', () => {
  const saved = run(drawer, withPrice(drawer, '35.00'), { type: 'save', minutes: 3 });
  expect(hasChanges(saved)).toBe(false);
  expect(saved.products[0]).toMatchObject({ id: HERO, updated: '2027-01-15T14:08' });
  const [mine, ...older] = entriesOf(saved, saved.products[0]!);
  expect(mine).toMatchObject({ who: 'You', when: '2027-01-15T14:08' });
  expect(texts([mine!])).toEqual(['Base Price was updated from $20 to $35']);
  expect(older).toEqual(seedEntries(saved.products[0]!));
  expect(saved).not.toHaveProperty('message');
  expect(run(saved, { type: 'open-log' }).isLogOpen).toBe(true);
});

test('leaving with changes asks first, and every answer works', () => {
  const edited = run(drawer, withPrice(drawer, '35.00'));
  const asked = run(edited, { type: 'open-product', id: 'harbor-fog' });
  expect(asked.drawer).toMatchObject({ draft: { id: HERO }, question: { next: 'harbor-fog' } });

  const discarded = run(asked, { type: 'discard' });
  expect([discarded.drawer!.draft.id, discarded.products]).toEqual(['harbor-fog', startState.products]);

  const saved = run(asked, { type: 'save', minutes: 0, andClose: true });
  expect([saved.drawer!.draft.id, saved.products[0]!.skus[0]!.price]).toEqual(['harbor-fog', '35.00']);

  expect(run(asked, { type: 'stay' }).drawer).toMatchObject({ draft: edited.drawer!.draft, question: undefined });
});

test.each(['first', 'shipped'] as const)('switching features with an unsaved edit asks first (%s)', (version) => {
  const from = run(startState, { type: 'show', feature: 'drawer', version });
  const edited = run(from, withPrice(from, '35.00'));
  const asked = run(edited, { type: 'show', feature: 'log' });
  expect(asked).toMatchObject({ feature: 'drawer', drawer: { draft: edited.drawer!.draft, question: { feature: 'log' } } });

  expect(run(asked, { type: 'stay' })).toMatchObject({ feature: 'drawer', drawer: { draft: edited.drawer!.draft, question: undefined } });
  const discarded = run(asked, { type: 'discard' });
  expect(discarded).toMatchObject({ feature: 'log', isLogOpen: true, products: startState.products });
  const saved = run(asked, { type: 'save', minutes: 0, andClose: true });
  expect(saved).toMatchObject({ feature: 'log', isLogOpen: true });
  expect(saved.products[0]!.skus[0]!.price).toBe('35.00');
  expect(saved.drawer!.draft).toEqual(saved.products[0]);
});

test('switching features asks nothing when nothing would be lost', () => {
  expect(run(drawer, { type: 'show', feature: 'log' }).feature).toBe('log');
  const blank = run(drawer, { type: 'add-product' });
  expect(run(blank, { type: 'show', feature: 'export' }).feature).toBe('export');
});

test('the first line leads with the switch between the versions', () => {
  expect(FEATURES[0]!.sides.first.text).toMatch(/^Press “What shipped”/);
});

test('without changes the drawer just closes, or shows the next product', () => {
  expect(run(drawer, { type: 'close-drawer' }).drawer).toBeUndefined();
  expect(run(drawer, { type: 'open-product', id: 'harbor-fog' }).drawer!.draft.id).toBe('harbor-fog');
  expect(run(drawer, { type: 'open-product', id: HERO })).toBe(drawer);
});

test('an unsaved edit survives a click on "Add Product"', () => {
  const asked = run(drawer, withPrice(drawer, '35.00'), { type: 'add-product' });
  expect(asked.drawer).toMatchObject({ draft: { id: HERO }, question: {} });
  expect(run(asked, { type: 'discard' }).drawer).toMatchObject({ isNew: true, draft: { name: '' } });
});

test('a copy gets its own name, no barcode, and its own log after a save', () => {
  const copied = run(drawer, { type: 'copy-product' });
  expect(copied.drawer).toMatchObject({ isNew: true, draft: { name: 'Lemon Static (Copy)' } });
  expect(copied.drawer!.draft.skus.every(({ barcodes }) => barcodes.every((code) => code === ''))).toBe(true);
  const saved = run(copied, { type: 'save', minutes: 1 });
  expect(saved.products).toHaveLength(startState.products.length + 1);
  expect(entriesOf(saved, saved.products[0]!)).toHaveLength(1);
});

test('no sentence in the log uses the word that the prompt ruled out', () => {
  const all = startState.products.flatMap((product) => texts(seedEntries(product)));
  expect(all.length).toBeGreaterThan(60);
  expect(all.filter((text) => /changed/i.test(text))).toEqual([]);
});

test('the first version says "Price" with cents, and the released one says "Base Price" without', () => {
  const [entry] = seedEntries(startState.products.find(({ id }) => id === HERO)!);
  const item = entry!.groups[0]!.changes[0]!;
  const text = (each: typeof item) => sentence(each).map((piece) => piece.text).join('');
  expect(text(item)).toBe('Base Price was updated from $30 to $20');
  expect(text(inFirstWords(item))).toBe('Price was updated from $30.00 to $20.00');
});

test('the prompt is quoted word for word', () => {
  expect(FEATURES[1]!.sides.first.quote).toBe('Instead of using the word changed, we should always say updated when there is a before and after.');
});
