import { pickRotationTarget, planManualRotation, withoutApprovals } from './rotation';
import { restAt, stateAt } from './reducer';
import type { DemoState, PaneId, Script, TimelineEvent } from './types';

export interface PlayerDeps {
  script: Script;
  now: () => number;
  schedule: (cb: () => void) => () => void;
  reducedMotion: boolean;
}

export type PlayerStatus = 'playing' | 'paused' | 'ended';

export interface Player {
  getState(): DemoState;
  positionMs(): number;
  endMs(): number;
  status(): PlayerStatus;
  play(): void;
  pause(): void;
  replay(): void;
  triggerRotation(pane?: PaneId): 'started' | 'ignored';
  askLater(pane: PaneId): void;
  waitForVisitor(): void;
  setHidden(hidden: boolean): void;
  subscribe(fn: (state: DemoState) => void): () => void;
  destroy(): void;
}

export function createPlayer(deps: PlayerDeps): Player {
  const { script, now, schedule, reducedMotion } = deps;

  let story = script;
  let isVisitorAsked = false;
  let injected: TimelineEvent[] = [];
  let serial = 1;
  let playing = false;
  let ended = false;
  let hidden = false;
  let resumeOnShow = false;
  let destroyed = false;
  let base = 0;
  let startedAt = 0;
  let cancelFrame: (() => void) | null = null;
  const subscribers = new Set<(state: DemoState) => void>();

  const endFor = (events: TimelineEvent[]): number =>
    Math.max(story.durationMs, restAt(story, events));
  let end = endFor([]);
  const endMs = (): number => end;

  const positionMs = (): number => {
    if (ended) return endMs();
    if (!playing) return base;
    return Math.min(base + (now() - startedAt), endMs());
  };

  const getState = (): DemoState => stateAt(story, injected, positionMs());

  const notify = (): void => {
    if (destroyed || subscribers.size === 0) return;
    const state = getState();
    for (const fn of [...subscribers]) {
      if (destroyed) return;
      fn(state);
    }
  };

  const stopFrame = (): void => {
    cancelFrame?.();
    cancelFrame = null;
  };

  const requestFrame = (): void => {
    if (cancelFrame || destroyed) return;
    cancelFrame = schedule(onFrame);
  };

  const settle = (): boolean => {
    if (!playing || base + (now() - startedAt) < endMs()) return false;
    base = endMs();
    playing = false;
    ended = true;
    stopFrame();
    return true;
  };

  let lastNotifiedMs = -1;
  function onFrame(): void {
    cancelFrame = null;
    if (!playing || destroyed) return;
    if (settle()) {
      lastNotifiedMs = endMs();
      notify();
      return;
    }
    const pos = positionMs();
    const whole = Math.floor(pos);
    if (whole !== lastNotifiedMs) {
      lastNotifiedMs = whole;
      notify();
    }
    if (playing && !destroyed) requestFrame();
  }

  const startClock = (from: number = positionMs()): void => {
    base = from;
    startedAt = now();
    playing = true;
    ended = false;
    stopFrame();
    requestFrame();
  };

  const freeze = (): void => {
    base = positionMs();
    playing = false;
    stopFrame();
  };

  if (reducedMotion) {
    ended = true;
    base = endMs();
  } else {
    startClock();
  }

  return {
    getState,
    positionMs,
    endMs,
    status: () => (ended ? 'ended' : playing ? 'playing' : 'paused'),
    play() {
      if (destroyed) return;
      if (settle()) notify();
      if (playing || ended) return;
      if (hidden) {
        resumeOnShow = true;
        return;
      }
      startClock();
      notify();
    },
    pause() {
      if (destroyed) return;
      resumeOnShow = false;
      const justEnded = settle();
      if (!playing && !justEnded) return;
      if (playing) freeze();
      notify();
    },
    replay() {
      if (destroyed) return;
      injected = [];
      if (isVisitorAsked) story = withoutApprovals(script, 0);
      end = endFor(injected);
      serial = 1;
      ended = false;
      resumeOnShow = false;
      lastNotifiedMs = -1;
      if (hidden) {
        base = 0;
        playing = false;
        stopFrame();
        resumeOnShow = true;
      } else {
        startClock(0);
      }
      notify();
    },
    triggerRotation(pane) {
      if (destroyed) return 'ignored';
      if (settle()) notify();
      const pos = positionMs();
      const state = stateAt(story, injected, pos);
      const target = pane ?? pickRotationTarget(state);
      if (target === null) return 'ignored';
      const events = planManualRotation(state, target, pos, serial);
      if (events.length === 0) return 'ignored';
      if (ended) {
        ended = false;
        base = pos;
      } else if (playing) {
        base = pos;
        startedAt = now();
      }
      injected = [...injected, ...events];
      end = endFor(injected);
      serial += 1;
      if (!playing) {
        if (hidden) resumeOnShow = true;
        else startClock();
      }
      notify();
      return 'started';
    },
    askLater(pane) {
      if (destroyed) return;
      if (settle()) notify();
      injected = [...injected, { atMs: positionMs(), type: 'later', pane }];
      notify();
    },
    waitForVisitor() {
      if (destroyed || isVisitorAsked) return;
      if (settle()) notify();
      isVisitorAsked = true;
      story = withoutApprovals(script, positionMs());
      end = endFor(injected);
    },
    setHidden(next) {
      if (destroyed || next === hidden) return;
      if (settle()) notify();
      hidden = next;
      if (next) {
        if (playing) {
          freeze();
          resumeOnShow = true;
        }
        return;
      }
      if (resumeOnShow) {
        resumeOnShow = false;
        startClock();
        notify();
      }
    },
    subscribe(fn) {
      subscribers.add(fn);
      return () => {
        subscribers.delete(fn);
      };
    },
    destroy() {
      destroyed = true;
      playing = false;
      stopFrame();
      subscribers.clear();
    },
  };
}
