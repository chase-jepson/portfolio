export interface Vec {
  x: number;
  y: number;
}

export interface Ball extends Vec {
  vx: number;
  vy: number;
  pocket: number | null;
}

export interface Table {
  balls: readonly [Ball, Ball];
  nearest: number;
  touched: boolean;
}

export const TABLE = { width: 1000, height: 500 } as const;
export const R = 16;
export const POCKET_REACH = 34;

export const POCKETS: readonly Vec[] = [
  { x: -6, y: -6 },
  { x: TABLE.width / 2, y: -10 },
  { x: TABLE.width + 6, y: -6 },
  { x: -6, y: TABLE.height + 6 },
  { x: TABLE.width / 2, y: TABLE.height + 10 },
  { x: TABLE.width + 6, y: TABLE.height + 6 },
];

export const MAX_SPEED = 1500;
const FRICTION = 150;
const DRAG = 0.12;
const CUSHION = 0.78;
const CUSHION_SLIDE = 0.96;
const BALL_BOUNCE = 0.96;
const STOP_SPEED = 4;
const CORNER_MOUTH = 3.6 * R;
const SIDE_MOUTH = 2 * R;
const MAX_STEP = R / 4;
export const FRAME = 1 / 120;

const ball = (x: number, y: number): Ball => ({ x, y, vx: 0, vy: 0, pocket: null });

export function rack(white: Vec, red: Vec): Table {
  return { balls: [ball(white.x, white.y), ball(red.x, red.y)], nearest: Infinity, touched: false };
}

const length = (v: Vec) => Math.hypot(v.x, v.y);
const speedOf = (b: Ball) => Math.hypot(b.vx, b.vy);
const onTable = (b: Ball) => b.pocket === null;

export function shoot(table: Table, angle: number, power: number): Table {
  const [white, red] = table.balls;
  const speed = Math.max(0, Math.min(1, power)) * MAX_SPEED;
  return {
    balls: [{ ...white, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed }, { ...red }],
    nearest: Infinity,
    touched: false,
  };
}

export const isMoving = (table: Table) => table.balls.some((b) => onTable(b) && speedOf(b) > 0);

function slowDown(b: Ball, dt: number): Ball {
  const speed = speedOf(b);
  if (speed === 0) return b;
  const next = Math.max(0, speed - (FRICTION + DRAG * speed) * dt);
  if (next < STOP_SPEED) return { ...b, vx: 0, vy: 0 };
  const k = next / speed;
  return { ...b, vx: b.vx * k, vy: b.vy * k };
}

function pocketOf(b: Vec): number | null {
  const index = POCKETS.findIndex((p) => Math.hypot(b.x - p.x, b.y - p.y) <= POCKET_REACH);
  return index === -1 ? null : index;
}

export function mouthOf({ x, y }: Vec): number | null {
  const { width: w, height: h } = TABLE;
  const row = y < R ? 0 : y > h - R ? 3 : null;
  if (row !== null) {
    if (x < CORNER_MOUTH) return row;
    if (x > w - CORNER_MOUTH) return row + 2;
    if (Math.abs(x - w / 2) < SIDE_MOUTH) return row + 1;
  }
  if (x < R || x > w - R) {
    const column = x < R ? 0 : 2;
    if (y < CORNER_MOUTH) return column;
    if (y > h - CORNER_MOUTH) return column + 3;
  }
  return null;
}

const isPastEdge = ({ x, y }: Vec) => x < 0 || y < 0 || x > TABLE.width || y > TABLE.height;

function travel(b: Ball, dt: number): Ball {
  if (!onTable(b)) return b;
  const moved = { ...b, x: b.x + b.vx * dt, y: b.y + b.vy * dt };
  const reached = pocketOf(moved);
  if (reached !== null) return { ...moved, vx: 0, vy: 0, pocket: reached };
  const isPastCushion = moved.x < R || moved.x > TABLE.width - R || moved.y < R || moved.y > TABLE.height - R;
  if (!isPastCushion) return moved;
  const mouth = mouthOf(moved);
  if (mouth !== null) return isPastEdge(moved) ? { ...moved, vx: 0, vy: 0, pocket: mouth } : moved;
  let { x, y, vx, vy } = moved;
  if (x < R || x > TABLE.width - R) {
    x = x < R ? 2 * R - x : 2 * (TABLE.width - R) - x;
    vx = -vx * CUSHION;
    vy *= CUSHION_SLIDE;
  }
  if (y < R || y > TABLE.height - R) {
    y = y < R ? 2 * R - y : 2 * (TABLE.height - R) - y;
    vy = -vy * CUSHION;
    vx *= CUSHION_SLIDE;
  }
  return { ...moved, x, y, vx, vy };
}

