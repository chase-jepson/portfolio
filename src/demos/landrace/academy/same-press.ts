export const SAME_PRESS_MS = 500;
const SAME_PRESS_PX = 40;

export interface Press {
  at: number;
  x: number;
  y: number;
}

export const isSamePress = (first: Press | null, second: Press): boolean =>
  first !== null &&
  second.at - first.at < SAME_PRESS_MS &&
  Math.hypot(second.x - first.x, second.y - first.y) < SAME_PRESS_PX;
