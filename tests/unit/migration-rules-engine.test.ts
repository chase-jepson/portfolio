import { describe, expect, test } from 'vitest';
import { ARRIVALS, GLOBAL_RULES, PRODUCTS, READY_RULES } from '../../src/demos/migration-rules/data/data';
import { evaluate, NO_EDITS, type RunOptions } from '../../src/demos/migration-rules/logic/engine';
import { matches } from '../../src/demos/migration-rules/logic/match';
import { blockedBy } from '../../src/demos/migration-rules/logic/never-fires';
import { previewRule } from '../../src/demos/migration-rules/logic/preview';
import { scoreOf } from '../../src/demos/migration-rules/logic/score';
import type { OrgRule, Product, RuleBody } from '../../src/demos/migration-rules/logic/types';

const { dipped, twigs, loose, liveResin, firstTry } = READY_RULES;
const on = (id: string, body: RuleBody): OrgRule => ({ id, isOn: true, when: body.when, then: body.then });
const FIRST_TRY = on('first', firstTry);
const TWIGS = on('twigs', twigs);
const DIPPED = on('dipped', dipped);
const ALL = [DIPPED, TWIGS, on('loose', loose), on('resin', liveResin)];
const run = (options: Partial<RunOptions> = {}): RunOptions => ({ globalRules: GLOBAL_RULES, orgRules: [], bansBulk: false, edits: NO_EDITS, ...options });
const row = (number: number) => PRODUCTS[number - 1]!;
const rowIds = (...numbers: number[]) => numbers.map((number) => row(number).id);

const SCOREBOARD: { state: string; options: Partial<RunOptions>; clean: number; hidden: number[] }[] = [
  { state: 'no rules at all', options: { globalRules: [] }, clean: 4, hidden: [1, 2, 3, 4, 5, 7, 9, 10, 11, 12, 19] },
  { state: 'global rules only', options: {}, clean: 8, hidden: [1, 2, 3, 4, 5, 7, 9] },
  { state: 'the first try of the twig rule', options: { orgRules: [FIRST_TRY] }, clean: 11, hidden: [5, 6, 7, 9] },
  { state: 'the narrowed twig rule', options: { orgRules: [TWIGS] }, clean: 12, hidden: [5, 7, 9] },
  { state: 'the dipped rule below it', options: { orgRules: [TWIGS, DIPPED] }, clean: 12, hidden: [5, 7, 9] },
  { state: 'the dipped rule above it', options: { orgRules: [DIPPED, TWIGS] }, clean: 13, hidden: [7, 9] },
  { state: 'all four rules', options: { orgRules: ALL }, clean: 15, hidden: [] },
  { state: 'all four rules, in a state that bans bulk flower', options: { orgRules: ALL, bansBulk: true }, clean: 15, hidden: [] },
];

describe('the scoreboard', () => {
  test.each(SCOREBOARD)('$state', ({ options, clean, hidden }) => {
    const score = scoreOf(PRODUCTS.map((product) => evaluate(product, run(options))));
    expect(score.hidden).toEqual(rowIds(...hidden));
    expect({ clean: score.right, warnings: score.warning.length, errors: score.error.length, skipped: score.skipped.length }).toEqual({ clean, warnings: 3, errors: 1, skipped: 1 });
  });

  test('every row ends at its right answer, except the two amounts that a person has to give', () => {
    const outcomes = PRODUCTS.filter(({ start }) => start).map((product) => evaluate(product, run({ orgRules: ALL })));
    const wrong = outcomes.filter(({ product, category, subCategory, amount, unit }) => JSON.stringify([category, subCategory, amount, unit]) !== JSON.stringify([product.correct?.category, product.correct?.subCategory, product.correct?.amount, product.correct?.unit]));
    expect(wrong.map(({ product }) => product.id)).toEqual(rowIds(15, 16));
  });

  test('accessories are counted one by one, not in grams', () => {
    expect([11, 19].map((number) => evaluate(row(number), run()).unit)).toEqual(['each', 'each']);
    expect(evaluate(row(11), run({ globalRules: [] })).unit).toBe('grams');
  });
});

describe('the next export', () => {
  const outcome = (index: number, orgRules: OrgRule[]) => {
    const { category, subCategory } = evaluate(ARRIVALS[index]!, run({ orgRules }));
    return `${category} / ${subCategory}`;
  };
  test('both new twigs arrive sorted when both rules are there', () => {
    expect([outcome(0, ALL), outcome(1, ALL)]).toEqual(['Preroll / Flower', 'Preroll / Infused']);
  });
  test('with the twig rule alone, the dipped one lands with the plain ones', () => {
    expect([outcome(0, [TWIGS]), outcome(1, [TWIGS])]).toEqual(['Preroll / Flower', 'Preroll / Flower']);
    expect(scoreOf(ARRIVALS.map((product) => evaluate(product, run({ orgRules: [TWIGS] })))).hidden).toEqual(['next-02']);
  });
});

