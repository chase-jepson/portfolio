import { describe, expect, test } from 'vitest';
import { PRODUCTS, READY_RULES } from '../../src/demos/migration-rules/data/data';
import { guideFor } from '../../src/demos/migration-rules/logic/guide';
import { excluding, misplacedBy } from '../../src/demos/migration-rules/logic/repair';
import { countsOf, draftPreview, reduce, ruleLines, START, type Action, type DemoState } from '../../src/demos/migration-rules/logic/state';
import type { RuleBody } from '../../src/demos/migration-rules/logic/types';

const { firstTry, twigs, dipped, loose, liveResin } = READY_RULES;
const go = (state: DemoState, ...actions: Action[]) => actions.reduce(reduce, state);
const play = (...actions: Action[]) => go(START, ...actions);
const save = (body: RuleBody): Action[] => [{ type: 'draft', draft: body }, { type: 'save-rule' }];
const drafting = (draft: RuleBody, from: DemoState = START) => go(from, { type: 'open-rules' }, { type: 'draft', draft });
const place = (id: string, category: string, subCategory: string): Action => ({ type: 'edit-row', id, edit: { category, subCategory } });
const guide = (state: DemoState) => guideFor(state, countsOf(state));
const actionsOf = (state: DemoState) => guide(state).actions.map(({ id }) => id);
const hidden = (state: DemoState) => countsOf(state).score.hidden.length;
const next: Action[] = [{ type: 'load-next' }, { type: 'loaded' }];

const [inBuds, hasTwig, noTwiggy] = twigs.when as [RuleBody['when'][number], RuleBody['when'][number], RuleBody['when'][number]];
const TOO_BROAD: RuleBody = { ...twigs, when: [inBuds, noTwiggy] };
const WITH_JARS: RuleBody = { ...twigs, when: [inBuds, { ...hasTwig, value: 'twig, jar' }, noTwiggy] };
const ALL = play(...save(dipped), ...save(twigs), { type: 'add-rules', rules: [loose, liveResin] });

