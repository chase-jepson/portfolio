import { ARRIVALS, NO_BULK, PRODUCTS, READY_RULES } from '../data/data';
import { samePlace } from './engine';
import { factsOf, hasRule, moveThatHelps, readyRules, ruleFix, ruleToSwitchOn } from './facts';
import { samplesOf } from './preview';
import { isSameRule, misplacedBy, TRAP_ID } from './repair';
import { rightPlace } from './score';
import { canSave, draftPreview, outcomesOf, type Action, type countsOf, type DemoState } from './state';
import { tryOut, type Trial } from './trial';
import type { Product } from './types';

export type GuideAction =
  | 'show-hidden' | 'write-rule' | 'fill-in' | 'keep-out' | 'fix-rule' | 'write-dipped' | 'move-up' | 'turn-on' | 'undo-edit' | 'add-ready' | 'load-next'
  | 'ban-bulk' | 'allow-bulk' | 'hub' | 'back' | 'cut-source' | 'connect-source' | 'restart';

export interface Guide {
  readonly text: string;
  readonly actions: readonly { readonly id: GuideAction; readonly label: string }[];
}

const TWIG_IDS = PRODUCTS.slice(0, 4).map(({ id }) => id);
const DIPPED_ID = PRODUCTS[4]!.id;
const LOOSE_ID = PRODUCTS[6]!.id;
const ASKED_AT_START = 4;
const [NEW_TWIG_ID, NEW_DIPPED_ID] = ARRIVALS.map(({ id }) => id);

const NUMBERS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
export const inWords = (count: number) => NUMBERS[count] ?? String(count);
const isPlural = (count: number) => count !== 1;
const rows = (count: number) => `${inWords(count).toLowerCase()} row${isPlural(count) ? 's' : ''}`;
const mistakes = (count: number) => `${inWords(count)} hidden mistake${isPlural(count) ? 's' : ''}`;

const SHOW = { id: 'show-hidden', label: 'Show the hidden mistakes' } as const;
const NEXT = { id: 'load-next', label: 'Load the next export' } as const;
const HUB = { id: 'hub', label: 'See the Migration Hub' } as const;
const DIPPED = { id: 'write-dipped', label: 'Write the dipped rule' } as const;
const WRITE = { id: 'write-rule', label: 'Write the rule' } as const;
const IN_EVERY_FILE = 'A rule would do it in every later file.';
const shortName = ({ id, name }: Product) => (id === TRAP_ID ? 'Twiggy Lane' : name);

type Counts = ReturnType<typeof countsOf>;
type Facts = ReturnType<typeof factsOf>;

function hubGuide({ isSourceDown, reply, isWarned }: DemoState): Guide {
  const back = { id: 'back', label: 'Back to the rules' } as const;
  if (reply === 'dashboard') return { text: "The dashboard is for managers, across every retailer. It isn’t part of this demo.", actions: [back] };
  if (isSourceDown) return { text: 'The inventory data doesn’t answer. So the Hub says “Unavailable”: not zero, and not a check mark.', actions: [{ id: 'connect-source', label: 'Connect it again' }, back] };
  if (isWarned) return { text: 'It looks for open work first, so nobody starts the same migration twice.', actions: [back] };
  return { text: 'One retailer, every migration. The Hub never fills a gap with a guess. Cut a source and see.', actions: [{ id: 'cut-source', label: 'Cut the inventory source' }, back] };
}

function kindWarning(count: number, category: string): string {
  const [head, is] = [`${inWords(count)} of them`, category === 'Preroll'];
  if (is) return isPlural(count) ? `${head} aren’t pre-rolls.` : `${head} isn’t a pre-roll.`;
  return `${head} ${isPlural(count) ? 'don’t' : 'doesn’t'} belong in ${category}.`;
}

