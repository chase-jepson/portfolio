import { DECISIONS, FIRST_DAY, LAST_DAY, OUTAGE_DAY, STEPS, STOCK_DAY, WAVES, type DecisionId } from './data';
import { REAL_CALLS, type Calls } from './story';

export type Mode = 'poster' | 'opening' | 'playing' | 'paused' | 'deciding' | 'closing' | 'done';

export interface RunState {
  mode: Mode;
  day: number;
  progress: number;
  decision: DecisionId | null;
  picked: string | null;
  isRevealed: boolean;
  settled: readonly DecisionId[];
  isCalm: boolean;
}

export type Action =
  | { type: 'start' | 'pause' | 'resume' | 'step' | 'reveal' | 'goOn' | 'skip' }
  | { type: 'tick'; ms: number }
  | { type: 'scrub'; day: number }
  | { type: 'pick'; id: string };

export const YEAR_FIRST_DAY = WAVES[0].from;
export const YEAR_LAST_DAY = WAVES[2].to;

export const START_DAY = OUTAGE_DAY - 11;
const OPEN_MS = 1000;
const CLOSE_MS = 2600;
const CLOSE_REST = 0.35;
const DAYS_PER_SECOND = { preview: 7.5, rollout: 6.1, nextMorning: 0.7 };

export const INITIAL: RunState = {
  mode: 'poster',
  day: YEAR_LAST_DAY,
  progress: 0,
  decision: null,
  picked: null,
  isRevealed: false,
  settled: [],
  isCalm: false,
};

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
export const mix = (from: number, to: number, part: number) => from + (to - from) * part;
export const ease = (part: number) =>
  part < 0.5 ? 4 * part ** 3 : 1 - (-2 * part + 2) ** 3 / 2;

function speedAt(day: number): number {
  if (day < 0) return DAYS_PER_SECOND.preview;
  if (day >= OUTAGE_DAY && day < STOCK_DAY) return DAYS_PER_SECOND.nextMorning;
  return DAYS_PER_SECOND.rollout;
}

function goTo(state: RunState, day: number, mode: 'playing' | 'paused'): RunState {
  const open = DECISIONS.find((decision) => !state.settled.includes(decision.id) && decision.day <= day);
  if (!open) return { ...state, mode, day: clamp(day, FIRST_DAY, LAST_DAY) };
  return { ...state, mode: 'deciding', day: open.day, decision: open.id, picked: null, isRevealed: false };
}

const done = (state: RunState): RunState => ({ ...state, mode: 'done', day: YEAR_LAST_DAY, decision: null });

function tick(state: RunState, ms: number): RunState {
  switch (state.mode) {
    case 'opening': {
      const progress = state.progress + ms / OPEN_MS;
      return progress < 1 ? { ...state, progress } : { ...state, mode: 'playing', day: START_DAY };
    }
    case 'playing': {
      if (state.day >= LAST_DAY) return { ...state, mode: 'closing', progress: 0 };
      return goTo(state, state.day + (speedAt(state.day) * ms) / 1000, 'playing');
    }
    case 'closing': {
      const progress = state.progress + ms / CLOSE_MS;
      return progress < 1 ? { ...state, progress } : done(state);
    }
    default:
      return state;
  }
}

function step(state: RunState): RunState {
  const isWholeYear = state.mode === 'poster' || state.mode === 'done';
  const from = isWholeYear ? { ...state, settled: [], day: START_DAY } : state;
  const next = STEPS.find((day) => day > from.day);
  return next === undefined ? done(state) : goTo(from, next, 'paused');
}

function decide(state: RunState, action: Action): RunState {
  const options = DECISIONS.find(({ id }) => id === state.decision)?.options ?? [];
  switch (action.type) {
    case 'pick': {
      const option = options.find(({ id }) => id === action.id);
      if (!option) return state;
      if (option.id === state.picked && !state.isRevealed) return { ...state, picked: null };
      return { ...state, picked: option.id, isRevealed: state.isRevealed || option.isReal };
    }
    case 'reveal':
      return state.picked ? { ...state, isRevealed: true } : state;
    case 'goOn':
      if (!state.isRevealed || !state.decision) return state;
      return {
        ...state,
        mode: state.isCalm ? 'paused' : 'playing',
        settled: [...state.settled, state.decision],
        decision: null,
      };
    default:
      return state;
  }
}

export function reduce(state: RunState, action: Action): RunState {
  switch (action.type) {
    case 'tick':
      return tick(state, action.ms);
    case 'start':
      return { ...INITIAL, isCalm: state.isCalm, mode: 'opening' };
    case 'step':
      return step(state);
    case 'pause':
      if (state.mode === 'opening') return { ...state, mode: 'paused', day: START_DAY };
      return state.mode === 'playing' ? { ...state, mode: 'paused' } : state;
    case 'resume':
      return state.mode === 'paused' ? { ...state, mode: 'playing' } : state;
    case 'skip':
      if (state.isCalm || state.mode === 'opening' || state.mode === 'poster') return done(state);
      return { ...state, mode: 'closing', progress: CLOSE_REST, decision: null };
    case 'scrub': {
      const isMovable = state.mode === 'playing' || state.mode === 'paused';
      return isMovable ? goTo(state, action.day, 'paused') : state;
    }
    default:
      return decide(state, action);
  }
}

export function frameOf({ mode, day, progress }: RunState): { day: number; zoom: number } {
  switch (mode) {
    case 'poster':
    case 'done':
      return { day: YEAR_LAST_DAY, zoom: 0 };
    case 'opening': {
      const part = ease(progress);
      return { day: mix(YEAR_LAST_DAY, START_DAY, part), zoom: part };
    }
    case 'closing': {
      const part = ease(clamp((progress - CLOSE_REST) / (1 - CLOSE_REST), 0, 1));
      return { day: mix(day, YEAR_LAST_DAY, part), zoom: 1 - part };
    }
    default:
      return { day, zoom: 1 };
  }
}

export function chartCalls({ mode, settled, decision, picked, isRevealed }: RunState): Calls {
  const isRun = mode === 'playing' || mode === 'paused' || mode === 'deciding';
  if (!isRun) return REAL_CALLS;
  const callFor = (id: DecisionId) => {
    if (settled.includes(id)) return REAL_CALLS[id];
    if (decision !== id) return null;
    return isRevealed ? REAL_CALLS[id] : picked;
  };
  return { outage: callFor('outage'), stock: callFor('stock') };
}