function collide(a: Ball, b: Ball): [Ball, Ball, boolean] {
  if (!onTable(a) || !onTable(b)) return [a, b, false];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  if (d >= 2 * R || d === 0) return [a, b, false];
  const nx = dx / d;
  const ny = dy / d;
  const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  const push = (2 * R - d) / 2;
  const placedA = { ...a, x: a.x - nx * push, y: a.y - ny * push };
  const placedB = { ...b, x: b.x + nx * push, y: b.y + ny * push };
  if (closing <= 0) return [placedA, placedB, false];
  const j = (closing * (1 + BALL_BOUNCE)) / 2;
  return [
    { ...placedA, vx: a.vx - j * nx, vy: a.vy - j * ny },
    { ...placedB, vx: b.vx + j * nx, vy: b.vy + j * ny },
    true,
  ];
}

export function step(table: Table, dt = FRAME): Table {
  const fastest = Math.max(...table.balls.map((b) => (onTable(b) ? speedOf(b) : 0)));
  const steps = Math.max(1, Math.ceil((fastest * dt) / MAX_STEP));
  let [white, red] = table.balls;
  let { nearest, touched } = table;
  for (let i = 0; i < steps; i++) {
    white = travel(white, dt / steps);
    red = travel(red, dt / steps);
    const [a, b, hit] = collide(white, red);
    [white, red] = [a, b];
    touched ||= hit;
    if (onTable(red)) nearest = Math.min(nearest, ...POCKETS.map((p) => Math.hypot(red.x - p.x, red.y - p.y)));
    else nearest = 0;
  }
  return { balls: [slowDown(white, dt), slowDown(red, dt)], nearest, touched };
}

export function settle(table: Table, maxFrames = 60 * 120): Table {
  let current = table;
  for (let i = 0; i < maxFrames && isMoving(current); i++) current = step(current);
  return current;
}

export type Outcome = 'clean' | 'both' | 'scratch' | 'no-contact' | 'close' | 'miss';

export function outcomeOf({ balls: [white, red], nearest, touched }: Table): Outcome {
  if (red.pocket !== null) return white.pocket === null ? 'clean' : 'both';
  if (white.pocket !== null) return 'scratch';
  if (!touched) return 'no-contact';
  return nearest <= POCKET_REACH + 3 * R ? 'close' : 'miss';
}

export interface Aim {
  ghost: Vec;
  hits: boolean;
  redPath?: Vec;
  pocket: number | null;
}

function toCushion(from: Vec, dir: Vec): number {
  const limits = [
    dir.x > 0 ? (TABLE.width - R - from.x) / dir.x : Infinity,
    dir.x < 0 ? (R - from.x) / dir.x : Infinity,
    dir.y > 0 ? (TABLE.height - R - from.y) / dir.y : Infinity,
    dir.y < 0 ? (R - from.y) / dir.y : Infinity,
  ];
  return Math.max(0, Math.min(...limits));
}

export function pocketOnPath(from: Vec, dir: Vec): number | null {
  const t = toCushion(from, dir) + 0.5;
  return mouthOf({ x: from.x + dir.x * t, y: from.y + dir.y * t });
}

export function aim(table: Table, angle: number): Aim {
  const [white, red] = table.balls;
  const dir = { x: Math.cos(angle), y: Math.sin(angle) };
  const to = { x: red.x - white.x, y: red.y - white.y };
  const along = to.x * dir.x + to.y * dir.y;
  const off = Math.abs(to.x * dir.y - to.y * dir.x);
  const free = toCushion(white, dir);
  const t = along - Math.sqrt(Math.max(0, 4 * R * R - off * off));
  if (onTable(red) && along > 0 && off < 2 * R && t <= free) {
    const ghost = { x: white.x + dir.x * t, y: white.y + dir.y * t };
    const redPath = { x: (red.x - ghost.x) / (2 * R), y: (red.y - ghost.y) / (2 * R) };
    return { ghost, hits: true, redPath, pocket: pocketOnPath(red, redPath) };
  }
  return { ghost: { x: white.x + dir.x * free, y: white.y + dir.y * free }, hits: false, pocket: null };
}

export function plannedAngle(table: Table, pocket: number): number {
  const [white, red] = table.balls;
  const target = POCKETS[pocket]!;
  const away = { x: target.x - red.x, y: target.y - red.y };
  const d = length(away);
  const ghost = { x: red.x - (away.x / d) * 2 * R, y: red.y - (away.y / d) * 2 * R };
  return Math.atan2(ghost.y - white.y, ghost.x - white.x);
}

export function cutAngle(table: Table, pocket: number): number {
  const [white, red] = table.balls;
  const shot = plannedAngle(table, pocket);
  const target = POCKETS[pocket]!;
  const toPocket = Math.atan2(target.y - red.y, target.x - red.x);
  const diff = Math.abs(((shot - toPocket + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
  const isBlocked = Math.hypot(red.x - white.x, red.y - white.y) < 2 * R;
  return isBlocked ? 180 : (diff * 180) / Math.PI;
}

export const bestPocket = (table: Table) =>
  POCKETS.map((_, i) => i).reduce((best, i) => (cutAngle(table, i) < cutAngle(table, best) ? i : best), 0);