function misplacedGuide(matched: readonly Product[], misplaced: readonly Product[], category: string): Guide {
  if (misplaced.length === matched.filter(({ correct }) => correct).length) {
    return { text: `None of these belong in ${category}. Change the words or the category.`, actions: [] };
  }
  const many = `${inWords(matched.length)} products match.`;
  const warning = kindWarning(misplaced.length, category);
  const actions = [{ id: 'keep-out', label: isPlural(misplaced.length) ? 'Keep them out for me' : 'Keep it out for me' }] as const;
  if (samplesOf(matched).some((product) => misplaced.includes(product))) return { text: `${many} Read the sample names before you save. ${warning}`, actions };
  return { text: `${many} ${warning} The samples don’t show ${isPlural(misplaced.length) ? 'them.' : `it: ${misplaced[0]!.name}.`}`, actions };
}

const UNFINISHED: Guide = { text: 'Finish the empty parts, then save.', actions: [] };
const SAVE: Action = { type: 'save-rule' };
const OR_CANCEL = 'Change it, or cancel.';

function harmGuide({ broken }: Trial): Guide {
  if (broken === 0) return { text: `Saved like this, the rule would add mistakes that your hand edits hide. ${OR_CANCEL}`, actions: [] };
  return { text: `Saved like this, the rule breaks ${rows(broken)} that ${isPlural(broken) ? 'are' : 'is'} right now. ${OR_CANCEL}`, actions: [] };
}

function blockedGuide(state: DemoState, blockedBy: number): Guide {
  const draft = state.draft!;
  const saved = tryOut(state, [SAVE]);
  if (saved.isWorse) return harmGuide(saved);
  if (isSameRule(state.rules[blockedBy - 1]!, draft)) return { text: `Rule ${blockedBy} already does this. Change the words, or cancel.`, actions: [] };
  if (moveThatHelps(saved.after, draft.id ?? `org-${state.nextId}`)) return { text: `The preview says that rule ${blockedBy} takes these first. Save it anyway, then move it up.`, actions: [] };
  return { text: `Rule ${blockedBy} takes these first. Moving this rule up would not fix more rows. ${OR_CANCEL}`, actions: [] };
}

const takenBy = (state: DemoState, id?: string) => {
  const number = state.rules.findIndex((rule) => rule.id === id) + 1;
  return number && outcomesOf(state).filter(({ history }) => history.some(({ by, rule }) => by === 'org' && rule === number)).length;
};

function draftGuide(state: DemoState): Guide {
  const draft = state.draft!;
  const { matched, hasPlace, isReady, blockedBy } = draftPreview(state, draft);
  const known = matched.filter(({ correct }) => correct);
  const misplaced = misplacedBy(draft, matched);
  if (blockedBy) return canSave(draft) ? blockedGuide(state, blockedBy) : UNFINISHED;
  if (hasPlace && misplaced.length > 0) return misplacedGuide(matched, misplaced, draft.then.category);
  if (!isReady || !hasPlace) {
    const isFirst = state.rules.length === 0;
    return isFirst
      ? { text: 'When the category is Buds and the name contains “twig”, make it a pre-roll. Type it, or let me.', actions: [{ id: 'fill-in', label: 'Fill it in for me' }] }
      : { text: 'Every condition has to be true. The preview counts while you type.', actions: [] };
  }
  if (matched.length === 0) {
    const released = takenBy(state, draft.id);
    return { text: released > 0 ? `Nothing matches now. Saved like this, the rule lets go of ${rows(released)}.` : 'Nothing matches, so nothing would change.', actions: [] };
  }
  if (!canSave(draft)) return UNFINISHED;
  const saved = tryOut(state, [SAVE]);
  if (saved.isWorse) return harmGuide(saved);
  const isTwigRule = TWIG_IDS.every((id) => known.some((product) => product.id === id && samePlace(product.correct!, draft.then)));
  if (isTwigRule) {
    const skipped = matched.length - known.length;
    const count = inWords(known.length);
    const kinds = skipped > 0 ? `${count} are pre-rolls, and ${inWords(skipped).toLowerCase()} ${isPlural(skipped) ? 'are skipped rows' : 'is a skipped row'}.` : `All ${count.toLowerCase()} are pre-rolls.`;
    const isEdited = matched.some(({ id }) => state.edits[id]);
    return { text: `Twiggy Lane is out. ${kinds} Now save the rule.${isEdited ? ' Your hand edits stay as they are.' : ''}`, actions: [] };
  }
  const { bansBulk } = state;
  const { subCategory } = bansBulk && samePlace(draft.then, NO_BULK.when) ? NO_BULK.then : draft.then;
  const other = known.filter((product) => rightPlace({ product, bansBulk })!.subCategory !== subCategory).length;
  if (other > 0) return { text: `The category fits. ${inWords(other)} of them need${isPlural(other) ? '' : 's'} another subcategory.`, actions: [] };
  return { text: 'The preview uses the same matching as the real run. Read the names, then save.', actions: [] };
}

