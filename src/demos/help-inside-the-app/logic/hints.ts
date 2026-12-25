import { TOUR_TASK } from './menus';
import { FRIDAY, isMoveNight, nextWeekday, TUESDAY } from './schedule';
import type { Action, DateForm, Story } from './story';
import { TOUR } from './tour';

export interface Hint {
  text: string;
  button?: { label: string; action: Action };
}

const BUILD: Hint['button'] = { label: 'See what I built', action: { type: 'open', chapter: 'help' } };
const LAST_STEP = TOUR.length - 1;
const TOUR_HINTS = [
  'A collection is a group of products. Click Proceed.',
  'Click Add Collection in the app.',
  'Name your collection, then click Create.',
  'Type a name, then pick a category.',
  'Pick Brand, then any brand.',
  'One more real button: Save.',
];

function helpHint({ overlay, draft, adding, hasFinishedTour }: Story): Hint {
  if (overlay?.kind === 'tour') {
    const hasName = Boolean(draft?.name.trim());
    const missing = hasName ? 'Pick a category.' : draft?.hasCategory && 'Type a name.';
    const instruction = (overlay.step === 3 && missing) || TOUR_HINTS[overlay.step];
    const text = `${overlay.step + 1} of ${LAST_STEP + 1}. ${instruction}`;
    const isNameless = overlay.step === 3 && !hasName;
    return isNameless ? { text, button: { label: 'Fill in a name', action: { type: 'fill-name' } } } : { text };
  }
  if (overlay?.kind === 'video') return { text: 'Every task has a video that I made. They stay at Treez.' };
  if (overlay?.kind === 'picker') return { text: 'Pick a module, a part of the product. The page stays where it is.' };
  if (overlay?.kind === 'menu') {
    return overlay.module === 'catalog'
      ? { text: `Click the arrow beside “${TOUR_TASK}”.` }
      : { text: 'Each part of the product has its own menu. The tour is in Catalog.', button: { label: 'Open Catalog', action: { type: 'menu', module: 'catalog' } } };
  }
  if (hasFinishedTour && !draft && !adding) {
    return { text: 'You made a collection, and the tour kept up.', button: { label: 'Next: date picker', action: { type: 'open', chapter: 'date' } } };
  }
  return { text: 'Click the green question mark. The menu fits the page you’re on.' };
}

function dateHint({ stage, iso, hasError }: DateForm, now: Date): Hint {
  if (stage === 'closed') return { text: 'The real one came back every few days, until the move was done.', button: { label: 'Show it again', action: { type: 'open', chapter: 'date' } } };
  if (stage === 'sent') return { text: 'Email sent. Robin confirms the date.', button: { label: 'Start over', action: { type: 'open', chapter: 'date' } } };
  if (stage === 'mail') return { text: 'The real one opened the customer’s own mail app. This window is drawn.' };
  const friday: Hint['button'] = { label: 'Try a Friday', action: { type: 'pick-date', iso: nextWeekday(now, FRIDAY) } };
  if (stage === 'offer') return { text: 'A migration moves a store to our new catalog. Staged: copied, not switched on.', button: friday };
  if (isMoveNight(iso, now)) return { text: 'That night works. Click Confirm.' };
  if (hasError) return { text: 'It says why. Now try a night that works.', button: { label: 'Try a Tuesday', action: { type: 'pick-date', iso: nextWeekday(now, TUESDAY) } } };
  return iso ? { text: 'Now click Confirm.' } : { text: 'Pick a Friday, and see what it says.', button: friday };
}

export function hintFor(story: Story, now: Date): Hint {
  if (story.note) return { text: story.note };
  if (story.chapter === 'help') return helpHint(story);
  if (story.chapter === 'date') return dateHint(story.date, now);
  if (story.isWholeMap) return { text: 'AG is the menu of one module.', button: BUILD };
  return { text: 'My first plan for a help menu inside the product.', button: BUILD };
}
