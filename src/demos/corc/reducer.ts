import {
  CONFIRMED_AFTER_MS,
  CRITICAL_AT_PCT,
  DELIVERED_AFTER_MS,
  FRESH_CTX_PCT,
  MAX_LINES,
  ROTATED_BANNER_MS,
  WARN_AT_PCT,
} from './constants';
import {
  appendLine,
  applyMessage,
  holdQueuedMessages,
  releaseHeldMessages,
  settleAcks,
} from './messages';
import { bannerText, isPhaseForward, isRunning, shownStatus } from './rotation';
import type {
  DemoState,
  PaneId,
  PaneState,
  ResumeStep,
  RotationPhase,
  ScheduledEvent,
  Script,
  TimelineEvent,
} from './types';

type RotationEvent = Extract<TimelineEvent, { type: 'rotation' }>;

const START_PHASES: readonly RotationPhase[] = ['awaitingSafePoint', 'requestingHandoff'];

export function initialState(script: Script): DemoState {
  const panes = {} as Record<PaneId, PaneState>;
  for (const seed of script.panes) {
    panes[seed.id] = {
      ...seed,
      status: 'working',
      generation: 0,
      stage: 0,
      busyUntilMs: null,
      pause: null,
      phase: 'nominal',
      activeRotationId: null,
      isAskHidden: false,
      lines: seed.startLines.slice(-MAX_LINES),
      banner: null,
    };
  }
  const usage = Object.fromEntries(
    Object.entries(script.accounts).map(([name, value]) => [name, { ...value }]),
  );
  return { atMs: 0, panes, messages: [], usage, completedRotations: [], agenda: [] };
}

function withPane(state: DemoState, id: PaneId, change: Partial<PaneState>): DemoState {
  return { ...state, panes: { ...state.panes, [id]: { ...state.panes[id], ...change } } };
}

function isDropped(pane: PaneState, generation: number | undefined): boolean {
  const isStale = generation !== undefined && generation !== pane.generation;
  return isStale || (isRunning(pane) && pane.phase !== 'cutover');
}

function laterStage(pane: PaneState, stage: number | undefined): number {
  return Math.max(pane.stage, stage ?? 0);
}

function acceptsRotation(state: DemoState, pane: PaneState, event: RotationEvent): boolean {
  if (pane.provider !== 'claude') return false;
  if (isRunning(pane)) {
    return event.rotationId === pane.activeRotationId && isPhaseForward(pane.phase, event.phase);
  }
  if (state.completedRotations.includes(event.rotationId)) return false;
  if (event.fromGeneration < pane.generation) return false;
  if (event.phase === 'pending') return pane.phase !== 'pending';
  return START_PHASES.includes(event.phase);
}

function toEvent(pane: PaneId, step: ResumeStep, startMs: number): TimelineEvent {
  const { afterMs, ...rest } = step;
  const atMs = startMs + afterMs;
  return rest.type === 'message'
    ? { ...rest, atMs, from: pane, state: 'queued' }
    : { ...rest, atMs, pane };
}

function startRun(state: DemoState, pane: PaneId, atMs: number): DemoState {
  const status = shownStatus({ ...state.panes[pane], pause: null }, atMs);
  return {
    ...withPane(state, pane, { busyUntilMs: null, pause: null, status }),
    messages: holdQueuedMessages(state.messages, pane),
    agenda: state.agenda.filter((item) => item.owner !== pane),
  };
}

function cutOver(state: DemoState, event: RotationEvent): DemoState {
  const pane = state.panes[event.pane];
  const generation = pane.generation + 1;
  const resume = pane.stages?.[pane.stage]?.resume ?? [];
  const firstTurn: ResumeStep = {
    afterMs: resume[0]?.afterMs ?? 0,
    type: 'status',
    status: 'working',
  };
  const planned = [firstTurn, ...resume].map((step): ScheduledEvent => ({
    owner: pane.id,
    event: toEvent(pane.id, step, event.atMs),
  }));
  return {
    ...withPane(state, pane.id, {
      generation,
      status: 'waiting',
      ctxPct: FRESH_CTX_PCT,
      lines: [resumedLine(generation)],
    }),
    agenda: [...state.agenda, ...planned],
  };
}

export function resumedLine(generation: number): string {
  return `Resumed from handoff · session ${generation + 1}`;
}

function applyRotation(state: DemoState, event: RotationEvent): DemoState {
  const pane = state.panes[event.pane];
  if (!acceptsRotation(state, pane, event)) return state;
  const isStart = !isRunning(pane) && START_PHASES.includes(event.phase);
  const isDone = event.phase === 'rotated';
  const next = withPane(isStart ? startRun(state, pane.id, event.atMs) : state, pane.id, {
    phase: event.phase,
    activeRotationId: isDone ? null : event.rotationId,
    banner: {
      text: bannerText(event),
      untilMs: isDone ? event.atMs + ROTATED_BANNER_MS : null,
    },
  });
  switch (event.phase) {
    case 'pending':
      return withPane(next, pane.id, { isAskHidden: false });
    case 'requestingHandoff':
      return withPane(next, pane.id, { status: 'working' });
    case 'cutover':
      return cutOver(next, event);
    case 'rotated':
      return {
        ...next,
        completedRotations: [...next.completedRotations, event.rotationId],
        messages: releaseHeldMessages(next.messages, pane.id, event.atMs),
      };
    default:
      return next;
  }
}

