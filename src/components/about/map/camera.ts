export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Rect extends Point, Size {}

export type Bounds = readonly [number, number, number, number];

export const project = (lon: number, lat: number): Point => ({
  x: (lon + 180) / 360,
  y: (1 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / Math.PI) / 2,
});

export const inFrame = (share: Rect, frame: Size): Rect => ({
  x: share.x * frame.width,
  y: share.y * frame.height,
  width: share.width * frame.width,
  height: share.height * frame.height,
});

export interface Camera {
  scale: number;
  dx: number;
  dy: number;
}

export function fit([west, south, east, north]: Bounds, box: Rect): Camera {
  const topLeft = project(west, north);
  const bottomRight = project(east, south);
  const [width, height] = [bottomRight.x - topLeft.x, bottomRight.y - topLeft.y];
  const scale = Math.min(box.width / width, box.height / height);
  return {
    scale,
    dx: box.x + (box.width - width * scale) / 2 - topLeft.x * scale,
    dy: box.y + (box.height - height * scale) / 2 - topLeft.y * scale,
  };
}

export const toScreen = ({ scale, dx, dy }: Camera, { x, y }: Point): Point => ({ x: x * scale + dx, y: y * scale + dy });
export const toWorld = ({ scale, dx, dy }: Camera, { x, y }: Point): Point => ({ x: (x - dx) / scale, y: (y - dy) / scale });

export function arc(from: Point, to: Point, bow = 0.18): [Point, Point, Point] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  return [from, { x: (from.x + to.x) / 2 + dy * bow, y: (from.y + to.y) / 2 - dx * bow }, to];
}

export function pick(pins: readonly Point[], tap: Point, reach: number, current: number): number | null {
  const far = (i: number) => Math.hypot(pins[i]!.x - tap.x, pins[i]!.y - tap.y);
  const nearest = pins.reduce<number | null>((best, _, i) => (far(i) <= reach && (best === null || far(i) < far(best)) ? i : best), null);
  if (nearest === null) return null;
  const { x, y } = pins[nearest]!;
  const sharing = pins.flatMap((pin, i) => (pin.x === x && pin.y === y ? [i] : []));
  return sharing[(sharing.indexOf(current) + 1) % sharing.length]!;
}

export const step = (index: number, by: number, count: number) => (((index + by) % count) + count) % count;

export function isInView(top: number, bottom: number, from: number, to: number): boolean {
  const seen = Math.min(bottom, to) - Math.max(top, from);
  return seen >= Math.min(bottom - top, to - from) / 2;
}

const SWIPE_PX = 40;
export function swipe(dx: number, dy: number): -1 | 0 | 1 {
  if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return 0;
  return dx < 0 ? 1 : -1;
}