function nextExportGuide(state: DemoState, facts: Facts, count: number): Guide {
  const { isHidden, isSorted, isTouched } = facts;
  const [twig, dipped] = [NEW_TWIG_ID!, NEW_DIPPED_ID!];
  const writeDipped = hasRule(state, READY_RULES.dipped) ? [] : [DIPPED];
  if (isSorted(twig) && isSorted(dipped)) {
    const nobody = isTouched(twig) || isTouched(dipped) ? '' : ' Nobody touched them.';
    return { text: `Later, the store sends a new file. It has two new twigs, and both arrive sorted.${nobody}`, actions: [HUB, { id: 'restart', label: 'Start over' }] };
  }
  if (isSorted(twig)) {
    return isHidden(dipped)
      ? { text: 'Later, the store sends a new file. The new twig arrives already sorted. The dipped one still needs its own rule.', actions: [...writeDipped, HUB] }
      : { text: `The new twig arrived sorted. You fixed the dipped one by hand. ${IN_EVERY_FILE}`, actions: [...writeDipped, HUB] };
  }
  return isHidden(twig)
    ? { text: `The new file brings the same mistakes back. ${mistakes(count)}, and the plain twigs still need a rule.`, actions: [WRITE] }
    : { text: `You fixed the new twig by hand. ${IN_EVERY_FILE}`, actions: [WRITE] };
}

function repairGuide(state: DemoState, counts: Counts, facts: Facts): Guide | undefined {
  const more = state.exportNumber === 1 ? [NEXT] : [];
  const move = moveThatHelps(state);
  if (move) return { text: `Rule ${move.line.blockedBy} takes these products first, so rule ${move.line.number} never fires. Move it up.`, actions: [{ id: 'move-up', label: 'Move it up for me' }] };
  const broken = ruleFix(state, counts.outcomes)?.products[0];
  if (broken) return { text: `${shortName(broken)} was right, and the rule broke it. One more condition keeps it out.`, actions: [{ id: 'fix-rule', label: 'Fix the rule for me' }] };
  if (facts.spoiledByHand) return { text: `${shortName(facts.spoiledByHand)} was right until you changed it by hand. A hand edit beats every rule.`, actions: [{ id: 'undo-edit', label: 'Undo it for me' }, ...more] };
  const off = ruleToSwitchOn(state, counts);
  if (off) return { text: `Rule ${off.number} is off. Switched on, it would sort ${off.product.name}.`, actions: [{ id: 'turn-on', label: 'Switch it on for me' }, ...more] };
  return undefined;
}

function banGuide({ outcomes }: Counts): Guide {
  const actions = [{ id: 'allow-bulk', label: 'Change the state back' }, NEXT] as const;
  if (outcomes.some((outcome) => samePlace(outcome, NO_BULK.when))) return { text: 'You put flower back in bulk by hand. A hand edit comes after every rule, even the state’s. So check it twice.', actions };
  const isShown = outcomes.some(({ product, history }) => product.id === LOOSE_ID && history.some(({ by }) => by === 'state'));
  return { text: `This state doesn’t allow bulk flower. State rules run after yours, so they win.${isShown ? ' Open Banana Comet to see it.' : ''}`, actions };
}

