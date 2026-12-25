import {
  canSave, COLLECTIONS, draftOf, EMPTY_DRAFT, EMPTY_RULE, isComplete, saveDraft, type Category, type Collection, type Draft, type Rule, type RuleList,
} from './collections';
import { nextVideo, TOUR_TASK, type ModuleId } from './menus';
import { isMoveNight } from './schedule';
import { isOver, nextStep, TOUR, type AppEvent } from './tour';

export type Chapter = 'plan' | 'help' | 'date';
export type PageId = 'catalog' | 'discounts';

export type Overlay =
  | { kind: 'menu'; module: ModuleId;  hinted?: boolean }
  | { kind: 'picker' }
  | { kind: 'video'; module: ModuleId; video: string }
  | { kind: 'tour'; step: number };

export interface DateForm {
  stage: 'offer' | 'pick' | 'mail' | 'sent' | 'closed';
  iso: string;
  hasError: boolean;
}

export interface Story {
  chapter: Chapter;
  isWholeMap: boolean;
  page: PageId;
  overlay: Overlay | null;
  collections: readonly Collection[];
  adding: Collection['type'] | null;
  draft: Draft | null;
  hasFinishedTour: boolean;
  date: DateForm;
  note: string | null;
}

export type Action =
  | { type: 'open'; chapter: Chapter }
  | { type: 'toggle-map' }
  | { type: 'page'; page: PageId }
  | { type: 'help' }
  | { type: 'menu'; module: ModuleId }
  | { type: 'all-resources' }
  | { type: 'guide'; task: string }
  | { type: 'video'; module: ModuleId; video: string }
  | { type: 'next-video' }
  | { type: 'article' }
  | { type: 'close' }
  | { type: 'proceed' }
  | { type: 'add' }
  | { type: 'kind'; kind: Collection['type'] }
  | { type: 'create'; name?: string }
  | { type: 'edit'; id: string }
  | { type: 'name'; name: string }
  | { type: 'fill-name' }
  | { type: 'category'; category: Category }
  | { type: 'rule'; list: RuleList; index: number; rule: Rule }
  | { type: 'add-rule'; list: RuleList }
  | { type: 'remove-rule'; list: RuleList; index: number }
  | { type: 'cancel' }
  | { type: 'save'; now: Date }
  | { type: 'schedule' }
  | { type: 'pick-date'; iso: string }
  | { type: 'confirm'; now: Date }
  | { type: 'send' }
  | { type: 'picture' };

export const SAMPLE_NAME = 'Weekend Gummies';
const NEW_DATE: DateForm = { stage: 'offer', iso: '', hasError: false };

export const START: Story = {
  chapter: 'help',
  isWholeMap: false,
  page: 'catalog',
  overlay: { kind: 'tour', step: 0 },
  collections: COLLECTIONS,
  adding: null,
  draft: null,
  hasFinishedTour: false,
  date: NEW_DATE,
  note: null,
};

export const NOTES = {
  guide: `This page has one tour: “${TOUR_TASK}”. It’s in the Catalog menu.`,
  article: 'Articles open in Treez’s help center. That part stays there.',
  picture: 'That part is only a picture here. Try the green question mark.',
  manual: 'A manual collection has its own tour. Choose “Automated” to go on.',
  manualForm: 'Manual collections use another form, which isn’t on this page.',
};

const CATALOG_MENU: Overlay = { kind: 'menu', module: 'catalog' };

function openChapter(story: Story, chapter: Chapter): Story {
  const calm = { ...story, chapter, isWholeMap: false, overlay: null, adding: null, draft: null };
  if (chapter === 'help') return { ...calm, page: 'catalog', overlay: CATALOG_MENU };
  if (chapter === 'date') return { ...calm, date: NEW_DATE };
  return calm;
}

function editRules(draft: Draft, action: Extract<Action, { list: RuleList }>): Draft {
  const rules = draft[action.list];
  if (action.type === 'add-rule') return { ...draft, [action.list]: [...rules, EMPTY_RULE] };
  if (action.type === 'rule') return { ...draft, [action.list]: rules.map((rule, index) => (index === action.index ? action.rule : rule)) };
  const rest = rules.filter((_, index) => index !== action.index);
  return { ...draft, [action.list]: rest.length > 0 ? rest : [EMPTY_RULE] };
}

function editDraft(story: Story, action: Action): Story {
  if (!story.draft) return story;
  const draft = { ...story.draft, isDirty: story.draft.isDirty || action.type !== 'save' };
  switch (action.type) {
    case 'name':
      return { ...story, draft: { ...draft, name: action.name } };
    case 'fill-name':
      return { ...story, draft: { ...draft, name: SAMPLE_NAME } };
    case 'category':
      return { ...story, draft: { ...draft, category: action.category, hasCategory: true } };
    case 'rule':
    case 'add-rule':
    case 'remove-rule':
      return { ...story, draft: editRules(draft, action) };
    case 'save':
      return canSave(draft) ? { ...story, collections: saveDraft(story.collections, draft, action.now), draft: null } : story;
    default:
      return story;
  }
}