describe('the preview', () => {
  const preview = (rule: OrgRule, others: OrgRule[], index = others.length) => {
    const { matched, changed } = previewRule(rule, others, index, PRODUCTS, GLOBAL_RULES);
    return { matched: matched.map(({ id }) => id), changes: changed.length };
  };
  test('catches the jar that only sounds like a pre-roll', () => {
    expect(preview(FIRST_TRY, [])).toEqual({ matched: rowIds(1, 2, 3, 4, 5, 6), changes: 6 });
    expect(row(6).name).toBe('Twiggy Lane 3.5g Jar');
  });
  test.each([
    ['the narrowed twig rule alone', TWIGS, [], [1, 2, 3, 4, 5]],
    ['the dipped rule first', DIPPED, [], [5]],
    ['the twig rule under the dipped one', TWIGS, [DIPPED], [1, 2, 3, 4]],
    ['the loose flower rule', ALL[2]!, ALL.slice(0, 2), [7]],
    ['the live resin rule', ALL[3]!, ALL.slice(0, 3), [9]],
  ] as const)('%s', (_name, rule, others, numbers) => {
    expect(preview(rule, [...others])).toEqual({ matched: rowIds(...numbers), changes: numbers.length });
  });
  test('a rule under a broader one catches nothing', () => {
    expect(preview(DIPPED, [TWIGS])).toEqual({ matched: [], changes: 0 });
  });
  test('a rule that repeats the answer matches rows and changes none', () => {
    const same = on('same', { when: [{ field: 'name', op: 'contains', value: 'jar' }], then: { category: 'Flower', subCategory: 'Pre-Pack' } });
    expect(preview(same, [])).toEqual({ matched: rowIds(6, 8), changes: 0 });
  });
  test('without an answer yet, it can only count the matches', () => {
    expect(previewRule({ ...TWIGS, then: { category: '', subCategory: '' } }, [], 0, PRODUCTS, GLOBAL_RULES).changed).toEqual([]);
  });
  test('the preview counts a skipped row once but does not move it', () => {
    const buds = on('buds', { when: [{ field: 'sourceCategory', op: 'equals', value: 'Buds' }], then: { category: 'Flower', subCategory: 'Pre-Pack' } });
    expect(preview(buds, []).matched).toEqual(rowIds(1, 2, 3, 4, 5, 6, 7, 8, 20));
    expect(preview(buds, [buds]).matched).toEqual([]);
    expect(previewRule(buds, [], 0, PRODUCTS, GLOBAL_RULES).changed).not.toContain(row(20));
  });
});

describe('matching', () => {
  const product: Product = { ...row(5), name: 'Midnight  Kazoo Kief-Dipped TWIG 1.2g' };
  test.each([
    ['contains', 'twig', true], ['contains', 'infused, dipped', true], ['contains', 'infused, vape', false],
    ['contains', 'midnight kazoo', true], ['contains', 'kief dipped', false], ['contains', 'kief-dipped', true],
    ['notContains', 'twiggy', true], ['notContains', 'twiggy, dipped', false],
    ['equals', 'midnight kazoo kief-dipped twig 1.2g', true], ['notEquals', 'twig', true],
    ['startsWith', 'midnight', true], ['startsWith', 'kazoo', false], ['endsWith', '1.2G', true], ['endsWith', 'twig', false],
  ] as const)('name %s "%s" is %s', (op, value, expected) => {
    expect(matches(product, [{ field: 'name', op, value }])).toBe(expected);
  });
  test('"twig" also sits inside "Twiggy"', () => {
    expect(matches(row(6), [{ field: 'name', op: 'contains', value: 'twig' }])).toBe(true);
  });
  test('every condition has to be true, and a rule without conditions matches nothing', () => {
    expect(matches(row(6), twigs.when)).toBe(false);
    expect(matches(row(6), [])).toBe(false);
  });
});

