import { DATES } from '../data/story';
import { addWord, carryStatus, dateBeats, migrationBeats, play, requestBeats, requestTicketBeats } from './beats';
import { DEFAULT_REQUEST, START, type Desk } from './desk';

export const STEPS = ['ask', 'watch', 'deliver', 'move', 'break', 'look'] as const;
export type StepId = (typeof STEPS)[number];

const fitsStory = ({ request }: Desk) => request?.type === 'new' && request.dueDate <= DATES.change;

export const goesOn = (desk: Desk): boolean => fitsStory(desk) && desk.salesforce.delivery !== null;

const withoutNotice = (desk: Desk): Desk => ({ ...desk, salesforce: { ...desk.salesforce, notice: null } });

function movingDay(desk: Desk): Desk {
  const { salesforce, migrationTicket } = desk;
  return {
    ...desk,
    email: null,
    salesforce: { ...salesforce, migrationStatus: 'Ready', accepted: START.salesforce.accepted, notice: null },
    migrationTicket: { ...migrationTicket, status: 'Ready', note: 'The barcode sample is in.' },
  };
}

export function deskAt(step: StepId): Desk {
  switch (step) {
    case 'ask':
    case 'watch':
      return START;
    case 'deliver':
      return play(START, requestBeats(DEFAULT_REQUEST));
    case 'move': {
      const asked = deskAt('deliver');
      return withoutNotice(play(asked, requestTicketBeats(asked, 'Done')));
    }
    case 'break': {
      const ready = deskAt('move');
      return movingDay(play(ready, dateBeats(ready, DATES.busyGoLive)));
    }
    case 'look': {
      const ready = deskAt('break');
      const fixed = addWord(play(ready, migrationBeats(ready, 'Done')));
      return play(fixed, [carryStatus(fixed)]);
    }
  }
}

export function carryOver(desk: Desk, step: StepId): Desk {
  if (step === 'deliver') return desk.request ? desk : deskAt(step);
  if (step === 'move') return goesOn(desk) ? withoutNotice(desk) : deskAt(step);
  if (step === 'break') return goesOn(desk) ? movingDay(desk) : deskAt(step);
  return deskAt(step);
}

export function dayOf(step: StepId, desk: Desk): string {
  if (step === 'ask' || step === 'watch') return DATES.request;
  if (step === 'deliver') return desk.request?.dueDate ?? DATES.delivery;
  return step === 'move' ? DATES.change : desk.salesforce.migration;
}
