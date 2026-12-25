export interface Spot {
  x: number;
  y: number;
}

export const BLOCK = { width: 800, height: 280 } as const;
const COVERED = 0.92;
const CELL = 20;
const COLUMNS = BLOCK.width / CELL;
const ROWS = BLOCK.height / CELL;
const STEP = 2.2;
const MAX_TIPS = 170;
const MAX_TICKS = 6000;
const EDGE = 5;

export function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Growth {
  segments: Float32Array;
  ticks: number;
}

interface Tip {
  x: number;
  y: number;
  angle: number;
  width: number;
}

export function grow(seed: number, spots: readonly Spot[]): Growth {
  const rand = random(seed);
  const seen = new Uint8Array(COLUMNS * ROWS);
  let covered = 0;
  const out: number[] = [];
  let tips: Tip[] = spots.flatMap(({ x, y }) =>
    Array.from({ length: 9 }, (_, i) => ({ x, y, angle: i * 0.7 + rand() * 0.4, width: 2.6 })),
  );
  const cellOf = (x: number, y: number) =>
    Math.min(ROWS - 1, Math.max(0, Math.floor(y / CELL))) * COLUMNS + Math.min(COLUMNS - 1, Math.max(0, Math.floor(x / CELL)));
  const mark = (x: number, y: number) => {
    const cell = cellOf(x, y);
    const isNew = seen[cell] === 0;
    if (isNew) covered += 1;
    seen[cell] = Math.min(255, seen[cell]! + 1);
    return isNew;
  };
  spots.forEach(({ x, y }) => mark(x, y));

  let tick = 0;
  while (covered < COVERED * COLUMNS * ROWS && tick < MAX_TICKS) {
    tick += 1;
    const born: Tip[] = [];
    tips = tips.filter((tip) => {
      const nx = tip.x + Math.cos(tip.angle) * STEP;
      const ny = tip.y + Math.sin(tip.angle) * STEP;
      if (nx < EDGE || nx > BLOCK.width - EDGE || ny < EDGE || ny > BLOCK.height - EDGE) {
        tip.angle += 1.7 + rand();
        return rand() > 0.12;
      }
      out.push(tip.x, tip.y, nx, ny, tip.width, tick);
      tip.x = nx;
      tip.y = ny;
      tip.angle += (rand() - 0.5) * 0.62;
      tip.width = Math.max(0.7, tip.width * 0.996);
      const isNew = mark(nx, ny);
      const crowd = seen[cellOf(nx, ny)]!;
      if (tips.length + born.length < MAX_TIPS && rand() < (isNew ? 0.09 : 0.008)) {
        born.push({ x: nx, y: ny, angle: tip.angle + (rand() < 0.5 ? -1 : 1) * (0.5 + rand() * 0.6), width: tip.width * 0.8 });
      }
      return rand() > (crowd > 12 ? 0.04 : 0.004);
    });
    tips.push(...born);
    if (tips.length < spots.length * 2) tips.push(...restart(rand, seen, spots.length * 3));
  }
  return { segments: Float32Array.from(out), ticks: tick };
}

function restart(rand: () => number, seen: Uint8Array, count: number): Tip[] {
  const edges: Tip[] = [];
  for (let cell = 0; cell < seen.length && edges.length < 400; cell++) {
    if (seen[cell] === 0) continue;
    const column = cell % COLUMNS;
    const row = Math.floor(cell / COLUMNS);
    const bare = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => {
      const c = column + dx!;
      const r = row + dy!;
      return c >= 0 && c < COLUMNS && r >= 0 && r < ROWS && seen[r * COLUMNS + c] === 0;
    });
    if (bare) {
      edges.push({
        x: (column + 0.5) * CELL,
        y: (row + 0.5) * CELL,
        angle: Math.atan2(bare[1]!, bare[0]!) + (rand() - 0.5) * 0.5,
        width: 1.2,
      });
    }
  }
  return Array.from({ length: Math.min(count, edges.length) }, () => edges[Math.floor(rand() * edges.length)]!).map((tip) => ({ ...tip }));
}

export interface Mushroom {
  x: number;
  size: number;
  lean: number;
  delay: number;
}

const MARGIN = 70;
const CLUSTERS = 4;
const LATEST = 900;
const SPREAD = 400;

export function fruit(seed: number): readonly Mushroom[] {
  const rand = random(seed);
  const span = (BLOCK.width - 2 * MARGIN) / CLUSTERS;
  return Array.from({ length: CLUSTERS }, (_, cluster) => {
    const middle = MARGIN + span * (cluster + 0.5) + (rand() - 0.5) * 30;
    const start = rand() * (LATEST - SPREAD);
    const count = 3 + Math.floor(rand() * 2);
    return Array.from({ length: count }, (_, i) => {
      const side = (i - (count - 1) / 2) / count;
      return {
        x: middle + side * 120 + (rand() - 0.5) * 12,
        size: 0.5 + rand() * 0.35 + (Math.abs(side) < 0.2 ? 0.45 : 0),
        lean: side * 0.55 + (rand() - 0.5) * 0.1,
        delay: start + rand() * SPREAD,
      };
    });
  })
    .flat()
    .toSorted((a, b) => b.size - a.size);
}

export const GROW_MS = 2700;
export const RISE_MS = 1300;
export const TOTAL_MS = GROW_MS + LATEST + RISE_MS;

export interface Moment {
  threads: number;
  risen: readonly number[];
  isOver: boolean;
}

const share = (value: number) => Math.min(1, Math.max(0, value));

export function momentAt(ms: number, mushrooms: readonly Mushroom[]): Moment {
  return {
    threads: share(ms / GROW_MS),
    risen: mushrooms.map(({ delay }) => 1 - (1 - share((ms - GROW_MS - delay) / RISE_MS)) ** 3),
    isOver: ms >= TOTAL_MS,
  };
}
