import { describe, expect, test } from 'vitest';
import { READY_RULES } from '../../src/demos/migration-rules/data/data';
import { writeFrames } from '../../src/demos/migration-rules/logic/frames';
import { ruleBehind } from '../../src/demos/migration-rules/logic/facts';
import { guideFor } from '../../src/demos/migration-rules/logic/guide';
import { TRAP_ID } from '../../src/demos/migration-rules/logic/repair';
import { BLANK_DRAFT, canSave, countsOf, draftPreview, reduce, ruleLines, shownRows, START, type Action, type DemoState } from '../../src/demos/migration-rules/logic/state';

const { firstTry, twigs, dipped, loose, liveResin } = READY_RULES;
const play = (...actions: Action[]) => actions.reduce(reduce, START);
const write = (body: typeof twigs): Action[] => [{ type: 'open-rules' }, { type: 'draft', draft: body }, { type: 'save-rule' }];
const hidden = (state: DemoState) => countsOf(state).score.hidden.length;
const guide = (state: DemoState) => guideFor(state, countsOf(state));
const actionsOf = (state: DemoState) => guide(state).actions.map(({ id }) => id);

const TWIGS = play({ type: 'show-hidden', isOn: true }, ...write(twigs));
const BELOW = [{ type: 'draft', draft: dipped }, { type: 'save-rule' }].reduce((state, action) => reduce(state, action as Action), TWIGS);
const DIPPED = reduce(BELOW, { type: 'move-rule', id: 'org-2', by: -1 });
const ALL = reduce(DIPPED, { type: 'add-rules', rules: [loose, liveResin] });