function openEditor(story: Story, id: string): Story {
  const collection = story.collections.find((entry) => entry.id === id);
  if (!collection) return story;
  return collection.type === 'Manual' ? { ...story, note: NOTES.manualForm } : { ...story, draft: draftOf(collection) };
}

function runDate({ date, ...story }: Story, action: Action): Story {
  const to = (change: Partial<DateForm>): Story => ({ ...story, date: { ...date, ...change } });
  switch (action.type) {
    case 'schedule':
      return to({ stage: 'pick' });
    case 'pick-date':
      return to({ stage: 'pick', iso: action.iso });
    case 'confirm':
      return isMoveNight(date.iso, action.now) ? to({ stage: 'mail', hasError: false }) : to({ hasError: true });
    case 'send':
      return to({ stage: 'sent' });
    default:
      return { ...story, date };
  }
}

function run(story: Story, action: Action): Story {
  switch (action.type) {
    case 'open':
      return openChapter(story, action.chapter);
    case 'toggle-map':
      return { ...story, isWholeMap: !story.isWholeMap };
    case 'page':
      return { ...story, page: action.page, draft: null, adding: null };
    case 'help':
      return { ...story, overlay: { kind: 'menu', module: story.page } };
    case 'menu':
      return { ...story, overlay: { kind: 'menu', module: action.module } };
    case 'all-resources':
      return { ...story, overlay: { kind: 'picker' } };
    case 'guide':
      return action.task === TOUR_TASK
        ? { ...story, overlay: { kind: 'tour', step: 0 } }
        : { ...story, note: NOTES.guide, overlay: story.overlay?.kind === 'menu' ? { ...story.overlay, hinted: true } : story.overlay };
    case 'video':
      return { ...story, overlay: { kind: 'video', module: action.module, video: action.video } };
    case 'next-video':
      return story.overlay?.kind === 'video'
        ? { ...story, overlay: { ...story.overlay, video: nextVideo(story.overlay.module, story.overlay.video) } }
        : story;
    case 'article':
      return { ...story, note: NOTES.article };
    case 'picture':
      return { ...story, note: NOTES.picture };
    case 'close':
      return story.chapter === 'date' ? { ...story, date: { ...story.date, stage: 'closed' } } : { ...story, overlay: null };
    case 'proceed':
      return { ...story, page: 'catalog', adding: null, draft: null };
    case 'add':
      return { ...story, adding: 'Automated' };
    case 'kind':
      return { ...story, adding: action.kind };
    case 'create':
      return story.adding === 'Automated' ? { ...story, adding: null, draft: { ...EMPTY_DRAFT, name: action.name ?? '' } } : { ...story, note: NOTES.manual };
    case 'edit':
      return openEditor(story, action.id);
    case 'cancel':
      return { ...story, adding: null, draft: null, overlay: null };
    case 'schedule':
    case 'pick-date':
    case 'confirm':
    case 'send':
      return runDate(story, action);
    default:
      return editDraft(story, action);
  }
}

const hasDetails = ({ draft }: Story) => Boolean(draft && draft.name.trim() && draft.hasCategory);

function heard(action: Action, before: Story, after: Story): AppEvent | null {
  switch (action.type) {
    case 'proceed':
      return 'proceed';
    case 'add':
      return 'add-collection';
    case 'create':
      return after.draft ? 'create' : null;
    case 'category':
    case 'name':
    case 'fill-name':
      return hasDetails(after) ? 'details' : null;
    case 'rule':
      return action.list === 'include' && action.rule.values.length > 0 ? 'rule' : null;
    case 'save':
      return before.draft && !after.draft ? 'save' : null;
    default:
      return null;
  }
}

const stepFor = (event: AppEvent) => TOUR.findIndex(({ waitsFor }) => waitsFor === event);

function furthestStep(story: Story): number {
  if (!story.draft) return TOUR.length;
  if (!hasDetails(story)) return stepFor('details');
  return story.draft.include.some(isComplete) ? stepFor('save') : stepFor('rule');
}

export function tell(story: Story, action: Action): Story {
  const after = run({ ...story, note: null }, action);
  if (after.overlay?.kind !== 'tour') return after;
  const event = heard(action, story, after);
  const heardStep = event ? nextStep(after.overlay.step, event) : after.overlay.step;
  const step = after.draft && heardStep >= stepFor('details') ? furthestStep(after) : Math.min(heardStep, furthestStep(after));
  return isOver(step) ? { ...after, overlay: null, hasFinishedTour: true } : { ...after, overlay: { kind: 'tour', step } };
}
