import { writeFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { CATEGORIES, READY_RULES } from '../../src/demos/migration-rules/data/data';
import { NO_EDITS } from '../../src/demos/migration-rules/logic/engine';
import { guideFor, type GuideAction } from '../../src/demos/migration-rules/logic/guide';
import { isSameRule, misplacedBy } from '../../src/demos/migration-rules/logic/repair';
import { isHiddenMistake, isRight, rightPlace } from '../../src/demos/migration-rules/logic/score';
import { canSave, countsOf, draftPreview, outcomesOf, productsOf, reduce, START, type Action, type DemoState, type Draft } from '../../src/demos/migration-rules/logic/state';
import { stepOf } from '../../src/demos/migration-rules/logic/steps';
import type { Condition, Edit, Field, Operator, RuleBody } from '../../src/demos/migration-rules/logic/types';

const WALKS = Number(process.env.GUIDE_SEARCH ?? 1200);
const STEPS = 14;
const DRAFTS = 2;
const MAX_RULES = 6;
const SEED = Number(process.env.GUIDE_SEED ?? 20261224);

function seeded(seed: number) {
  let at = seed >>> 0;
  return () => {
    at = (at + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(at ^ (at >>> 15), 1 | at);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

const random = seeded(SEED);
const below = (size: number) => Math.floor(random() * size);
const pick = <Item>(list: readonly Item[]): Item => list[below(list.length)]!;
const chance = (share: number) => random() < share;

const WORDS = ['twig', 'twigs', 'twiggy', 'jar', 'dipped', 'infused, dipped', 'loose, by the gram', 'live resin', 'diamonds', 'zzz', 'Buds', 'Concentrates', 'Edibles', 'Accessories', 'Prerolls', 'gummies', '1g', 'comet', 'kazoo', 'aio', 'marrowby farm', 'brindlewick', 'waste', 'twig, jar'];
const FIELDS: Field[] = ['name', 'name', 'sourceCategory', 'brand', 'sourceSubCategory'];
const OPERATORS: Operator[] = ['contains', 'contains', 'notContains', 'equals', 'notEquals', 'startsWith', 'endsWith'];
const PLACES = Object.entries(CATEGORIES).flatMap(([category, subs]) => subs.map((subCategory) => ({ category, subCategory })));
const READY = Object.values(READY_RULES);

const condition = (): Condition => ({ field: pick(FIELDS), op: pick(OPERATORS), value: pick(WORDS) });

function changed({ when, then }: RuleBody): RuleBody {
  let next = [...when];
  if (chance(0.25) && next.length > 1) next = next.toSpliced(below(next.length), 1);
  if (chance(0.3) && next.length > 0) next = next.with(below(next.length), { ...pick(next), value: pick(WORDS) });
  if (chance(0.15) && next.length > 0) {
    const at = below(next.length);
    next = next.with(at, { ...next[at]!, op: pick(OPERATORS) });
  }
  if (chance(0.2)) next = [...next, condition()];
  if (chance(0.04)) next = [...next, { field: 'name', op: 'contains', value: '' }];
  const place = chance(0.3) ? pick(PLACES) : then;
  return { when: next, then: chance(0.04) ? { ...place, subCategory: '' } : place };
}

const body = (): RuleBody => (chance(0.6) ? changed(pick(READY)) : changed({ when: [condition()], then: pick(PLACES) }));

function draftFor(state: DemoState): Draft {
  if (state.rules.length === 0 || chance(0.5)) return body();
  const { id, when, then } = pick(state.rules);
  return { id, ...changed({ when, then }) };
}

const drafting = (state: DemoState, draft: Draft) => [{ type: 'open-rules' } as const, { type: 'draft', draft } as const].reduce<DemoState>(reduce, state);

const saving = (state: DemoState, rule: RuleBody) => reduce(drafting(state, rule), { type: 'save-rule' });
const ONE_RULE = saving(START, READY_RULES.twigs);
const TWO_RULES = saving(saving(START, READY_RULES.dipped), READY_RULES.twigs);
const ALL_RULES = reduce(TWO_RULES, { type: 'add-rules', rules: [READY_RULES.loose, READY_RULES.liveResin] });
const STARTS = [START, START, START, START, ONE_RULE, TWO_RULES, ALL_RULES, reduce(ALL_RULES, { type: 'ban-bulk', isOn: true })];

function rowEdit(state: DemoState): Action {
  const product = pick(productsOf(state));
  const right = rightPlace({ product, bansBulk: state.bansBulk });
  const place = chance(0.5) && right ? right : pick(PLACES);
  const edits: Edit[] = [
    { category: place.category, subCategory: place.subCategory },
    { subCategory: place.subCategory },
    { category: place.category },
    { amount: chance(0.5) && product.correct ? product.correct.amount : pick([1, 50, 300]) },
    { price: chance(0.5) ? (product.correct?.price ?? product.price) : pick([5, 24]) },
    { isConfirmed: true },
  ];
  return { type: 'edit-row', id: product.id, edit: pick([edits[0]!, edits[0]!, edits[0]!, ...edits]) };
}

function press(state: DemoState, id: GuideAction): DemoState {
  const { actions, write } = stepOf(id, state, countsOf(state));
  const after = actions.reduce<DemoState>(reduce, state);
  const loaded = after.isLoading ? reduce(after, { type: 'loaded' }) : after;
  return write ? reduce(loaded, { type: 'draft', draft: { ...write.from, when: write.target.when, then: write.target.then } }) : loaded;
}

function wander(state: DemoState): DemoState {
  const { rules, draft, isPanelOpen } = state;
  const buttons = guideFor(state, countsOf(state)).actions.filter(({ id }) => id !== 'hub' && id !== 'restart');
  if (buttons.length > 0 && chance(0.3)) return press(state, pick(buttons).id);
  if (draft && isPanelOpen) {
    if (chance(0.45)) return reduce(state, { type: 'save-rule' });
    if (chance(0.3)) return reduce(state, { type: 'draft', draft: { ...draft, ...changed(draft) } });
    if (chance(0.3)) return reduce(state, { type: 'draft' });
  }
  const roll = random();
  if (roll < 0.22) return rules.length >= MAX_RULES ? reduce(state, { type: 'remove-rule', id: pick(rules).id }) : reduce(drafting(state, body()), { type: 'save-rule' });
  if (roll < 0.3 && rules.length > 0) return drafting(state, draftFor(state));
  if (roll < 0.37 && rules.length > 0) return reduce(state, { type: 'toggle-rule', id: pick(rules).id });
  if (roll < 0.41 && rules.length > 0) return reduce(state, { type: 'remove-rule', id: pick(rules).id });
  if (roll < 0.52 && rules.length > 1) return reduce(state, { type: 'move-rule', id: pick(rules).id, by: pick([-1, 1]) });
  if (roll < 0.74) return reduce(state, rowEdit(state));
  if (roll < 0.79 && Object.keys(state.edits).length > 0) return reduce(state, { type: 'undo-edit', id: pick(Object.keys(state.edits)) });
  if (roll < 0.84) return reduce(state, { type: 'ban-bulk', isOn: !state.bansBulk });
  if (roll < 0.9 && state.exportNumber === 1) return [{ type: 'load-next' } as const, { type: 'loaded' } as const].reduce<DemoState>(reduce, state);
  if (roll < 0.94) return reduce(state, { type: 'show-hidden', isOn: !state.showHidden });
  return reduce(state, { type: 'close-rules' });
}

const sizes = (state: DemoState) => [outcomesOf(state), outcomesOf({ ...state, edits: NO_EDITS })].flatMap((outcomes) => [outcomes.filter(isHiddenMistake).length, outcomes.filter((outcome) => !isRight(outcome)).length]);
const compare = (before: DemoState, after: DemoState) => {
  const [was, is] = [sizes(before), sizes(after)];
  const isWorse = is.some((size, index) => size > was[index]!);
  return { isWorse, isBetter: !isWorse && is.some((size, index) => size < was[index]!) };
};
const isWorse = (before: DemoState, after: DemoState) => after !== before && compare(before, after).isWorse;
const isBetter = (before: DemoState, after: DemoState) => after !== before && compare(before, after).isBetter;
const hidden = (state: DemoState) => countsOf(state).score.hidden;
const rowOf = (state: DemoState, id: string, byRules = false) => outcomesOf(byRules ? { ...state, edits: NO_EDITS } : state).find(({ product }) => product.id === id);
const named = (state: DemoState, name: string) => productsOf(state).find((product) => product.name === name || (name === 'Twiggy Lane' && product.id === 'row-06'))!;
const places = (state: DemoState) => outcomesOf(state).map(({ category, subCategory }) => `${category}/${subCategory}`);
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const numberOf = (word: string) => (NUMBERS.includes(word.toLowerCase()) ? NUMBERS.indexOf(word.toLowerCase()) : Number(word));
const TWIGS = ['row-01', 'row-02', 'row-03', 'row-04'];

const REPAIRS: GuideAction[] = ['move-up', 'turn-on', 'undo-edit', 'add-ready'];
const WRITES: GuideAction[] = ['write-rule', 'fill-in', 'keep-out', 'fix-rule', 'write-dipped'];

const found = new Map<string, { count: number; first: string }>();
function report(kind: string, state: DemoState, text: string) {
  const entry = found.get(kind);
  if (entry) entry.count += 1;
  else found.set(kind, { count: 1, first: JSON.stringify({ text, rules: state.rules, draft: state.draft, edits: state.edits, bansBulk: state.bansBulk, exportNumber: state.exportNumber }) });
}

function movedUp(state: DemoState): DemoState {
  let now = state;
  for (let turn = 0; turn < MAX_RULES * MAX_RULES; turn += 1) {
    if (!guideFor(now, countsOf(now)).actions.some(({ id }) => id === 'move-up')) return now;
    now = press(now, 'move-up');
  }
  return now;
}

function checkDraft(state: DemoState, text: string) {
  const draft = state.draft!;
  const saved = reduce(state, { type: 'save-rule' });
  const fail = (kind: string) => report(kind, state, text);
  const { matched, blockedBy } = draftPreview(state, draft);
  if (/Now save the rule|then save\.|Save it anyway/.test(text) && isWorse(state, saved)) fail('says to save, and the save leaves more mistakes');
  if (/Now save the rule|Read the names, then save|Save it anyway/.test(text) && !canSave(draft)) fail('says to save what the editor refuses');
  if (text.includes('Save it anyway, then move it up')) {
    const moved = movedUp(saved);
    if (moved === saved) fail('says to move it up, and no such button follows');
    if (!isBetter(state, moved)) fail('says to save and move up, and that doesn’t do better');
  }
  if (text.includes('would not fix more rows')) {
    const id = draft.id ?? `org-${state.nextId}`;
    const from = saved.rules.findIndex((rule) => rule.id === id);
    const up = Array.from({ length: from - (blockedBy ?? from + 1) + 1 }).reduce<DemoState>((before) => reduce(before, { type: 'move-rule', id, by: -1 }), saved);
    if (!blockedBy || isBetter(saved, up)) fail('says a move would not help, and it would');
  }
  const copy = /^Rule (\d+) already does this/.exec(text);
  if (copy && !(Number(copy[1]) === blockedBy && isSameRule(state.rules[blockedBy - 1]!, draft))) fail('says a rule above does the same, and it doesn’t');
  if ((text.includes('so nothing would change') || (copy && !draft.id)) && places(saved).join() !== places(state).join()) fail('says nothing would change, and rows move');
  const released = /lets go of (\w+) rows?\./.exec(text);
  if (released) {
    const number = state.rules.findIndex(({ id }) => id === draft.id) + 1;
    const takes = (now: DemoState) => outcomesOf(now).filter(({ history }) => history.some(({ by, rule }) => by === 'org' && rule === number)).length;
    if (takes(state) !== numberOf(released[1]!) || (canSave(draft) && takes(saved) !== 0)) fail('counts the rows that a rule lets go of wrongly');
  }
  const breaks = /breaks (\w+) rows? that/.exec(text);
  if (breaks) {
    const after = outcomesOf(saved);
    if (outcomesOf(state).filter((outcome, index) => isRight(outcome) && !isRight(after[index]!)).length !== numberOf(breaks[1]!)) fail('counts the rows that a save breaks wrongly');
  }
  if (/Saved like this/.test(text) && !released && !isWorse(state, saved)) fail('warns about a save that does no harm');
  if (/Twiggy Lane is out|The category fits|pre-rolls\. Now/.test(text) && misplacedBy(draft, matched).length > 0) fail('praises a rule that takes a product of another category');
  if (text.includes('Twiggy Lane is out') && matched.some(({ id }) => id === 'row-06')) fail('says Twiggy Lane is out while the rule takes it');
}

function checkReview(state: DemoState, text: string, actions: readonly GuideAction[]) {
  const fail = (kind: string) => report(kind, state, text);
  const count = hidden(state).length;
  if (text.includes('No hidden mistakes') && count > 0) fail('says no hidden mistakes are left while some are');
  const left = /^(?:.*\. )?(\w+) hidden mistakes? left/.exec(text) ?? /^The new file brings the same mistakes back\. (\w+) hidden/.exec(text);
  if (left && numberOf(left[1]!) !== count) fail('counts the hidden mistakes wrongly');
  const unwarned = /^(\w+) rows? (?:is|are) wrong, and nothing warned anyone/.exec(text);
  if (unwarned && numberOf(unwarned[1]!) !== outcomesOf({ ...state, edits: NO_EDITS }).filter(isHiddenMistake).length) fail('says nothing warned anyone about a row that asked');
  const isSorted = (id: string) => isRight(rowOf(state, id)!) && isRight(rowOf(state, id, true)!);
  if (/both arrive sorted/.test(text) && !(isSorted('next-01') && isSorted('next-02'))) fail('says both new twigs arrive sorted while one is wrong');
  if (/new twig (arrives already|arrived) sorted/.test(text) && !isSorted('next-01')) fail('says the new twig arrived sorted while it is wrong');
  if (text.includes('Nobody touched them') && ['next-01', 'next-02'].some((id) => state.edits[id])) fail('says nobody touched a row that has an edit');
  if (/sorted the plain twigs|plain twigs are sorted/.test(text) && !TWIGS.every(isSorted)) fail('says the plain twigs are sorted while one is wrong');
  if (/You fixed the (new|dipped) (twig|one) by hand|^That fixes/.test(text)) {
    const isPlaced = ({ category, subCategory }: Edit = {}) => category !== undefined || subCategory !== undefined;
    const byHand = outcomesOf(state).filter((outcome) => isPlaced(state.edits[outcome.product.id]) && isRight(outcome) && !isRight(rowOf(state, outcome.product.id, true)!));
    const said = /^That fixes (\w+) rows?/.exec(text);
    if (byHand.length === 0 || (said && numberOf(said[1]!) !== byHand.length)) fail('credits a hand fix that isn’t there');
  }
  const broke = /^(.*) was right, and the rule broke it/.exec(text);
  if (broke) {
    const fixed = reduce(press(state, 'fix-rule'), { type: 'save-rule' });
    const takenBy = (now: DemoState) => rowOf(now, named(state, broke[1]!).id)!.history.findLast(({ by }) => by === 'org')?.rule;
    const ruleId = (now: DemoState) => now.rules[(takenBy(now) ?? 0) - 1]?.id;
    if (!actions.includes('fix-rule') || ruleId(fixed) === ruleId(state) || !isBetter(state, fixed)) fail('offers a repair of a rule that doesn’t do better');
  }
  const spoiled = /^(.*) was right until you changed it by hand/.exec(text);
  if (spoiled && !isRight(rowOf(press(state, 'undo-edit'), named(state, spoiled[1]!).id)!)) fail('offers an undo that doesn’t put the row right');
  const off = /Switched on, it would sort (.*)\.$/.exec(text);
  if (off && !isRight(rowOf(press(state, 'turn-on'), named(state, off[1]!).id, true)!)) fail('says a rule would sort a row, and it doesn’t');
  const add = /Add the rule for (.*)\.$/.exec(text);
  if (add && !isRight(rowOf(press(state, 'add-ready'), named(state, add[1]!).id, true)!)) fail('says a ready rule sorts a row, and it doesn’t');
  if (text.includes('never fires') && !actions.includes('move-up')) fail('names a rule that never fires without the button');
  const { error, warning } = countsOf(state).score;
  const asks = /The tool (?:still )?asks about (\w+)|(\w+) rows? still asks? a person/.exec(text);
  if (asks && numberOf(asks[1] ?? asks[2]!) !== error.length + warning.length) fail('counts the rows that ask a person wrongly');
  if (/no questions/.test(text) && error.length + warning.length > 0) fail('says no row asks a person while one does');
  if (text.includes('Open Banana Comet to see it') && !rowOf(state, 'row-07')!.history.some(({ by }) => by === 'state')) fail('sends the visitor to a row that the state rule didn’t move');
}

const LINES = [/Save it anyway, then move it up/, /would not fix more rows/, /lets go of/, /breaks \w+ rows?/, /hand edits hide/, /Now save the rule/, /Read the names, then save/, /so nothing would change/, /already does this/, /No hidden mistakes/, /both arrive sorted/, /never fires/, /the rule broke it/, /until you changed it by hand/, /Switched on, it would sort/, /Add (the|both) rules?/, /sorted the plain twigs/, /That fixes/, /The tool still asks about|no questions left/, /Open Banana Comet/];
const met = LINES.map(() => 0);

let checks = 0;
function check(state: DemoState) {
  checks += 1;
  const { text, actions } = guideFor(state, countsOf(state));
  LINES.forEach((line, index) => {
    if (line.test(text)) met[index]! += 1;
  });
  const ids = actions.map(({ id }) => id);
  const fail = (kind: string) => report(kind, state, text);
  if (text.length >= 125) fail('is too long for its bar');
  if (actions.length > 2) fail('has more than two buttons');
  for (const id of ids) {
    const after = press(state, id);
    if (REPAIRS.includes(id) && !isBetter(state, after)) fail(`button ${id}: the step doesn’t do better`);
    if (WRITES.includes(id) && (!after.draft || JSON.stringify(after.draft) === JSON.stringify(state.draft))) fail(`button ${id}: nothing is written`);
    if ((REPAIRS.includes(id) || WRITES.includes(id)) && isWorse(state, after)) fail(`button ${id}: the step leaves more mistakes`);
  }
  if (state.isPanelOpen && state.draft) checkDraft(state, text);
  else checkReview(state, text, ids);
}

test('a seeded search finds no advice that leaves more mistakes, and no praise of a wrong state', () => {
  for (let walk = 0; walk < WALKS; walk += 1) {
    let state = pick(STARTS);
    for (let step = 0; step < STEPS; step += 1) {
      state = wander(state);
      check(state);
      for (let draft = 0; draft < DRAFTS; draft += 1) check(drafting(state, draftFor(state)));
    }
  }
  expect(checks).toBe(WALKS * STEPS * (1 + DRAFTS));
  if (process.env.GUIDE_SEARCH_LOG) writeFileSync(process.env.GUIDE_SEARCH_LOG, [`${checks} checks`, ...LINES.map((line, index) => `${met[index]} ${line.source}`), ...[...found].map(([kind, { count }]) => `FOUND ${count} ${kind}`), ''].join('\n'));
  if (WALKS >= 1000) expect(LINES.filter((_, index) => met[index] === 0).map(({ source }) => source)).toEqual([]);
  expect(Object.fromEntries(found)).toEqual({});
}, 600_000);
