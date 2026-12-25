import { ROTATE_AT_PCT } from './constants';
import type {
  DemoState,
  PaneId,
  PaneState,
  PaneStatus,
  RotationPhase,
  Script,
  TimelineEvent,
} from './types';

export type RunPhase = Exclude<RotationPhase, 'nominal' | 'pending'>;

export const ROTATION_OFFSETS_MS: Record<RunPhase, number> = {
  awaitingSafePoint: 0,
  requestingHandoff: 800,
  spinningUp: 2800,
  seeding: 4300,
  cutover: 5800,
  rotated: 6600,
};

export const PHASE_ORDER: readonly RotationPhase[] = [
  'nominal',
  'pending',
  'awaitingSafePoint',
  'requestingHandoff',
  'spinningUp',
  'seeding',
  'cutover',
  'rotated',
];

export const RUNNING_PHASES: readonly RotationPhase[] = [
  'awaitingSafePoint',
  'requestingHandoff',
  'spinningUp',
  'seeding',
  'cutover',
];

const STARTABLE_PHASES: readonly RotationPhase[] = ['nominal', 'rotated', 'pending'];

export const HELD_REASON = 'rotation in progress';

const PHASE_BANNERS: Record<Exclude<RotationPhase, 'nominal'>, string> = {
  pending: `Context ${ROTATE_AT_PCT}% full. Rotate it to a fresh session now?`,
  awaitingSafePoint: 'Approved. Rotating when the agent pauses.',
  requestingHandoff: 'Writing a handoff…',
  spinningUp: 'Starting a fresh session…',
  seeding: 'Fresh session is reading the handoff…',
  cutover: 'Switching to the fresh session…',
  rotated: 'Rotated.',
};
const VISITOR_START_BANNER = 'Rotating when the agent pauses.';

export function bannerText(event: Extract<TimelineEvent, { type: 'rotation' }>): string {
  if (event.phase === 'awaitingSafePoint' && event.byVisitor) return VISITOR_START_BANNER;
  return PHASE_BANNERS[event.phase];
}

const RUN_PHASE_LIST = Object.keys(ROTATION_OFFSETS_MS) as RunPhase[];

export function isRunning(pane: PaneState): boolean {
  return RUNNING_PHASES.includes(pane.phase);
}

export function shownStatus(pane: PaneState, atMs: number): PaneStatus {
  const { busyUntilMs, pause } = pane;
  const isBusy = busyUntilMs !== null && atMs < busyUntilMs;
  const status = pane.status === 'idle' && isBusy ? 'working' : pane.status;
  const isPaused = pause !== null && atMs >= pause.fromMs && atMs < pause.untilMs;
  return status === 'working' && isPaused ? 'waiting' : status;
}

export function canStartRotation(pane: PaneState): boolean {
  return pane.provider === 'claude' && STARTABLE_PHASES.includes(pane.phase);
}

export function isPhaseForward(from: RotationPhase, to: RotationPhase): boolean {
  return PHASE_ORDER.indexOf(to) > PHASE_ORDER.indexOf(from);
}

export function pickRotationTarget(state: DemoState): PaneId | null {
  const claude = Object.values(state.panes).filter((pane) => pane.provider === 'claude');
  if (claude.some(isRunning)) return null;
  const eligible = claude
    .filter(canStartRotation)
    .sort((x, y) => y.ctxPct - x.ctxPct || x.id.localeCompare(y.id));
  return eligible[0]?.id ?? null;
}

export function planManualRotation(
  state: DemoState,
  pane: PaneId,
  atMs: number,
  serial: number,
): TimelineEvent[] {
  const target = state.panes[pane];
  if (!canStartRotation(target)) return [];
  const isIdle = shownStatus(target, atMs) === 'idle';
  const phases = isIdle ? RUN_PHASE_LIST.slice(1) : RUN_PHASE_LIST;
  const startMs = atMs - ROTATION_OFFSETS_MS[phases[0]!];
  return phases.map((phase) => ({
    atMs: startMs + ROTATION_OFFSETS_MS[phase],
    type: 'rotation' as const,
    pane,
    rotationId: `manual-${serial}`,
    fromGeneration: target.generation,
    phase,
    byVisitor: true,
  }));
}

export function withoutApprovals(script: Script, atMs: number): Script {
  const approved = new Set(
    script.events.flatMap((event) =>
      event.type === 'rotation' && event.phase !== 'pending' && event.atMs <= atMs
        ? [event.rotationId]
        : [],
    ),
  );
  const events = script.events.filter(
    (event) =>
      event.type !== 'rotation' || event.phase === 'pending' || approved.has(event.rotationId),
  );
  return { ...script, events };
}
