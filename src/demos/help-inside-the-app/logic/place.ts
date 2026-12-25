import type { Side } from './tour';

export interface Size {
  width: number;
  height: number;
}
export interface Box extends Size {
  left: number;
  top: number;
}
export interface Spot {
  side: Side;
  left: number;
  top: number;
  arrow: number;
}

export const ARROW = 10;
const ARROW_MIDDLE = 18;
const EDGE = 8;

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(value, Math.max(low, high)));

function roomAt(side: Side, target: Box, view: Size): number {
  if (side === 'left') return target.left;
  if (side === 'right') return view.width - target.left - target.width;
  if (side === 'top') return target.top;
  return view.height - target.top - target.height;
}

export function placeTip(target: Box, tip: Size, view: Size, sides: readonly Side[], point: Box = target): Spot {
  const need = (side: Side) => (side === 'left' || side === 'right' ? tip.width : tip.height) + ARROW + EDGE;
  const spare = (side: Side) => roomAt(side, target, view) - need(side);
  const side = sides.find((entry) => spare(entry) >= 0) ?? [...sides].sort((a, b) => spare(b) - spare(a))[0]!;
  const middle = { x: point.left + point.width / 2, y: point.top + point.height / 2 };

  if (side === 'left' || side === 'right') {
    const left = side === 'left' ? target.left - ARROW - tip.width : target.left + target.width + ARROW;
    const top = clamp(middle.y - ARROW_MIDDLE, EDGE, view.height - tip.height - EDGE);
    return { side, left: clamp(left, EDGE, view.width - tip.width - EDGE), top, arrow: clamp(middle.y - top, ARROW_MIDDLE, tip.height - ARROW_MIDDLE) };
  }
  const top = side === 'top' ? target.top - ARROW - tip.height : target.top + target.height + ARROW;
  const left = clamp(middle.x - tip.width / 2, EDGE, view.width - tip.width - EDGE);
  return { side, left, top: clamp(top, EDGE, view.height - tip.height - EDGE), arrow: clamp(middle.x - left, ARROW_MIDDLE, tip.width - ARROW_MIDDLE) };
}
