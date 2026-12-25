import { EXPIRED_LICENSE } from './logic/review-messages';
import { planStore, type StorePlan } from './logic/plan';
import type { Run, StoreRun } from './logic/run';
import { TODAY, findByName } from './logic/stores';
import type { Store } from './logic/types';
import { SAMPLE_FIXES, SAMPLE_NAME, SOMEONES_EDIT } from './sample';

export type GuideAction = 'set-up' | 'show' | 'fix' | 'reload' | 'edit' | 'restart';

export interface Guide {
  readonly text: string;
  readonly actions: readonly { readonly id: GuideAction; readonly label: string }[];
}

export interface Contrast {
  readonly kept: { readonly store: string; readonly count: number };
  readonly created: { readonly store: string; readonly count: number };
}

export interface Warnings {
  readonly count: number;
  readonly hasExpired: boolean;
}

export interface GuideState {
  readonly step: 'setup' | 'review' | 'import';
  readonly hasLeft: boolean;
  readonly selected: number;
  readonly fileName?: string;
  readonly hasFileProblems: boolean;
  readonly tile: 'valid' | 'errors' | 'warnings';
  readonly errorRows: number;
  readonly fixes: number;
  readonly missingTerm?: { readonly store: string; readonly term: string };
  readonly isReady: boolean;
  readonly hasSeenPlans: boolean;
  readonly isGrid: boolean;
  readonly dialog?: 'details' | 'confirm' | 'leave';
  readonly contrast?: Contrast;
  readonly warnings: Warnings;
  readonly stale?: { readonly replacesEdit: boolean };
  readonly failed?: readonly string[];
  readonly isRepeatSafe?: boolean;
  readonly run?: 'running' | 'paused' | 'complete' | 'failed';
  readonly canResume?: boolean;
  readonly isResumed: boolean;
  readonly editable?: string;
  readonly edited?: string;
}

const NUMBERS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
const inWords = (count: number) => NUMBERS[count] ?? String(count);
const shortName = (store: string) => store.split(' - ').at(-1)!;

const suppliers = (count: number) => `${count} supplier${count === 1 ? '' : 's'}`;

export function contrastOf(plans: readonly StorePlan[], stores: readonly Store[]): Contrast | undefined {
  const shares = plans.map(({ storeId, counts }) => ({ store: stores.find(({ id }) => id === storeId)!.name, ...counts }));
  const kept = shares.toSorted((a, b) => b.unchanged - a.unchanged)[0];
  const created = shares.toSorted((a, b) => b.create - a.create)[0];
  if (!kept || !created || kept === created || kept.unchanged === 0 || created.create === 0) return undefined;
  return { kept: { store: kept.store, count: kept.unchanged }, created: { store: created.store, count: created.create } };
}

export function warningsOf(plans: readonly StorePlan[]): Warnings {
  const all = plans.flatMap(({ warnings }) => warnings);
  return { count: all.length, hasExpired: all.some(({ text }) => text === EXPIRED_LICENSE) };
}

export const replacedEdits = (stale: readonly StoreRun[], plans: readonly StorePlan[]) =>
  stale.flatMap(({ storeId, failure }) => {
    const rows = plans.find((plan) => plan.storeId === storeId)?.rows ?? [];
    return (failure?.differences ?? []).flatMap(({ id, field }) => {
      const row = rows.find(({ before }) => before?.id === id);
      return row?.changed.includes(field) ? [{ line: row.line, field }] : [];
    });
  });

export const changesNothing = ({ approvals, stores: entries }: Run, stores: readonly Store[]) =>
  entries.every(({ storeId }) => {
    const { counts, errors } = planStore(approvals.at(-1)!, stores.find(({ id }) => id === storeId)!, TODAY);
    return errors.length === 0 && counts.create === 0 && counts.update === 0;
  });

export function editableStore(run: Run | undefined, stores: readonly Store[]): Store | undefined {
  const entry = run?.stores.slice(1).find(({ storeId, status }) => {
    const found = findByName(stores.find(({ id }) => id === storeId)!, SOMEONES_EDIT.name);
    return (status === 'Queued' || status === 'Verifying') && found.length === 1 && found[0]!.phone !== SOMEONES_EDIT.phone;
  });
  return stores.find(({ id }) => id === entry?.storeId);
}

const SET_UP = { id: 'set-up', label: 'Set it up for me' } as const;
const SHOW = { id: 'show', label: 'Find an error' } as const;

function setupGuide({ hasLeft, selected, fileName, hasFileProblems, fixes }: GuideState): Guide {
  if (hasFileProblems) return { text: "That file can’t be used. The red box says why.", actions: [{ ...SET_UP, label: 'Use the sample file' }] };
  if (selected > 0 && fileName && fixes < SAMPLE_FIXES.length) return { text: fileName === SAMPLE_NAME ? 'Press Next, and the page checks every cell.' : 'Press Next, and the page checks every cell. Your file stays in this browser tab.', actions: [] };
  if (selected > 0 && fileName) return { text: 'Press Next. Five cells in this file are wrong on purpose, and the page finds them.', actions: [] };
  if (selected > 0) return { text: 'Now the file. Use the sample, or bring your own: it stays in your browser.', actions: [{ ...SET_UP, label: 'Load the sample file' }] };
  if (hasLeft) return { text: 'Exit closes the tool. Here, it starts the demo over.', actions: [SET_UP] };
  return { text: 'Distributors are the suppliers of a store. This tool loads one list of them into many stores.', actions: [SET_UP] };
}

