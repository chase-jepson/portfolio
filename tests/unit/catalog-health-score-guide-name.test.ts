import { expect, test } from 'vitest';
import { noteOf } from '../../src/demos/catalog-health-score/guide';
import { HERO } from '../../src/demos/catalog-health-score/listings';
import { reduce, startState, type Action, type State } from '../../src/demos/catalog-health-score/store';

const run = (state: State, ...actions: Action[]) => actions.reduce(reduce, state);
const OTHER = 'cloud-ladder';

function saveHero(state: State, change: Partial<State['products'][number]>): State {
  const open = run(state, { type: 'open', id: HERO });
  return run(open, { type: 'edit', draft: { ...open.drawer!.draft, ...change } }, { type: 'save', minutes: 1, andClose: true });
}

const renamed = saveHero(startState, { name: 'Fixture' });

test('the guide and its button call the first product by the name in the list', () => {
  expect(renamed.products.find(({ id }) => id === HERO)!.name).toBe('Fixture');
  expect(noteOf(renamed)).toEqual({
    text: 'Each ring scores one listing, from 0 to 100. Which one would you fix first? Fixture scores 0.',
    action: { label: 'Open Fixture', short: 'Open', step: 'open' },
  });

  const classified = saveHero(renamed, { classification: 'Sativa' });
  const { text, action } = noteOf(classified);
  expect(text).toMatch(/^Fixture is at \d+\. Open it again to keep going\.$/);
  expect(action).toEqual({ label: 'Open Fixture', short: 'Open', step: 'open' });

  expect(noteOf(run(renamed, { type: 'open', id: OTHER })).action).toEqual({ label: 'Back to Fixture', step: 'open' });
  expect(noteOf(saveHero(renamed, { isActive: false })).text).toBe('Fixture is inactive now, so it gets no score.');
});

test('no line of the guide keeps the old name after a new one is saved', () => {
  const states = [renamed, saveHero(renamed, { classification: 'Sativa' }), run(renamed, { type: 'open', id: OTHER }), saveHero(renamed, { isActive: false }), run(renamed, { type: 'open', id: HERO })];
  for (const state of states) expect(JSON.stringify(noteOf(state))).not.toContain('Sunday Static');
});

test('a name that is typed but not saved doesn\'t change the guide yet, because the list doesn\'t show it', () => {
  const open = run(startState, { type: 'open', id: HERO });
  const typed = run(open, { type: 'edit', draft: { ...open.drawer!.draft, name: '', isActive: false } });
  expect(noteOf(typed).text).toBe('Sunday Static is inactive now, so it gets no score.');
});

test('a name with a dollar sign shows as it was typed', () => {
  expect(noteOf(saveHero(startState, { name: 'Two $& Three $1' })).action!.label).toBe('Open Two $& Three $1');
});

test('with its first name, the guide reads as before', () => {
  expect(noteOf(startState)).toEqual({
    text: 'Each ring scores one listing, from 0 to 100. Which one would you fix first? Sunday Static scores 0.',
    action: { label: 'Open Sunday Static', short: 'Open', step: 'open' },
  });
  expect(noteOf(run(startState, { type: 'open', id: OTHER })).action).toEqual({ label: 'Back to Sunday Static', step: 'open' });
});
