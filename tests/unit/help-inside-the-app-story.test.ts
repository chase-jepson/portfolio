import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { canSave } from '../../src/demos/help-inside-the-app/logic/collections';
import { hintFor } from '../../src/demos/help-inside-the-app/logic/hints';
import { MENUS, TOUR_TASK } from '../../src/demos/help-inside-the-app/logic/menus';
import { NOTES, START, tell, type Action, type Story } from '../../src/demos/help-inside-the-app/logic/story';
import { brokenRules, isPrivateDataMissing, privateRules } from './helpers/private-data';

const NOW = new Date(2026, 11, 21, 10);
const play = (actions: Action[], from: Story = START) => actions.reduce(tell, from);

const TO_THE_FORM: Action[] = [{ type: 'open', chapter: 'help' }, { type: 'guide', task: TOUR_TASK }, { type: 'proceed' }, { type: 'add' }, { type: 'create' }];
const BRAND: Action = { type: 'rule', list: 'include', index: 0, rule: { filter: 'Brand', values: ['Little Comet'] } };
const stepOf = ({ overlay }: Story) => (overlay?.kind === 'tour' ? overlay.step : null);

describe('the help menu', () => {
  test('opens for the page that the visitor is on', () => {
    expect(play([{ type: 'open', chapter: 'help' }, { type: 'close' }, { type: 'help' }]).overlay).toEqual({ kind: 'menu', module: 'catalog' });
    expect(play([{ type: 'open', chapter: 'help' }, { type: 'page', page: 'discounts' }, { type: 'help' }]).overlay).toEqual({ kind: 'menu', module: 'discounts' });
  });

  test('All Resources opens another menu and leaves the page alone', () => {
    const story = play([{ type: 'open', chapter: 'help' }, { type: 'all-resources' }, { type: 'menu', module: 'organization' }]);
    expect(story.page).toBe('catalog');
    expect(story.overlay).toEqual({ kind: 'menu', module: 'organization' });
  });

  test('a tour that is not on this page says so and keeps the menu open', () => {
    for (const { name } of MENUS.catalog.tasks.filter((task) => task.name !== TOUR_TASK)) {
      const story = play([{ type: 'open', chapter: 'help' }, { type: 'guide', task: name }]);
      expect(story.note).toBe(NOTES.guide);
      expect(story.overlay).toMatchObject({ kind: 'menu', module: 'catalog' });
    }
  });

  test('a note goes away with the next thing that the visitor does', () => {
    expect(play([{ type: 'open', chapter: 'help' }, { type: 'article' }, { type: 'all-resources' }]).note).toBeNull();
  });
});

