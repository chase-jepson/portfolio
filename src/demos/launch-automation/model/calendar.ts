import { addDays } from '../../salesforce/dates';
import { CALENDAR, OTHER_LAUNCHES, OWN_SHORT, STORE, type Launch } from '../data/story';
import { migrationDay } from './desk';

export interface Entry {
  store: string;
  short: string;
  kind: 'move' | 'open';
  isOwn: boolean;
}

export interface Day {
  date: string;
  entries: readonly Entry[];
  isCrowded: boolean;
}

const launches = (ownGoLive: string): readonly Launch[] => [
  ...OTHER_LAUNCHES,
  { store: STORE.name, ...OWN_SHORT, goLive: ownGoLive },
];

function dayAt(date: string, goLive: string): Day {
  const entries = launches(goLive).flatMap(({ goLive: opens, ...launch }): Entry[] => {
    const isOwn = launch.store === STORE.name;
    if (opens === date) return [{ ...launch, kind: 'open', isOwn }];
    return migrationDay(opens) === date ? [{ ...launch, kind: 'move', isOwn }] : [];
  });
  return { date, entries, isCrowded: entries.filter(({ kind }) => kind === 'move').length > 1 };
}

export function weeks(goLive: string): readonly (readonly Day[])[] {
  return Array.from({ length: CALENDAR.weeks }, (_, week) =>
    Array.from({ length: CALENDAR.days }, (_, day) => dayAt(addDays(CALENDAR.first, week * 7 + day), goLive)),
  );
}

export const sameDay = (goLive: string): readonly string[] =>
  dayAt(migrationDay(goLive), goLive)
    .entries.filter(({ kind, isOwn }) => kind === 'move' && !isOwn)
    .map(({ store }) => store);

const isOpeningDay = (iso: string) => [2, 3, 4, 5].includes(new Date(`${iso}T00:00:00Z`).getUTCDay());

export const GO_LIVE_DAYS: readonly string[] = Array.from({ length: CALENDAR.weeks * 7 }, (_, index) =>
  addDays(CALENDAR.first, index),
).filter(isOpeningDay);
