export type Light = 7 | 9 | 18 | 20 | 22 | 23;

export interface Hour {
  id: string;
  hour: number;
  label: string;
  short: string;
  light: Light;
}

export const HOURS: readonly Hour[] = [
  { id: 'hello', hour: 7, label: 'Hello', short: 'Hello', light: 7 },
  { id: 'ideas', hour: 9, label: 'How I think', short: 'Ideas', light: 9 },
  { id: 'career', hour: 11, label: 'Career', short: 'Career', light: 9 },
  { id: 'climbing', hour: 18, label: 'Climbing', short: 'Climb', light: 18 },
  { id: 'billiards', hour: 20, label: 'Billiards', short: 'Pool', light: 20 },
  { id: 'mycology', hour: 22, label: 'Mycology', short: 'Grow', light: 22 },
  { id: 'map', hour: 23, label: 'Travel', short: 'Map', light: 23 },
];

export const clockLabel = (hour: number) => `${hour}:00`;

export const isNight = (light: Light) => light >= 22;

export interface Guess {
  id: string;
  text: string;
}

const cdmxParts = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Mexico_City',
  weekday: 'short',
  hour: 'numeric',
  hourCycle: 'h23',
});
const cdmxClock = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Mexico_City',
  hour: 'numeric',
  minute: '2-digit',
});

const WEEKEND = new Set(['Sat', 'Sun']);

function weekdayGuess(hour: number): Omit<Guess, 'text'> & { doing: string } {
  if (hour < 7) return { id: 'map', doing: 'Probably asleep' };
  if (hour < 9) return { id: 'hello', doing: 'Probably coffee' };
  if (hour < 18) return { id: 'ideas', doing: 'Probably working' };
  if (hour < 20) return { id: 'climbing', doing: 'Maybe on a wall' };
  if (hour < 23) return { id: 'billiards', doing: 'Maybe at the pool hall' };
  return { id: 'map', doing: 'Probably asleep' };
}

export function guessNow(date: Date): Guess {
  const parts = Object.fromEntries(cdmxParts.formatToParts(date).map(({ type, value }) => [type, value]));
  const hour = Number(parts.hour);
  const clock = cdmxClock.format(date);
  const isWeekend = WEEKEND.has(parts.weekday ?? '');
  const isAwake = hour >= 7 && hour < 23;
  if (isWeekend && isAwake) {
    return { id: 'climbing', text: `It’s ${clock} here, a ${parts.weekday === 'Sat' ? 'Saturday' : 'Sunday'}. Your guess?` };
  }
  const { id, doing } = weekdayGuess(hour);
  return { id, text: `It’s ${clock} here. ${doing}` };
}