describe('the tour follows the app', () => {
  test('the demo opens on its first question, and one press goes on', () => {
    expect(stepOf(START)).toBe(0);
    expect(stepOf(tell(START, { type: 'proceed' }))).toBe(1);
    expect(tell(START, { type: 'close' })).toMatchObject({ chapter: 'help', page: 'catalog', overlay: null });
  });

  test('from the question to a saved collection, without a Next button', () => {
    const steps = [...TO_THE_FORM.slice(1), { type: 'name', name: 'Gummies' }, { type: 'category', category: 'Edible' }, BRAND, { type: 'save', now: NOW }] as Action[];
    const seen: (number | null)[] = [];
    const end = steps.reduce((story, action) => {
      const next = tell(story, action);
      seen.push(stepOf(next));
      return next;
    }, play([TO_THE_FORM[0]!]));
    expect(seen).toEqual([0, 1, 2, 3, 3, 4, 5, null]);
    expect(end.hasFinishedTour).toBe(true);
    expect(end.collections).toHaveLength(66);
    expect(end.collections[0]).toMatchObject({ name: 'Gummies', category: 'Edible' });
  });

  test('the name and the category can come in any order', () => {
    const categoryFirst = play([...TO_THE_FORM, { type: 'category', category: 'Edible' }]);
    expect(stepOf(categoryFirst)).toBe(3);
    expect(stepOf(play([{ type: 'name', name: 'G' }], categoryFirst))).toBe(4);
    expect(stepOf(play([{ type: 'name', name: ' ' }], categoryFirst))).toBe(3);
    expect(stepOf(play([{ type: 'fill-name' }], categoryFirst))).toBe(4);
  });

  test('it goes back to the name when the name is deleted, and on again with a new one', () => {
    const typed = play([...TO_THE_FORM, { type: 'category', category: 'Global' }, { type: 'name', name: 'X' }]);
    expect(stepOf(typed)).toBe(4);
    const empty = play([{ type: 'name', name: '' }], typed);
    expect(stepOf(empty)).toBe(3);
    expect(hintFor(empty, NOW)).toMatchObject({ text: '4 of 6. Type a name.', button: { label: 'Fill in a name' } });
    const ruled = play([BRAND], empty);
    expect(stepOf(ruled)).toBe(3);
    const named = play([{ type: 'fill-name' }], ruled);
    expect(stepOf(named)).toBe(5);
    expect(canSave(named.draft!)).toBe(true);
  });

  test('a rule that came before the name or the category is never asked for again', () => {
    const NAME: Action = { type: 'fill-name' };
    const CATEGORY: Action = { type: 'category', category: 'Edible' };
    for (const order of [[NAME, BRAND, CATEGORY], [BRAND, NAME, CATEGORY], [CATEGORY, BRAND, NAME], [BRAND, CATEGORY, NAME]]) {
      const early = play([...TO_THE_FORM, ...order.slice(0, 2)]);
      expect(stepOf(early)).toBe(3);
      const ready = play(order.slice(2), early);
      expect(stepOf(ready)).toBe(5);
      expect(play([{ type: 'save', now: NOW }], ready).hasFinishedTour).toBe(true);
    }
  });

  test('at the last step, Save works, or the tour goes back to what is missing', () => {
    const last = play([...TO_THE_FORM, { type: 'fill-name' }, { type: 'category', category: 'Global' }, BRAND]);
    expect(stepOf(last)).toBe(5);
    expect(stepOf(play([{ type: 'remove-rule', list: 'include', index: 0 }], last))).toBe(4);
    expect(stepOf(play([{ type: 'name', name: ' ' }], last))).toBe(3);
  });

  test('a manual collection keeps the window open and the tour in place', () => {
    const story = play([...TO_THE_FORM.slice(0, 4), { type: 'kind', kind: 'Manual' }, { type: 'create' }]);
    expect(stepOf(story)).toBe(2);
    expect(story.adding).toBe('Manual');
    expect(story.note).toBe(NOTES.manual);
  });

  test('an excluded rule does not move it, and an unfinished form does not save', () => {
    const atRules = play([...TO_THE_FORM, { type: 'fill-name' }, { type: 'category', category: 'Edible' }]);
    expect(stepOf(play([{ ...BRAND, list: 'exclude' } as Action], atRules))).toBe(4);
    const unsaved = play([{ type: 'save', now: NOW }], atRules);
    expect(stepOf(unsaved)).toBe(4);
    expect(unsaved.collections).toHaveLength(65);
  });

  test('closing the tour leaves the form open, and the app works on without it', () => {
    const closed = play([...TO_THE_FORM, { type: 'fill-name' }, { type: 'close' }]);
    expect(closed.draft?.name).toBe('Weekend Gummies');
    const saved = play([BRAND, { type: 'save', now: NOW }], closed);
    expect(saved.collections).toHaveLength(66);
    expect(saved.hasFinishedTour).toBe(false);
  });
});

describe('an old collection', () => {
  const list = play([{ type: 'open', chapter: 'help' }, { type: 'close' }]);
  const open = (name: string) => play([{ type: 'edit', id: list.collections.find((entry) => entry.name === name)!.id }], list);

  test('opens with its own rule, and Save stays gray until something changes', () => {
    const story = open('Little Comet Gummies');
    expect(story.draft).toMatchObject({ category: 'Edible', include: [{ filter: 'Brand', values: ['Little Comet'] }] });
    expect(canSave(story.draft!)).toBe(false);
    expect(canSave(play([{ type: 'category', category: 'Global' }], story).draft!)).toBe(true);
  });

  test('a manual one says why it does not open', () => {
    expect(open('Staff Picks')).toMatchObject({ draft: null, note: NOTES.manualForm });
  });
});