function noRulesGuide({ showHidden }: DemoState, { fixedByHand, unwarned }: Facts, asking: number): Guide {
  const fixed = fixedByHand.length;
  if (fixed > 0) return { text: `That fixes ${inWords(fixed).toLowerCase()} row${isPlural(fixed) ? 's' : ''} by hand. The next file brings ${isPlural(fixed) ? 'them' : 'it'} back. A rule fixes the plain twigs in every file.`, actions: [WRITE] };
  if (!showHidden && asking === ASKED_AT_START) return { text: 'A store sent 20 products from its old system. The tool asks about four. The rest look fine.', actions: [SHOW] };
  if (!showHidden) return { text: `${asking > 0 ? `The tool still asks about ${rows(asking)}.` : 'The tool has no questions left.'} The rest look fine.`, actions: [SHOW] };
  return { text: `${inWords(unwarned)} rows are wrong, and nothing warned anyone. This store calls a pre-roll a “twig”. Teach the tool that word.`, actions: [WRITE] };
}

function reviewGuide(state: DemoState, counts: Counts): Guide {
  const { score } = counts;
  const facts = factsOf(state, counts);
  const count = score.hidden.length;
  const asking = score.error.length + score.warning.length;

  const repair = repairGuide(state, counts, facts);
  if (repair) return repair;
  if (state.exportNumber === 2) return nextExportGuide(state, facts, count);
  if (state.rules.length === 0) return noRulesGuide(state, facts, asking);
  if (state.bansBulk) return banGuide(counts);
  if (count === 0) return { text: asking === 0 ? 'No hidden mistakes left, and no questions.' : `No hidden mistakes left. ${inWords(asking)} row${asking === 1 ? ' still asks' : 's still ask'} a person, and that’s right.`, actions: [NEXT, { id: 'ban-bulk', label: 'Try a stricter state' }] };
  if (!TWIG_IDS.every(facts.isSorted)) return { text: `${mistakes(count)} left, and the plain twigs still need a rule.`, actions: [WRITE] };
  if (facts.isHidden(DIPPED_ID) && !hasRule(state, READY_RULES.dipped)) {
    const isOneRule = new Set(TWIG_IDS.map(facts.ruleOf)).size === 1;
    return { text: `${isOneRule ? 'One rule sorted the plain twigs.' : 'The plain twigs are sorted.'} ${mistakes(count)} left, and one is a dipped twig. It needs its own rule.`, actions: [NEXT, DIPPED] };
  }
  const ready = readyRules(state, score.hidden);
  if (ready.length === 0) {
    const isMany = isPlural(count);
    return state.showHidden
      ? { text: `${mistakes(count)} left. ${isMany ? 'Each row' : 'Its row'} says what it should be.`, actions: [NEXT] }
      : { text: `${mistakes(count)} left. Show ${isMany ? 'them, and each' : 'it, and its'} row says what it should be.`, actions: [SHOW, NEXT] };
  }
  if (ready.length === 1) return { text: `${mistakes(count)} left. Add the rule for ${ready[0]!.product.name}.`, actions: [{ id: 'add-ready', label: 'Add the rule' }, NEXT] };
  return { text: `${mistakes(count)} left. This store sells one loose, and files the other by how it was made.`, actions: [{ id: 'add-ready', label: 'Add both rules' }, NEXT] };
}

export function guideFor(state: DemoState, counts: Counts): Guide {
  if (state.view === 'hub') return hubGuide(state);
  if (state.isLoading) return { text: 'The store sends a new file, some weeks later. Reading it now.', actions: [] };
  if (state.isPanelOpen && state.draft) return draftGuide(state);
  return reviewGuide(state, counts);
}
