import { expect, test } from 'vitest';
import { isComplete } from '../../src/demos/product-catalog/ProductDrawer';
import { emptyProduct } from '../../src/demos/product-catalog/products';
import { FEATURES } from '../../src/demos/prompt-to-product/copy';
import { entriesOf, hasChanges, HERO, reduce, startState, type Action, type Feature, type State } from '../../src/demos/prompt-to-product/store';

const OTHER = 'harbor-fog';
const IDS = [HERO, OTHER];
const TABS = FEATURES.map(({ id }) => id);

const run = (state: State, ...actions: Action[]) => actions.reduce(reduce, state);
const named = (state: State, name: string): Action => ({ type: 'edit', draft: { ...state.drawer!.draft, name } });
const typed = (state: State) => named(state, `${state.drawer!.draft.name}!`);
const yes: Action = { type: 'save', minutes: 1, andClose: true };
const no: Action = { type: 'discard' };

const drawsDrawer = ({ version, feature }: State) => version === 'shipped' || feature === 'drawer';
const isBlank = ({ drawer }: State) => !!drawer?.isNew && JSON.stringify(drawer.draft) === JSON.stringify(emptyProduct(drawer.draft.id));
const canSave = (state: State) => !!state.drawer && isComplete(state.drawer.draft);

interface Press {
  name: string;
  actions: Action[];
}

function presses(state: State): Press[] {
  const { drawer, version, feature, isExportOpen, isLogOpen } = state;
  const all: Press[] = [];
  const add = (name: string, ...actions: Action[]) => all.push({ name, actions });
  const edits = () => {
    add('type in the name', typed(state));
    add('empty the name', named(state, ''));
  };

  for (const tab of TABS) if (tab !== feature) add(`tab ${tab}`, { type: 'show', feature: tab });
  add(version === 'first' ? 'What shipped' : 'First version', { type: 'show', version: version === 'first' ? 'shipped' : 'first' });

  if (version === 'shipped') {
    const isAsking = !!drawer?.question;
    const isCovered = isExportOpen || isLogOpen || isAsking;
    if (!isCovered) {
      for (const id of IDS) add(`row ${id}`, { type: 'open-product', id });
      add('Add Product', { type: 'add-product' });
      add('Export Catalog', { type: 'open-export' });
    }
    if (drawer && !isCovered) {
      edits();
      if (hasChanges(state) && canSave(state)) add('Save', { type: 'save', minutes: 1 });
      add('close the drawer', { type: 'close-drawer' });
      if (!drawer.isNew) add('Copy Product', { type: 'copy-product' });
      if (!drawer.isNew) add('View History Log', { type: 'open-log' });
    }
    if (drawer && isLogOpen) add('close the log', { type: 'close-log' });
    if (isAsking && canSave(state)) add('Yes', yes);
    if (isAsking) add('No', no);
    if (isAsking) add('stay', { type: 'stay' });
    if (isExportOpen) add('close the export', { type: 'close-export' });
    return all;
  }
  if (feature === 'export') {
    add(isExportOpen ? 'close the export' : 'Export', { type: isExportOpen ? 'close-export' : 'open-export' });
  } else if (feature === 'log') {
    if (drawer && isLogOpen) add('close the log', { type: 'close-log' });
    if (!isLogOpen) for (const id of IDS) add(`check ${id}, View History Log`, { type: 'open-product', id }, { type: 'open-log' });
  } else if (drawer) {
    edits();
    add('Cancel', no);
    if (canSave(state)) add('Save & Close', yes);
    if (drawer.question) add('stay', { type: 'stay' });
  } else {
    for (const id of IDS) add(`row ${id}`, { type: 'open-product', id });
    add('Add Product', { type: 'add-product' });
    add('Duplicate', { type: 'open-product', id: OTHER }, { type: 'copy-product' });
  }
  return all;
}