describe('the rules in the form', () => {
  const form = play([...TO_THE_FORM, { type: 'close' }]);
  test('the last rule is emptied, not removed', () => {
    const removed = play([BRAND, { type: 'remove-rule', list: 'include', index: 0 }], form);
    expect(removed.draft?.include).toEqual([{ filter: '', values: [] }]);
  });
  test('a second rule can be added and removed', () => {
    const two = play([BRAND, { type: 'add-rule', list: 'include' }], form);
    expect(two.draft?.include).toHaveLength(2);
    expect(play([{ type: 'remove-rule', list: 'include', index: 1 }], two).draft?.include).toEqual([{ filter: 'Brand', values: ['Little Comet'] }]);
  });
});

describe('the date picker', () => {
  const open = play([{ type: 'open', chapter: 'date' }]);
  const confirm = (iso: string, from = open) => play([{ type: 'schedule' }, { type: 'pick-date', iso }, { type: 'confirm', now: NOW }], from).date;

  test('a Friday gets the error, and it stays until the next Confirm', () => {
    expect(confirm('2026-12-25')).toEqual({ stage: 'pick', iso: '2026-12-25', hasError: true });
    const afterError = play([{ type: 'schedule' }, { type: 'pick-date', iso: '2026-12-25' }, { type: 'confirm', now: NOW }, { type: 'pick-date', iso: '2026-12-22' }], open);
    expect(afterError.date.hasError).toBe(true);
    expect(play([{ type: 'confirm', now: NOW }], afterError).date).toEqual({ stage: 'mail', iso: '2026-12-22', hasError: false });
  });

  test('no date at all gets the error too', () => {
    expect(confirm('').hasError).toBe(true);
  });

  test('opening the chapter again starts over', () => {
    const sent = play([{ type: 'pick-date', iso: '2026-12-22' }, { type: 'confirm', now: NOW }, { type: 'send' }], open);
    expect(sent.date.stage).toBe('sent');
    expect(play([{ type: 'open', chapter: 'date' }], sent).date).toEqual({ stage: 'offer', iso: '', hasError: false });
  });
});

describe('the line above the app', () => {
  test('its buttons alone lead from the plan to the menu', () => {
    const plan = play([{ type: 'open', chapter: 'plan' }]);
    const { button } = hintFor(plan, NOW);
    expect(button?.label).toBe('See what I built');
    expect(tell(plan, button!.action).overlay).toEqual({ kind: 'menu', module: 'catalog' });
  });

  test('its buttons alone lead through the date picker: a Friday first, then a night that works', () => {
    const offer = play([{ type: 'open', chapter: 'date' }]);
    const friday = tell(offer, hintFor(offer, NOW).button!.action);
    expect(friday.date).toMatchObject({ stage: 'pick', iso: '2026-12-25' });
    expect(hintFor(friday, NOW)).toEqual({ text: 'Now click Confirm.' });
    const refused = tell(friday, { type: 'confirm', now: NOW });
    const tuesday = tell(refused, hintFor(refused, NOW).button!.action);
    expect(tuesday.date.iso).toBe('2026-12-22');
    expect(tell(tuesday, { type: 'confirm', now: NOW }).date.stage).toBe('mail');
  });

  test('every step of the tour has its own line, with its number', () => {
    const lines = [0, 1, 2, 3, 4, 5].map((step) => hintFor({ ...START, chapter: 'help', overlay: { kind: 'tour', step } }, NOW).text);
    expect(new Set(lines).size).toBe(6);
    lines.forEach((line, step) => expect(line).toMatch(new RegExp(`^${step + 1} of 6\\. \\S`)));
  });

  test('the whole map has a line of its own', () => {
    expect(hintFor({ ...START, chapter: 'plan', isWholeMap: true }, NOW).text).toBe('AG is the menu of one module.');
  });

  test.skipIf(isPrivateDataMissing)('no internal word is on the board', () => {
    const board = readFileSync(new URL('../../src/demos/help-inside-the-app/map.svg', import.meta.url), 'utf8');
    expect(brokenRules(board, privateRules('help-inside-the-app'))).toEqual([]);
  });

  test('a note wins over the hint', () => {
    expect(hintFor({ ...START, note: 'A note' }, NOW)).toEqual({ text: 'A note' });
  });
});

test('the name typed before Create follows the visitor to the category step', () => {
  const form = play([...TO_THE_FORM.slice(0, -1), { type: 'create', name: 'Movie Night' }]);
  expect(form.draft?.name).toBe('Movie Night');
  expect(stepOf(play([{ type: 'category', category: 'Global' }], form))).toBe(4);
});
