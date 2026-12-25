import { useId } from 'preact/hooks';
import { bandOf, type Result } from './score';

export type RingSize = 'list' | 'drawer' | 'size' | 'card';
export type RingState = { kind: 'score'; score: number } | { kind: 'loading' } | { kind: 'saving'; score: number } | { kind: 'none'; reason: string };

const SIZES = { list: 32, drawer: 44, size: 28, card: 48 };
const PALETTE = {
  Strong: { start: '#a9e079', end: '#5c9432', track: '#a9e0791f', ink: '#416923', bar: '#a9e079, #5c9432' },
  Fair: { start: '#fcd34d', end: '#d97706', track: '#f59e0b14', ink: '#92400e', bar: '#fbbf24, #f59e0b' },
  'Needs Work': { start: '#fca5a5', end: '#dc2626', track: '#ef444414', ink: '#b91c1c', bar: '#f87171, #ef4444' },
};

export const paletteOf = (score: number) => PALETTE[bandOf(score).label];

export const ringOf = (result: Result, isSaving: boolean): RingState => {
  if (!result.isScored) return { kind: 'none', reason: result.reason === 'inactive' ? 'Inactive' : 'Not inventory' };
  return isSaving ? { kind: 'saving', score: result.score } : { kind: 'score', score: result.score };
};

export function ringLabel(state: RingState): string {
  if (state.kind === 'loading') return 'Health score loading';
  if (state.kind === 'saving') return 'Health score updating';
  if (state.kind === 'none') return `No health score: ${state.reason.toLowerCase()}`;
  return `Health score ${state.score} of 100, ${bandOf(state.score).label}`;
}

interface RingProps {
  state: RingState;
  size: RingSize;
  isLabelled?: boolean;
}

export function Ring({ state, size, isLabelled = true }: RingProps) {
  const id = useId();
  const space = SIZES[size];
  const box = state.kind === 'saving' ? (size === 'list' ? 26 : 36) : space;
  const line = box * (box >= 44 ? 0.09 : box >= 36 ? 0.085 : 0.08);
  const radius = box / 2 - line;
  const around = 2 * Math.PI * radius;
  const score = state.kind === 'score' ? state.score : 0;
  const palette = paletteOf(score);
  const circle = { cx: box / 2, cy: box / 2, r: radius, 'stroke-width': line };
  return (
    <span
      class={`chs-ring chs-ring--${size} is-${state.kind}`}
      style={{ width: space, height: space, fontSize: space * 0.3 }}
      data-score={state.kind === 'score' ? score : undefined}
      role={isLabelled ? 'img' : undefined}
      aria-label={isLabelled ? ringLabel(state) : undefined}
      aria-hidden={isLabelled ? undefined : true}
    >
      {state.kind !== 'none' && (
        <svg viewBox={`0 0 ${box} ${box}`} width={box} height={box} fill="none" aria-hidden="true">
          <circle {...circle} class="chs-ring__track" stroke={state.kind === 'score' ? palette.track : state.kind === 'saving' ? '#f1f5f9' : '#e2e8f0'} />
          {state.kind === 'score' && (
            <>
              <defs>
                <linearGradient id={id} x1="100%" y1="0%" x2="0%" y2="100%">
                  <stop stop-color={palette.start} />
                  <stop offset="1" stop-color={palette.end} />
                </linearGradient>
              </defs>
              <circle {...circle} r={radius - line / 2} stroke="#e2e8f0" stroke-width="1" opacity=".35" />
              <circle
                {...circle}
                class="chs-ring__fill"
                stroke={`url(#${id})`}
                stroke-linecap="round"
                stroke-dasharray={`${around} ${around}`}
                transform={`rotate(-90 ${box / 2} ${box / 2})`}
                opacity={score ? 1 : 0}
                style={{ strokeDashoffset: `${around * (1 - score / 100)}px`, '--chs-around': `${around}px` }}
              />
            </>
          )}
          {state.kind === 'saving' && (
            <circle {...circle} class="chs-ring__spin" pathLength="100" stroke-dasharray="100" />
          )}
        </svg>
      )}
      {state.kind === 'score' && <span class="chs-ring__number" style={{ color: palette.ink }}>{score}</span>}
    </span>
  );
}