function detailsGuide(contrast?: Contrast): Guide {
  if (!contrast) return { text: 'Each store gets its own plan. Close this, then press Next.', actions: [] };
  const { kept, created } = contrast;
  return { text: `Same file, different plans: ${shortName(kept.store)} leaves ${suppliers(kept.count)} unchanged, and ${shortName(created.store)} creates ${created.count}.`, actions: [] };
}

function confirmGuide({ count, hasExpired }: Warnings): Guide {
  if (count === 0) return { text: 'No supplier records change until you press Confirm Import.', actions: [] };
  const expired = hasExpired ? ' An expired license goes in inactive.' : '';
  const text = count === 1 ? `The warning doesn’t stop the import.${expired} Store Details explains it.` : `None of the ${count} warnings stops the import.${expired} Store Details explains each one.`;
  return { text, actions: [] };
}

function reviewGuide(state: GuideState): Guide {
  const { selected, tile, errorRows, fixes, missingTerm, isReady, hasSeenPlans, stale, fileName, isGrid, dialog } = state;
  if (dialog === 'confirm') return confirmGuide(state.warnings);
  if (stale?.replacesEdit) return { text: "This plan comes from the store as it is now. The file would undo their edit: clear the phone cell to keep it.", actions: [{ ...SHOW, label: 'Find the cell' }] };
  if (stale && isReady) return { text: 'This plan leaves their edit alone. Press Next to approve again.', actions: [] };
  if (stale && selected === 0) return { text: 'Choose a store to approve, or go back to the import.', actions: [] };
  if (isReady && dialog === 'details') return detailsGuide(state.contrast);
  if (isReady && !hasSeenPlans) return { text: 'One file, and a different plan for each store. Open Store Details to compare them.', actions: [] };
  if (isReady) return { text: 'No supplier records have changed yet. Press Next, then confirm.', actions: [] };
  if (tile !== 'errors' && errorRows > 0) return { text: `${errorRows} rows have a problem. Select Errors to see them.`, actions: [] };
  if (fixes > 0) {
    const next = isGrid && fixes === SAMPLE_FIXES.length ? "They’re to the right: scroll the grid, or press Find an error." : 'Every change checks all the stores again.';
    return { text: `Fix the red cells, or let me do it. ${next}`, actions: [{ id: 'fix', label: 'Fix them for me' }, SHOW] };
  }
  if (missingTerm) {
    const next = dialog === 'details' ? `Press "Add to ${missingTerm.store}" under Problems.` : 'Open Store Details and add it.';
    return { text: `${inWords(errorRows)} rows left. ${shortName(missingTerm.store)} has no ${missingTerm.term} payment term. ${next}`, actions: [] };
  }
  return { text: fileName === SAMPLE_NAME ? 'Fix the red cells, and every store is checked again.' : 'Your file has cells to fix. Every change checks all the stores again.', actions: errorRows > 0 ? [SHOW] : [] };
}

function importGuide({ run, isResumed, editable, edited, canResume, failed = [], isRepeatSafe }: GuideState): Guide {
  if (run === 'complete') return { text: `Done. Every record was read back and matches its plan.${isRepeatSafe ? ' The same rows again would change nothing.' : ''}`, actions: [{ id: 'restart', label: 'Start the demo over' }] };
  if (run === 'failed') return { text: `${failed.length === 1 ? shortName(failed[0]!) : `${inWords(failed.length)} stores`} stopped, so nobody’s edit is lost. The others finished. Press Review Stale Stores.`, actions: [] };
  if (run === 'paused') return { text: 'You left, so the import stopped. This is what you find when you come back.', actions: [] };
  const edit = editable ? [{ id: 'edit', label: `Edit a supplier in ${shortName(editable)}` } as const] : [];
  if (edited) return { text: `Somebody just changed a phone number in ${shortName(edited)}. Watch what that store does.`, actions: [] };
  if (canResume === false) return { text: 'This tab can’t save progress. Keep it open until the import finishes.', actions: edit };
  if (isResumed) return { text: "It’s back where it stopped. The finished stores didn’t run again.", actions: edit };
  return { text: 'Much faster than the real one. Reload it halfway: it goes on where it stopped.', actions: [{ id: 'reload', label: 'Reload the page' }, ...edit] };
}

export function guideFor(state: GuideState): Guide {
  if (state.step === 'setup') return setupGuide(state);
  return state.step === 'review' ? reviewGuide(state) : importGuide(state);
}
