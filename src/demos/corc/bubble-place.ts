import type { Box, Place } from './desktop';

export interface Edges {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Arrangement {
  side: 'left' | 'right';
  grows: 'up' | 'down';
}

interface Size {
  width: number;
  height: number;
}

const HEAD_CLEAR = { left: 311 / 1664, right: 284 / 1664 };
const GAP_PX = 8;
const GAP_KEPT = 0.5;
const MOUTH_LINE = 0.53;

function overlap(side: Arrangement['side'], frogWidth: number): number {
  const clear = HEAD_CLEAR[side] * frogWidth;
  return Math.round(clear - GAP_KEPT * (GAP_PX + clear));
}

function sideRoom(side: Arrangement['side'], frog: Box, room: Edges): number {
  const reach = overlap(side, frog.width);
  return side === 'left' ? frog.x + reach - room.left : room.right - (frog.x + frog.width - reach);
}

export function bubbleWidth(frog: Box, wanted: number, room: Edges): number {
  const most = Math.max(sideRoom('left', frog, room), sideRoom('right', frog, room));
  return Math.min(wanted, Math.floor(most));
}

function choose<T extends string>(want: number, rooms: Record<T, number>, order: T[], current?: T): T {
  const candidates = current ? [current, ...order] : order;
  const fitting = candidates.find((each) => rooms[each] >= want);
  return fitting ?? order.reduce((best, each) => (rooms[each] > rooms[best] ? each : best));
}

export function placeBubble(
  frog: Box,
  bubble: Size,
  room: Edges,
  current: Arrangement | null,
): Arrangement & Place {
  const mouth = frog.y + frog.height - Math.round(frog.height * MOUTH_LINE);
  const side = choose(
    bubble.width,
    { left: sideRoom('left', frog, room), right: sideRoom('right', frog, room) },
    ['left', 'right'],
    current?.side,
  );
  const grows = choose(
    bubble.height,
    { up: mouth - room.top, down: room.bottom - Math.max(frog.y, room.top) },
    ['up', 'down'],
    current?.grows,
  );
  const reach = overlap(side, frog.width);
  const x = side === 'left' ? frog.x + reach - bubble.width : frog.x + frog.width - reach;
  const y = grows === 'up' ? mouth - bubble.height : frog.y;
  return { side, grows, x, y: Math.max(room.top, Math.min(y, room.bottom - bubble.height)) };
}
