import {
  CAPTIONS,
  DECISIONS,
  OUTAGE_DAY,
  PHASES,
  POINTS,
  type Basis,
  type DecisionId,
  type Phase,
  type Point,
} from './data';

const DAY_MS = 86_400_000;
const DAY_ZERO = Date.UTC(2025, 8, 16);

export type Calls = Readonly<Record<DecisionId, string | null>>;

export type PhaseStatus = 'waiting' | 'preview' | 'live' | 'stale' | 'unsure';

const dateOf = (day: number): Date => new Date(DAY_ZERO + Math.floor(day) * DAY_MS);
export const dayOf = (date: string): number => (Date.parse(date) - DAY_ZERO) / DAY_MS;

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...options });
  return (day: number): string => formatter.format(dateOf(day));
};
export const longDate = format({ weekday: 'long', month: 'long', day: 'numeric' });
export const shortDate = format({ weekday: 'short', month: 'short', day: 'numeric' });
export const monthName = format({ month: 'short' });
const monthAndYear = format({ month: 'long', year: 'numeric' });
const fullDate = format({ month: 'long', day: 'numeric', year: 'numeric' });

export function phaseAt(phase: Phase, day: number, calls: Calls): { status: PhaseStatus; day: number } {
  const wasMoved = phase.plannedDay !== phase.liveDay;
  const isAfterOutage = day >= OUTAGE_DAY;
  if (wasMoved && isAfterOutage && calls.outage === 'go') return { status: 'stale', day: phase.plannedDay };
  if (wasMoved && isAfterOutage && calls.outage === 'wait') return { status: 'unsure', day: phase.plannedDay };
  const isMoved = wasMoved && isAfterOutage && calls.outage !== null;
  const dueDay = isMoved ? phase.liveDay : phase.plannedDay;
  if (day < phase.previewDay) return { status: 'waiting', day: dueDay };
  return { status: day >= dueDay ? 'live' : 'preview', day: dueDay };
}

export const phasesLive = (day: number): string =>
  `${PHASES.filter(({ liveDay }) => liveDay <= day).length} of ${PHASES.length} phases live`;

export const measuredAt = (day: number): Point =>
  POINTS.findLast(({ date }) => dayOf(date) <= day) ?? POINTS[0]!;

export function drawnShare(day: number): number {
  const next = POINTS.findIndex(({ date }) => dayOf(date) >= day);
  if (next === 0) return POINTS[0]!.stores;
  if (next === -1) return POINTS.at(-1)!.stores;
  const [a, b] = [POINTS[next - 1]!, POINTS[next]!];
  const part = (day - dayOf(a.date)) / (dayOf(b.date) - dayOf(a.date));
  return a.stores + (b.stores - a.stores) * part;
}

export const captionAt = (day: number) => CAPTIONS.findLast((caption) => caption.day <= day) ?? CAPTIONS[0]!;

export function pointDate({ date }: Point): string {
  const day = dayOf(date);
  const isMonthEnd = dateOf(day + 1).getUTCDate() === 1;
  return isMonthEnd ? `End of ${monthAndYear(day)}` : fullDate(day);
}

export const BASIS_NOTE: Readonly<Record<Basis, string>> = {
  measured: '',
  estimate: ', an estimate',
  update: ', from my own update at the time',
};
export const pointAnswer = (point: Point): string =>
  `${pointDate(point)}: ${point.stores}%${BASIS_NOTE[point.basis]}`;

export const REAL_CALLS = Object.fromEntries(
  DECISIONS.map(({ id, options }) => [id, options.find(({ isReal }) => isReal)!.id]),
) as Readonly<Record<DecisionId, string>>;