function problems(state: State): string[] {
  const found: string[] = [];
  const { drawer } = state;
  if (drawer?.question && !drawsDrawer(state)) found.push('a question that this screen does not draw');
  if (hasChanges(state) && !drawsDrawer(state)) found.push('an unsaved edit that this screen does not show');
  if (state.version === 'first' && state.feature === 'log' && state.isLogOpen && !drawer) found.push('a dimmed page with no log on it');

  const targets: { name: string; show: Action; isThere: (next: State) => boolean }[] = [
    ...TABS.filter((tab) => tab !== state.feature).map((tab) => ({ name: `tab ${tab}`, show: { type: 'show' as const, feature: tab }, isThere: (next: State) => next.feature === tab })),
    ...(['first', 'shipped'] as const).filter((version) => version !== state.version).map((version) => ({ name: version, show: { type: 'show' as const, version }, isThere: (next: State) => next.version === version })),
  ];
  for (const { name, show, isThere } of targets) {
    const next = reduce(state, show);
    if (isThere(next)) {
      const hadEdit = hasChanges(state) && !isBlank(state);
      if (hadEdit && JSON.stringify(next.drawer?.draft) !== JSON.stringify(drawer!.draft)) found.push(`${name} drops the edit without a question`);
      continue;
    }
    if (!next.drawer?.question || !drawsDrawer(next)) found.push(`${name} is dead`);
    else if (!isThere(run(next, no))) found.push(`${name} stays dead after "No"`);
    else if (canSave(next) && !isThere(run(next, yes))) found.push(`${name} stays dead after "Yes"`);
    else if (JSON.stringify(run(next, { type: 'stay' }).drawer?.draft) !== JSON.stringify(drawer?.draft)) found.push(`${name}: staying loses the edit`);
  }

  if (state.version === 'first' && state.feature === 'log' && !state.isLogOpen) {
    for (const id of IDS) {
      const opened = run(state, { type: 'open-product', id }, { type: 'open-log' });
      if (!opened.isLogOpen || opened.drawer?.draft.id !== id) found.push(`View History Log for ${id} shows the log of ${opened.drawer?.draft.id ?? 'nothing'}`);
    }
  }
  return found;
}

const kindOf = (state: State) => {
  const { drawer } = state;
  if (!drawer) return null;
  const isListed = state.products.some(({ id }) => id === drawer.draft.id);
  return [drawer.draft.id === HERO, isListed, drawer.isNew, hasChanges(state), isBlank(state), canSave(state), drawer.question ?? null];
};
const keyOf = (state: State) => JSON.stringify([state.feature, state.version, state.isLogOpen, state.isExportOpen, kindOf(state)]);

function walk() {
  const seen = new Map<string, string[]>([[keyOf(startState), []]]);
  const failures: string[] = [];
  const queue: [State, string[]][] = [[startState, []]];
  while (queue.length > 0) {
    const [state, path] = queue.shift()!;
    for (const problem of problems(state)) failures.push(`${path.join(' > ') || 'start'}: ${problem}`);
    for (const press of presses(state)) {
      const next = run(state, ...press.actions);
      const key = keyOf(next);
      if (seen.has(key)) continue;
      seen.set(key, [...path, press.name]);
      queue.push([next, [...path, press.name]]);
    }
  }
  return { seen, failures };
}

const logShipped = run(startState, { type: 'show', feature: 'log' }, { type: 'show', version: 'shipped' }, { type: 'close-log' });
const edited = run(logShipped, named(logShipped, 'Lemon Static Two'));

test('no press leads to a dead tab, a lost question, or the log of another product', () => {
  const { seen, failures } = walk();
  expect(failures.slice(0, 12)).toEqual([]);
  expect(failures).toHaveLength(0);
  expect(seen.size).toBeGreaterThan(150);
});

test('the walk reaches every screen with an edit, with the log open, and with the export open', () => {
  const { seen } = walk();
  const keys = [...seen.keys()].map((key) => JSON.parse(key) as [Feature, string, boolean, boolean, unknown[] | null]);
  for (const tab of TABS) {
    const here = keys.filter(([feature, version]) => feature === tab && version === 'shipped');
    expect(here.some(([, , , , kind]) => kind?.[3] === true), `${tab}: an edit`).toBe(true);
    expect(here.some(([, , isLogOpen, , kind]) => isLogOpen && kind?.[3] === true), `${tab}: an edit under the log`).toBe(true);
    expect(here.some(([, , , isExportOpen, kind]) => isExportOpen && kind?.[3] === true), `${tab}: an edit under the export`).toBe(true);
    expect(here.some(([, , , , kind]) => kind?.[2] === true && kind[4] === false), `${tab}: a new product with text`).toBe(true);
    expect(here.some(([, , , , kind]) => kind?.[4] === true), `${tab}: a blank form`).toBe(true);
  }
});

test.each(['log', 'export'] as const)('a flip to a first version without a drawer asks about the edit first (%s)', (tab) => {
  const from = run(startState, { type: 'show', feature: tab }, { type: 'show', version: 'shipped' }, { type: 'close-log' }, { type: 'close-export' }, { type: 'open-product', id: HERO });
  const dirty = run(from, named(from, 'Lemon Static Two'));
  const asked = run(dirty, { type: 'show', version: 'first' });
  expect(asked).toMatchObject({ version: 'shipped', feature: tab, drawer: { draft: { name: 'Lemon Static Two' }, question: { version: 'first' } } });
  expect(asked.export).toBe(dirty.export);

  expect(run(asked, { type: 'stay' })).toMatchObject({ version: 'shipped', drawer: { draft: { name: 'Lemon Static Two' }, question: undefined } });

  const saved = run(asked, yes);
  expect(saved).toMatchObject({ version: 'first', feature: tab, drawer: { draft: { id: HERO, name: 'Lemon Static Two' }, question: undefined } });
  expect(saved.products[0]).toMatchObject({ id: HERO, name: 'Lemon Static Two' });
  expect(hasChanges(saved)).toBe(false);

  const dropped = run(asked, no);
  expect(dropped).toMatchObject({ version: 'first', feature: tab, products: startState.products, drawer: { draft: { id: HERO, name: 'Lemon Static' }, question: undefined } });
  expect(hasChanges(dropped)).toBe(false);
});