describe('the walk through the demo', () => {
  test('the preview follows the file order, with the jar in the first three examples', () => {
    const names = draftPreview(START, firstTry).matched.map(({ name }) => name);
    expect(names.slice(0, 3)).toEqual(['Velvet Canoe Twig 1g', 'Grape Zeppelin Twig 1g', 'Twiggy Lane 3.5g Jar']);
    expect(names).toEqual(shownRows(play({ type: 'search', search: 'twig' }), countsOf(START).outcomes).map(({ product }) => product.name));
  });
  test('the valid filter includes warnings and leaves errors and skips out', () => {
    const valid = shownRows(play({ type: 'tile', tile: 'valid' }), countsOf(START).outcomes);
    expect(valid).toHaveLength(18);
    expect(valid.map(({ product }) => product.id)).toContain('row-15');
  });
  test('hidden mistakes go 7, 3, 3, 2, 0', () => {
    expect([START, TWIGS, BELOW, DIPPED, ALL].map(hidden)).toEqual([7, 3, 3, 2, 0]);
  });
  test('a hand edit after all rules never offers a rule that cannot help', () => {
    const edited = reduce(ALL, { type: 'edit-row', id: TRAP_ID, edit: { amount: 1 } });
    expect(hidden(edited)).toBe(1);
    expect(actionsOf(edited)).toEqual(['undo-edit', 'load-next']);
    expect(guide(edited).text).toContain('by hand');
  });

  test('each step offers the next one', () => {
    expect([START, reduce(START, { type: 'show-hidden', isOn: true }), TWIGS, BELOW, DIPPED, ALL].map(actionsOf)).toEqual([
      ['show-hidden'], ['write-rule'], ['load-next', 'write-dipped'], ['move-up'], ['add-ready', 'load-next'], ['load-next', 'ban-bulk'],
    ]);
  });
  test('the first try matches six, and the guide asks for a second look', () => {
    const state = play({ type: 'open-rules' }, { type: 'draft', draft: firstTry });
    expect(draftPreview(state, state.draft!).matched).toHaveLength(6);
    expect(guide(state).text).toBe('Six products match. Read the sample names before you save. One of them isn’t a pre-roll.');
    const narrowed = reduce(state, { type: 'draft', draft: twigs });
    expect(guide(narrowed).text).toBe('Twiggy Lane is out. All five are pre-rolls. Now save the rule.');
  });
  test('saving the first try breaks a row that was right, and the guide opens the rule behind it', () => {
    const state = play(...write(firstTry));
    expect(hidden(state)).toBe(4);
    expect(guide(state).text).toMatch(/^Twiggy Lane was right, and the rule broke it\./);
    expect(actionsOf(state)).toEqual(['fix-rule']);
    expect(ruleBehind(state, countsOf(state).outcomes, TRAP_ID)?.id).toBe('org-1');
  });
  test.each([
    ['excludes the jar', twigs],
    ['matches the hand edit', firstTry],
  ] as const)('a hand edit cannot be repaired by a saved rule that %s', (_, rule) => {
    const state = play(
      ...write(rule),
      { type: 'close-rules' },
      { type: 'edit-row', id: TRAP_ID, edit: { category: 'Preroll', subCategory: 'Flower' } },
    );
    const { outcomes, score } = countsOf(state);
    expect(score.hidden).toContain(TRAP_ID);
    expect(actionsOf(state)).not.toContain('fix-rule');
    expect(guide(state).text).not.toContain('the rule broke it');
    expect(ruleBehind(state, outcomes, TRAP_ID)).toBeUndefined();
  });
  test('a wrong amount does not implicate a rule that put the jar in the right place', () => {
    const rule = { ...firstTry, then: { category: 'Flower', subCategory: 'Pre-Pack' } };
    const state = play(...write(rule), { type: 'edit-row', id: TRAP_ID, edit: { amount: 1 } });
    expect(countsOf(state).score.hidden).toContain(TRAP_ID);
    expect(actionsOf(state)).not.toContain('fix-rule');
  });
  test('a saved rule lights up the rows that it moved', () => {
    expect(TWIGS.lit).toEqual(['row-01', 'row-02', 'row-03', 'row-04', 'row-05']);
    expect(BELOW.lit).toEqual([]);
    expect(DIPPED.lit).toEqual(['row-05']);
  });
  test('a stricter state changes one row back, and nothing is wrong', () => {
    const state = reduce(ALL, { type: 'ban-bulk', isOn: true });
    expect(state.lit).toEqual(['row-07']);
    expect(hidden(state)).toBe(0);
    expect(guide(state).text).toContain('State rules run after yours, so they win.');
    const edited = reduce(state, { type: 'edit-row', id: 'row-07', edit: { subCategory: 'Bulk Flower' } });
    expect(guide(edited).text).toMatch(/^You put flower back in bulk by hand\./);
    expect(guide(edited).text).not.toContain('they win');
    expect(actionsOf(edited)).toEqual(actionsOf(state));
  });
  test('the guide never says that one rule sorts every twig, because the dipped ones need their own', () => {
    const edited = play({ type: 'edit-row', id: 'row-01', edit: { category: 'Preroll', subCategory: 'Flower' } });
    expect(guide(TWIGS).text).toBe('One rule sorted the plain twigs. Three hidden mistakes left, and one is a dipped twig. It needs its own rule.');
    expect(guide(edited).text).toBe('That fixes one row by hand. The next file brings it back. A rule fixes the plain twigs in every file.');
  });
  test('the next export has 22 products, and the new ones arrive sorted', () => {
    const next = (state: DemoState) => reduce(reduce(state, { type: 'load-next' }), { type: 'loaded' });
    expect(countsOf(next(ALL)).outcomes).toHaveLength(22);
    expect(next(ALL).lit).toEqual(['next-01', 'next-02']);
    expect([ALL, DIPPED, TWIGS].map((state) => hidden(next(state)))).toEqual([0, 2, 4]);
    expect(guide(next(DIPPED)).text).toMatch(/both arrive sorted/);
    expect(guide(next(TWIGS)).text).toMatch(/The dipped one still needs its own rule\.$/);
  });
  test('a hand edit fixes one row, and the next export brings the mistake back', () => {
    const edited = play({ type: 'edit-row', id: 'row-01', edit: { category: 'Preroll', subCategory: 'Flower' } });
    expect(hidden(edited)).toBe(6);
    expect(guide(edited).text).toMatch(/^That fixes one row by hand\./);
    expect(hidden(reduce(edited, { type: 'load-next' }))).toBe(9);
  });
});