function reduce(state: DemoState, event: TimelineEvent): DemoState {
  switch (event.type) {
    case 'line': {
      const pane = state.panes[event.pane];
      if (isDropped(pane, event.generation)) return state;
      const isBack = pane.pause !== null && event.atMs > pane.pause.dueMs;
      return withPane(state, pane.id, {
        lines: appendLine(pane, event.text),
        stage: laterStage(pane, event.stage),
        pause: isBack ? null : pane.pause,
      });
    }
    case 'status': {
      if (isDropped(state.panes[event.pane], event.generation)) return state;
      return withPane(state, event.pane, { status: event.status });
    }
    case 'ctx': {
      const pane = state.panes[event.pane];
      if (isDropped(pane, event.generation)) return state;
      return withPane(state, pane.id, {
        ctxPct: Math.min(100, Math.max(0, pane.ctxPct + event.delta)),
      });
    }
    case 'usage': {
      const { account, fiveHourPct, weekPct, resetMin } = event;
      return {
        ...state,
        usage: { ...state.usage, [account]: { fiveHourPct, weekPct, resetMin } },
      };
    }
    case 'message': {
      const sender = state.panes[event.from];
      const isKnown = state.messages.some((m) => m.id === event.id);
      if (!isKnown && event.generation !== undefined && isDropped(sender, event.generation)) {
        return state;
      }
      const sent = withPane(state, sender.id, { stage: laterStage(sender, event.stage) });
      return applyMessage(sent, event);
    }
    case 'rotation':
      return applyRotation(state, event);
    case 'later':
      if (state.panes[event.pane].phase !== 'pending') return state;
      return withPane(state, event.pane, { isAskHidden: true });
    default: {
      const unhandled: never = event;
      void unhandled;
      return state;
    }
  }
}

function nextDueMs(state: DemoState): number | null {
  const times = [
    ...state.agenda.map((item) => item.event.atMs),
    ...state.messages.flatMap((m) => (m.ackDueMs === null ? [] : [m.ackDueMs])),
  ];
  return times.length === 0 ? null : Math.min(...times);
}

function follow(event: TimelineEvent): ScheduledEvent[] {
  if (event.type !== 'message' || event.state !== 'queued') return [];
  const at = (ms: number, state: 'delivered' | 'acknowledged'): ScheduledEvent => ({
    owner: null,
    event: { ...event, atMs: event.atMs + ms, state },
  });
  return [at(DELIVERED_AFTER_MS, 'delivered'), at(CONFIRMED_AFTER_MS, 'acknowledged')];
}

function runDue(state: DemoState, dueMs: number): DemoState {
  const isDue = ({ event }: ScheduledEvent) => event.atMs <= dueMs;
  const due = state.agenda.filter(isDue).map((item) => item.event);
  const rest = {
    ...state,
    agenda: [...state.agenda.filter((item) => !isDue(item)), ...due.flatMap(follow)],
  };
  return due.reduce(reduce, settleAcks(rest, dueMs));
}

export function advance(state: DemoState, tMs: number): DemoState {
  let next = state;
  for (let due = nextDueMs(next); due !== null && due <= tMs; due = nextDueMs(next)) {
    next = runDue(next, due);
  }
  return next;
}

export function applyEvent(state: DemoState, event: TimelineEvent): DemoState {
  return reduce(advance(state, event.atMs), event);
}

function fold(script: Script, injected: TimelineEvent[], tMs: number): DemoState {
  return [...script.events, ...injected]
    .filter((event) => event.atMs <= tMs)
    .sort((x, y) => x.atMs - y.atMs)
    .reduce(applyEvent, initialState(script));
}

export function stateAt(script: Script, injected: TimelineEvent[], tMs: number): DemoState {
  return { ...advance(fold(script, injected, tMs), tMs), atMs: tMs };
}

export function restAt(script: Script, injected: TimelineEvent[]): number {
  let state = fold(script, injected, Infinity);
  let lastMs = Math.max(0, ...[...script.events, ...injected].map((event) => event.atMs));
  for (let due = nextDueMs(state); due !== null; due = nextDueMs(state)) {
    state = runDue(state, due);
    lastMs = Math.max(lastMs, due);
  }
  const ends = Object.values(state.panes).flatMap(({ banner, busyUntilMs }) => [
    banner?.untilMs ?? 0,
    busyUntilMs ?? 0,
  ]);
  return Math.max(lastMs, ...ends);
}

export function usageTint(pct: number): 'normal' | 'warning' | 'critical' {
  if (pct >= CRITICAL_AT_PCT) return 'critical';
  if (pct >= WARN_AT_PCT) return 'warning';
  return 'normal';
}

export function visibleBanner(pane: PaneState, atMs: number): string | null {
  if (!pane.banner) return null;
  if (pane.banner.untilMs !== null && atMs >= pane.banner.untilMs) return null;
  return pane.banner.text;
}