test('after the answer every tab works, and the log is the checked product\'s own', () => {
  const asked = run(edited, { type: 'show', version: 'first' });
  expect(asked.drawer!.question).toEqual({ version: 'first' });
  for (const answer of [yes, no]) {
    const first = run(asked, answer);
    expect(run(first, { type: 'show', feature: 'export' })).toMatchObject({ feature: 'export', isExportOpen: true });
    expect(run(first, { type: 'show', feature: 'drawer' })).toMatchObject({ feature: 'drawer', drawer: { draft: { id: HERO } } });
    const log = run(first, { type: 'open-product', id: OTHER }, { type: 'open-log' });
    expect(log).toMatchObject({ isLogOpen: true, drawer: { draft: { id: OTHER } } });
    expect(log.drawer!.question).toBeUndefined();
    expect(entriesOf(log, log.drawer!.draft).map(({ id }) => id)).toEqual([`${OTHER}-1`, `${OTHER}-start`]);
  }
});

test('the log stays open through the question when it was open before', () => {
  const underLog = run(edited, { type: 'open-log' }, { type: 'show', version: 'first' });
  expect(underLog).toMatchObject({ version: 'shipped', isLogOpen: true, drawer: { question: { version: 'first' } } });
  const saved = run(underLog, yes);
  expect(saved).toMatchObject({ version: 'first', isLogOpen: true, drawer: { draft: { id: HERO } } });
  expect(entriesOf(saved, saved.drawer!.draft)[0]).toMatchObject({ who: 'You' });
  expect(run(underLog, no)).toMatchObject({ version: 'first', isLogOpen: true, drawer: { draft: { id: HERO, name: 'Lemon Static' } } });
});

test('a new product that was never saved goes away with "No", and stays in the list with "Yes"', () => {
  const copied = run(logShipped, { type: 'copy-product' }, { type: 'show', version: 'first' });
  expect(copied).toMatchObject({ version: 'shipped', drawer: { isNew: true, question: { version: 'first' } } });
  expect(run(copied, no)).toMatchObject({ version: 'first', drawer: undefined, isLogOpen: false, products: startState.products });
  const saved = run(copied, yes);
  expect(saved).toMatchObject({ version: 'first', drawer: { isNew: false, draft: { name: 'Lemon Static (Copy)' } } });
  expect(saved.products).toHaveLength(startState.products.length + 1);
});

test('a flip with nothing to lose never asks', () => {
  const flipped = run(logShipped, { type: 'show', version: 'first' });
  expect(flipped).toMatchObject({ version: 'first', feature: 'log' });
  expect(flipped.drawer).toBe(logShipped.drawer);

  const blank = run(logShipped, { type: 'add-product' }, { type: 'show', version: 'first' });
  expect(blank).toMatchObject({ version: 'first', feature: 'log', drawer: undefined });
  expect(run(blank, { type: 'open-product', id: OTHER }, { type: 'open-log' })).toMatchObject({ isLogOpen: true, drawer: { draft: { id: OTHER } } });

  const drawerTab = run(startState, { type: 'show', feature: 'drawer', version: 'shipped' });
  const dirty = run(drawerTab, named(drawerTab, 'Lemon Static Two'));
  const first = run(dirty, { type: 'show', version: 'first' });
  expect(first).toMatchObject({ version: 'first', feature: 'drawer' });
  expect(first.drawer).toBe(dirty.drawer);
  expect(run(first, { type: 'show', version: 'shipped' }).drawer).toBe(dirty.drawer);
});

test('a later press replaces the question, and the last one decides where "No" leads', () => {
  const toTab = run(edited, { type: 'show', version: 'first' }, { type: 'show', feature: 'export' });
  expect(toTab).toMatchObject({ version: 'shipped', feature: 'log', drawer: { question: { feature: 'export' } } });
  expect(run(toTab, no)).toMatchObject({ version: 'shipped', feature: 'export' });

  const toVersion = run(edited, { type: 'open-product', id: OTHER }, { type: 'show', version: 'first' });
  expect(toVersion).toMatchObject({ version: 'shipped', drawer: { draft: { id: HERO }, question: { version: 'first' } } });
  expect(run(toVersion, no)).toMatchObject({ version: 'first', feature: 'log', drawer: { draft: { id: HERO } } });
});
