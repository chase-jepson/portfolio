export interface Place {
  x: number;
  y: number;
}

export interface Box extends Place {
  width: number;
  height: number;
}

export interface Bounds {
  width: number;
  height: number;
  top: number;
  bottom: number;
  frog: { width: number; height: number };
}

export interface DesktopState {
  isMinimized: boolean;
  frog: Place | null;
  hasTouched: boolean;
}

export type DesktopEvent =
  | { type: 'minimize' }
  | { type: 'restore' }
  | { type: 'moveFrog'; x: number; y: number }
  | { type: 'touchFrog' }
  | { type: 'resize'; width: number; height: number };

export const INITIAL_DESKTOP: DesktopState = { isMinimized: false, frog: null, hasTouched: false };

const FLOATING_MARGIN_PX = 24;

function clampFrog({ x, y }: Place, { width, height, top, bottom, frog }: Bounds): Place {
  const clamp = (value: number, low: number, high: number): number =>
    Math.max(low, Math.min(Math.round(value), high));
  return { x: clamp(x, 0, width - frog.width), y: clamp(y, top, height - bottom - frog.height) };
}

export function defaultFrogPlace(bounds: Bounds): Place {
  const { width, height, bottom, frog } = bounds;
  const x = width - frog.width - FLOATING_MARGIN_PX;
  return clampFrog({ x, y: height - bottom - frog.height - FLOATING_MARGIN_PX }, bounds);
}

export function desktopReducer(s: DesktopState, e: DesktopEvent, bounds: Bounds): DesktopState {
  switch (e.type) {
    case 'minimize':
      return { ...s, isMinimized: true, hasTouched: true };
    case 'restore':
      return { ...s, isMinimized: false, hasTouched: true };
    case 'moveFrog':
      return { ...s, frog: s.isMinimized ? clampFrog(e, bounds) : s.frog, hasTouched: true };
    case 'touchFrog':
      return { ...s, hasTouched: true };
    case 'resize': {
      const { width, height } = e;
      return { ...s, frog: s.frog && clampFrog(s.frog, { ...bounds, width, height }) };
    }
  }
}

const FRAME_COUNT = 24;
const FADE_FROM = 0.82;
const mix = (from: number, to: number, share: number): number => from + (to - from) * share;
const easeIn = (t: number): number => t * t * t;
const easeOut = (t: number): number => 1 - (1 - t) ** 3;
const easeInOut = (t: number): number => t * t * (3 - 2 * t);

export function minimizeFrames(from: Box, to: Box): Keyframe[] {
  return Array.from({ length: FRAME_COUNT + 1 }, (_, index) => {
    const t = index / FRAME_COUNT;
    const width = mix(from.width, to.width, easeInOut(t));
    const center = mix(from.x + from.width / 2, to.x + to.width / 2, easeInOut(t));
    const top = mix(from.y, to.y, easeIn(t));
    const lower = mix(from.y + from.height, to.y + to.height, easeOut(t));
    const move = `translate(${center - width / 2 - from.x}px, ${top - from.y}px)`;
    return {
      transform: `${move} scale(${width / from.width}, ${(lower - top) / from.height})`,
      opacity: t < FADE_FROM ? 1 : (1 - t) / (1 - FADE_FROM),
    };
  });
}