describe('a rule that never fires', () => {
  test('names the rule above that takes all its rows', () => {
    expect(blockedBy(DIPPED, [TWIGS])).toBe(1);
    expect(blockedBy(DIPPED, [ALL[2]!, TWIGS])).toBe(2);
  });
  test('stays quiet when the narrow rule is on top, or the broad one is off', () => {
    expect(blockedBy(TWIGS, [DIPPED])).toBeUndefined();
    expect(blockedBy(DIPPED, [{ ...TWIGS, isOn: false }])).toBeUndefined();
  });
  test('a rule with other words is not blocked, even if this file has no row for it', () => {
    expect(blockedBy(ALL[2]!, [TWIGS])).toBeUndefined();
  });
  test('"dipped twig" is part of "twig", and a shorter list is part of a longer one', () => {
    const name = (value: string, op: 'contains' | 'notContains' | 'equals' | 'startsWith' = 'contains') => on(value, { when: [{ field: 'name', op, value }], then: twigs.then });
    expect(blockedBy(name('dipped twig'), [name('twig')])).toBe(1);
    expect(blockedBy(name('twig'), [name('twig, joint')])).toBe(1);
    expect(blockedBy(name('twig, joint'), [name('twig')])).toBeUndefined();
    expect(blockedBy(name('twig', 'notContains'), [name('twiggy', 'notContains')])).toBe(1);
    expect(blockedBy(name('twiggy', 'notContains'), [name('twig', 'notContains')])).toBeUndefined();
    expect(blockedBy(name('a twig', 'equals'), [name('twig')])).toBe(1);
    expect(blockedBy(name('twig one', 'startsWith'), [name('twig', 'startsWith')])).toBe(1);
  });
});

describe('who decides', () => {
  test('the state has the last word over a rule, and the row says so', () => {
    const outcome = evaluate(row(7), run({ orgRules: ALL, bansBulk: true }));
    expect([outcome.category, outcome.subCategory]).toEqual(['Flower', 'Pre-Pack']);
    expect(outcome.flags.map(({ kind, message }) => `${kind}: ${message}`)).toEqual([
      'note: Your rule set Flower / Bulk Flower. This state does not allow it, so the row imports as Flower / Pre-Pack.',
    ]);
  });
  test('a hand edit beats a rule', () => {
    const outcome = evaluate(row(5), run({ orgRules: [TWIGS], edits: { [row(5).id]: { subCategory: 'Infused' } } }));
    expect([outcome.category, outcome.subCategory]).toEqual(['Preroll', 'Infused']);
  });
  test('a hand edit comes after the state rule too, and the note about the state goes away', () => {
    const outcome = evaluate(row(7), run({ orgRules: ALL, bansBulk: true, edits: { [row(7).id]: { subCategory: 'Bulk Flower' } } }));
    expect([outcome.category, outcome.subCategory]).toEqual(['Flower', 'Bulk Flower']);
    expect(outcome.history.map(({ by }) => by)).toEqual(['file', 'org', 'state', 'person']);
    expect(outcome.flags).toEqual([]);
    const priced = evaluate(row(7), run({ orgRules: ALL, bansBulk: true, edits: { [row(7).id]: { price: 9 } } }));
    expect(priced.flags.map(({ kind }) => kind)).toEqual(['note']);
  });
  test('the history names every step that changed the answer', () => {
    const steps = (number: number, options: Partial<RunOptions>) => evaluate(row(number), run(options)).history.map(({ by, rule }) => (rule ? `${by} ${rule}` : by));
    expect(steps(1, { orgRules: [DIPPED, TWIGS] })).toEqual(['file', 'org 2']);
    expect(steps(11, {})).toEqual(['file', 'global 1']);
    expect(steps(7, { orgRules: ALL, bansBulk: true })).toEqual(['file', 'org 3', 'state']);
    expect(steps(5, { orgRules: [TWIGS], edits: { [row(5).id]: { subCategory: 'Infused' } } })).toEqual(['file', 'org 1', 'person']);
  });
});

describe('the rows that ask a person', () => {
  const group = (number: number, edit: object) => {
    const outcome = evaluate(row(number), run({ edits: { [row(number).id]: edit } }));
    const score = scoreOf([outcome]);
    return score.error.length ? 'error' : score.warning.length ? 'warning' : score.hidden.length ? 'hidden mistake' : 'clean';
  };
  test('a missing amount stays an error until somebody enters one', () => {
    expect(group(16, {})).toBe('error');
    expect(group(16, { isConfirmed: true })).toBe('error');
    expect(group(16, { amount: 300 })).toBe('clean');
    expect(group(16, { amount: 200 })).toBe('hidden mistake');
  });
  test('a warning goes away when somebody confirms or changes the value', () => {
    expect(group(17, {})).toBe('warning');
    expect(group(17, { isConfirmed: true })).toBe('clean');
    expect(group(15, { amount: 100 })).toBe('clean');
    expect(group(15, { isConfirmed: true })).toBe('hidden mistake');
    expect(group(18, { price: 24 })).toBe('clean');
    expect(group(18, { price: 0.01, isConfirmed: true })).toBe('hidden mistake');
  });
  test('changing another cell leaves the question open', () => {
    expect(group(18, { subCategory: 'Balm' })).toBe('warning');
  });
});