describe('a rule in the editor', () => {
  test.each([['without the word', TOO_BROAD, 'Two of them aren’t pre-rolls.'], ['with one word more', WITH_JARS, 'One of them isn’t a pre-roll.']])('%s: a rule that is too broad gets a warning, and a repair', (_, rule, warning) => {
    const state = drafting(rule);
    expect(guide(state).text).toContain(warning);
    expect(guide(state).text).not.toMatch(/save the rule|pre-rolls\. Now/);
    expect(actionsOf(state)).toEqual(['keep-out']);
    const repaired = excluding(rule, misplacedBy(rule, draftPreview(state, rule).matched));
    expect(guide(drafting(repaired)).text).toMatch(/Now save the rule\.$/);
    expect(hidden(go(drafting(repaired), { type: 'save-rule' }))).toBe(3);
  });
  test('a skipped row never counts as a pre-roll', () => {
    const rule = excluding(TOO_BROAD, [PRODUCTS[6]!, PRODUCTS[7]!]);
    expect(guide(drafting(rule)).text).toBe('Twiggy Lane is out. Five are pre-rolls, and one is a skipped row. Now save the rule.');
  });
  test('a wrong subcategory or category gets no praise', () => {
    expect(guide(drafting({ ...twigs, then: { category: 'Preroll', subCategory: 'Infused' } })).text).toBe('The category fits. Four of them need another subcategory.');
    expect(guide(drafting({ ...twigs, then: { category: 'Edible', subCategory: 'Gummy' } })).text).toBe('None of these belong in Edible. Change the words or the category.');
  });
  test('"Keep them out for me" keeps the category that the visitor chose', () => {
    const rule: RuleBody = { when: [inBuds, noTwiggy], then: { category: 'Flower', subCategory: '' } };
    expect(guide(drafting(rule)).text).toContain('Five of them don’t belong in Flower.');
    const repaired = excluding(rule, misplacedBy(rule, draftPreview(START, rule).matched));
    expect(repaired.then).toEqual(rule.then);
    expect(guide(drafting(repaired)).text).toBe('Finish the empty parts, then save.');
  });
  test('where the state bans bulk flower, a rule that ends in Pre-Pack is right', () => {
    const banned = go(ALL, { type: 'remove-rule', id: 'org-3' }, { type: 'ban-bulk', isOn: true });
    const prePack: RuleBody = { ...loose, then: { category: 'Flower', subCategory: 'Pre-Pack' } };
    expect(guide(drafting(prePack, go(banned, { type: 'ban-bulk', isOn: false }))).text).toMatch(/another subcategory/);
    expect(guide(drafting(prePack, banned)).text).toMatch(/^The preview uses the same matching/);
    expect(guide(drafting(loose, banned)).text).toMatch(/^The preview uses the same matching/);
  });
  test('when the three samples miss the jar, the guide names it', () => {
    const second = play(...save(twigs), ...next);
    const state = drafting(firstTry, go(second, { type: 'remove-rule', id: 'org-1' }));
    expect(guide(state).text).toBe('Eight products match. One of them isn’t a pre-roll. The samples don’t show it: Twiggy Lane 3.5g Jar.');
    expect(guide(go(state, { type: 'save-rule' })).text).not.toMatch(/on the list|preview/);
  });
  test('a row that was changed by hand keeps its value, and the guide says so beside the count', () => {
    const state = drafting(twigs, play(place('row-01', 'Preroll', 'Flower')));
    expect(guide(state).text).toMatch(/Your hand edits stay as they are\.$/);
  });
  test('the guide never says to save what the editor refuses', () => {
    const blank = { field: 'name', op: 'contains', value: '' } as const;
    const unfinished = (rule: RuleBody) => ({ ...rule, when: [...rule.when, blank] });
    expect(guide(drafting(unfinished(twigs))).text).toBe('Finish the empty parts, then save.');
    const blocked = drafting(unfinished(dipped), play(...save(twigs)));
    expect(draftPreview(blocked, blocked.draft!).blockedBy).toBe(1);
    expect(guide(blocked).text).toBe('Finish the empty parts, then save.');
    expect(guide(drafting(dipped, play(...save(twigs)))).text).toMatch(/Save it anyway/);
  });
  test('a rule that would do harm above its blocker is not sent there', () => {
    const first = play(...save(twigs));
    const cut: RuleBody = { ...dipped, when: dipped.when.slice(0, 3) };
    const state = drafting(cut, first);
    expect(draftPreview(state, cut).blockedBy).toBe(1);
    expect(hidden(go(state, { type: 'save-rule' }, { type: 'move-rule', id: 'org-2', by: -1 }))).toBe(hidden(state) + 3);
    expect(guide(state).text).toBe('Rule 1 takes these first. Moving this rule up would not fix more rows. Change it, or cancel.');
    expect(guide(drafting(dipped, first)).text).toBe('The preview says that rule 1 takes these first. Save it anyway, then move it up.');
  });
  test('a saved rule that no longer matches: the guide says what saving would undo', () => {
    const first = play(...save(twigs));
    const when = twigs.when.map((condition) => (condition.value === 'twig' ? { ...condition, value: 'zzz' } : condition));
    const state = drafting({ id: 'org-1', ...twigs, when } as RuleBody, first);
    expect(draftPreview(state, state.draft!).matched).toEqual([]);
    expect(hidden(go(state, { type: 'save-rule' }))).toBe(hidden(state) + 4);
    expect(guide(state).text).toBe('Nothing matches now. Saved like this, the rule lets go of five rows.');
    expect(guide(drafting({ ...twigs, when }, first)).text).toBe('Nothing matches, so nothing would change.');
  });
  test('a saved rule that is made narrower: the guide counts the rows that it would break', () => {
    const first = play(...save(twigs));
    const when = twigs.when.map((condition) => (condition.value === 'twig' ? { ...condition, value: 'twigs' } : condition));
    const state = drafting({ id: 'org-1', ...twigs, when } as RuleBody, first);
    expect(draftPreview(state, state.draft!).matched).toHaveLength(1);
    expect(hidden(go(state, { type: 'save-rule' }))).toBe(hidden(state) + 3);
    expect(guide(state).text).toBe('Saved like this, the rule breaks three rows that are right now. Change it, or cancel.');
  });
  test('a copy of a saved rule is never recommended', () => {
    expect(guide(drafting(twigs, play(...save(twigs)))).text).not.toMatch(/save/i);
  });
});