describe('the rules list', () => {
  test('counts rows at each place, and warns about a rule that never fires', () => {
    expect(ruleLines(BELOW).map(({ rows, blockedBy }) => [rows, blockedBy])).toEqual([[5, undefined], [0, 1]]);
    expect(ruleLines(DIPPED).map(({ rows, blockedBy }) => [rows, blockedBy])).toEqual([[1, undefined], [4, undefined]]);
  });
  test('a rule that is off catches nothing, and lets the others through', () => {
    const off = reduce(BELOW, { type: 'toggle-rule', id: 'org-1' });
    expect(ruleLines(off).map(({ rows, blockedBy }) => [rows, blockedBy])).toEqual([[0, undefined], [1, undefined]]);
    expect(hidden(off)).toBe(6);
  });
  test('the first and the last rule stay inside the list', () => {
    expect(reduce(BELOW, { type: 'move-rule', id: 'org-1', by: -1 })).toBe(BELOW);
    expect(reduce(BELOW, { type: 'move-rule', id: 'org-2', by: 1 })).toBe(BELOW);
  });
  test('removing the rule puts every row back', () => {
    expect(hidden(reduce(TWIGS, { type: 'remove-rule', id: 'org-1' }))).toBe(7);
  });
  test('changing a saved rule keeps its place and its switch', () => {
    const state = [{ type: 'draft', draft: { ...firstTry, id: 'org-1' } }, { type: 'save-rule' }].reduce((before, action) => reduce(before, action as Action), DIPPED);
    expect(state.rules.map(({ id }) => id)).toEqual(['org-2', 'org-1']);
    expect(state.rules[1]!.when).toEqual(firstTry.when);
  });
  test('a rule with an empty part can not be saved', () => {
    expect(canSave(BLANK_DRAFT)).toBe(false);
    expect(canSave({ when: [], then: twigs.then })).toBe(false);
    expect(canSave({ ...twigs, when: [...twigs.when, { field: 'name', op: 'contains', value: ' , ' }] })).toBe(false);
    const state = play({ type: 'open-rules' }, { type: 'save-rule' });
    expect(state.rules).toEqual([]);
  });
});

describe('the rest of the page', () => {
  test('a tile and the search narrow the rows', () => {
    const rows = (state: DemoState) => shownRows(state, countsOf(state).outcomes).map(({ product }) => product.id);
    expect(rows(play({ type: 'tile', tile: 'warning' }))).toEqual(['row-15', 'row-17', 'row-18']);
    expect(rows(play({ type: 'tile', tile: 'error' }))).toEqual(['row-16']);
    expect(rows(play({ type: 'tile', tile: 'skipped' }))).toEqual(['row-20']);
    expect(rows(play({ type: 'search', search: 'TWIG' }))).toHaveLength(6);
    expect(rows(play({ type: 'search', search: 'nothing like this' }))).toEqual([]);
  });
  test('the guide always has a line, and never more than two buttons', () => {
    const states = [START, TWIGS, BELOW, DIPPED, ALL, play({ type: 'view', view: 'hub' }), play({ type: 'view', view: 'hub' }, { type: 'source', isDown: true }), play({ type: 'load-next' })];
    for (const state of states) {
      expect(guide(state).text.length, guide(state).text).toBeLessThan(125);
      expect(guide(state).actions.length).toBeLessThanOrEqual(2);
    }
  });
});

describe('writing a rule for the visitor', () => {
  test('types it one step at a time and ends at the rule', () => {
    const frames = writeFrames(BLANK_DRAFT, firstTry);
    expect(frames.at(-1)).toEqual({ when: firstTry.when, then: firstTry.then });
    expect(frames.map(({ when }) => when.at(-1)!.value)).toEqual(['', 'B', 'Bu', 'Bud', 'Buds', '', 't', 'tw', 'twi', 'twig', 'twig', 'twig']);
  });
  test('only adds what is missing, and keeps the rule that it changes', () => {
    const frames = writeFrames({ ...firstTry, id: 'org-1' }, twigs);
    expect(frames).toHaveLength(8);
    expect(frames.every(({ id }) => id === 'org-1')).toBe(true);
    expect(frames.at(-1)!.when).toEqual(twigs.when);
  });
});