describe('after a rule is saved', () => {
  test('a rule that breaks another row than the jar is named, and can be repaired', () => {
    const state = play(...save(WITH_JARS));
    expect(guide(state).text).toMatch(/^Lemonade Stand 3\.5g Jar was right, and the rule broke it\./);
    expect(actionsOf(state)).toEqual(['fix-rule']);
  });
  test('a hand edit that breaks a right row is called that, and no rule is offered for it', () => {
    expect(hidden(ALL)).toBe(0);
    const state = go(ALL, place('row-07', 'Flower', 'Pre-Pack'));
    expect(guide(state).text).toMatch(/^Banana Comet Loose Flower by the Gram was right until you changed it by hand\./);
    expect(actionsOf(state)).toEqual(['undo-edit', 'load-next']);
    expect(hidden(go(state, { type: 'undo-edit', id: 'row-07' }))).toBe(0);
    expect(guide(play(place('row-06', 'Preroll', 'Flower'))).text).not.toContain('That fixes');
  });
  test('a wrong Confirm: the guide sends the visitor to the row that says what is right', () => {
    const state = go(ALL, { type: 'show-hidden', isOn: true }, { type: 'edit-row', id: 'row-15', edit: { isConfirmed: true } });
    expect(hidden(state)).toBe(1);
    expect(guide(state).text).toBe('One hidden mistake left. Its row says what it should be.');
    expect(actionsOf(state)).toEqual(['load-next']);
    const unseen = go(state, { type: 'show-hidden', isOn: false });
    expect(guide(unseen).text).toBe('One hidden mistake left. Show it, and its row says what it should be.');
    expect(actionsOf(unseen)).toEqual(['show-hidden', 'load-next']);
  });
  test('the same ready-made rule is never added twice', () => {
    expect(go(ALL, { type: 'add-rules', rules: [loose, liveResin] }).rules).toHaveLength(4);
  });
  test('a rule is only moved up when that helps', () => {
    const state = play(...save(twigs), ...save(twigs));
    expect(ruleLines(state)[1]!.blockedBy).toBe(1);
    expect(actionsOf(state)).not.toContain('move-up');
  });
  test('a rule that is switched off is switched on, not written again', () => {
    const state = go(ALL, { type: 'toggle-rule', id: 'org-1' });
    expect(guide(state).text).toBe('Rule 1 is off. Switched on, it would sort Midnight Kazoo Kief-Dipped Twig 1.2g.');
    expect(actionsOf(state)[0]).toBe('turn-on');
  });
  test('twigs that were sorted by hand are not credited to a rule', () => {
    const state = [1, 2, 3, 4].reduce((before, row) => go(before, place(`row-0${row}`, 'Preroll', 'Flower')), play(...save(loose)));
    expect(guide(state).text).not.toMatch(/sorted the plain twigs/);
    expect(actionsOf(state)).toEqual(['write-rule']);
  });
});

describe('the next export', () => {
  test('a twig that was fixed by hand did not arrive sorted', () => {
    const state = go(play(...save(twigs)), ...next, { type: 'edit-row', id: 'next-02', edit: { subCategory: 'Infused' } });
    expect(guide(state).text).toBe('The new twig arrived sorted. You fixed the dipped one by hand. A rule would do it in every later file.');
    expect(actionsOf(state)).toEqual(['write-dipped', 'hub']);
  });
  test('without a rule, a hand fix still gets no credit as automation', () => {
    const state = go(play(...next), place('next-01', 'Preroll', 'Flower'));
    expect(guide(state).text).toBe('You fixed the new twig by hand. A rule would do it in every later file.');
  });
  test('"nobody touched them" is only said while nobody did', () => {
    const state = go(ALL, ...next);
    expect(guide(state).text).toMatch(/Nobody touched them\.$/);
    expect(guide(go(state, { type: 'edit-row', id: 'next-01', edit: { price: 9 } })).text).not.toContain('Nobody');
  });
});

test('no way through the demo makes the guide praise a mistake', () => {
  const rules = [firstTry, twigs, dipped, loose, liveResin, TOO_BROAD, WITH_JARS];
  const edits: Action[] = [place('row-01', 'Preroll', 'Flower'), place('row-06', 'Preroll', 'Flower'), place('row-07', 'Flower', 'Pre-Pack'), { type: 'edit-row', id: 'row-15', edit: { isConfirmed: true } }];
  const steps: Action[][] = [...rules.map(save), ...edits.map((edit) => [edit]), [{ type: 'toggle-rule', id: 'org-1' }], [{ type: 'move-rule', id: 'org-2', by: -1 }], [{ type: 'ban-bulk', isOn: true }], next];
  let states = [START];
  for (let depth = 0; depth < 3; depth += 1) states = states.flatMap((state) => steps.map((step) => go(state, ...step)));
  for (const state of states) {
    const { text, actions } = guide(state);
    const count = hidden(state);
    if (text.includes('No hidden mistakes')) expect(count).toBe(0);
    if (text.includes('both arrive sorted')) expect(countsOf(state).score.hidden.filter((id) => id.startsWith('next-'))).toEqual([]);
    expect(text.length, text).toBeLessThan(125);
    expect(actions.length).toBeLessThanOrEqual(2);
    if (actions.some(({ id }) => id === 'move-up')) expect(text).toContain('never fires');
    for (const rule of rules) {
      const draft = drafting(rule, state);
      if (/Now save the rule/.test(guide(draft).text)) expect(misplacedBy(rule, draftPreview(draft, rule).matched)).toEqual([]);
    }
  }
});
