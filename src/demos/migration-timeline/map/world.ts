import { CARD_ROWS, EDGE_ROWS, KINDS, type Kind, type Mark } from './template';

export const STEP_SIZE = 120;
const MIDDLE = STEP_SIZE / 2;
const ARROW_GAP = 4;
const CORNER = 30;

export interface Box { x: number; y: number; width: number; height: number }

export interface Step extends Box {
  index: number;
  label: string;
  kind: Kind;
  card: number;
}

export interface Card extends Box {
  index: number;
  title: string;
  short: string;
  mark: Mark;
  help: string;
  steps: readonly Step[];
}

export interface Edge {
  from: number;
  to: number;
  path: string;
}

const firstStep = CARD_ROWS.map((_, at) => CARD_ROWS.slice(0, at).reduce((sum, row) => sum + row[8].length, 0));

export const CARDS: readonly Card[] = CARD_ROWS.map(([title, short, mark, x, y, width, height, help, steps], card) => ({
  index: card, title, short, mark, x, y, width, height, help,
  steps: steps.map(([label, kind, stepX, stepY], at) => ({
    index: firstStep[card]! + at, label, kind: KINDS[kind]!, card, x: stepX, y: stepY, width: STEP_SIZE, height: STEP_SIZE,
  })),
}));

export const STEPS: readonly Step[] = CARDS.flatMap(({ steps }) => steps);

export type Point = readonly [x: number, y: number];

export function edgePoints([from = 0, to = 0, offset = 0, ...turns]: readonly number[]): Point[] {
  const [a, b] = [STEPS[from]!, STEPS[to]!];
  const start: Point = [a.x + STEP_SIZE, a.y + MIDDLE];
  const end: Point = [b.x - ARROW_GAP, b.y + MIDDLE + offset];
  const corners = turns.reduce<Point[]>((points, turn, at) => {
    const [x, y] = points.at(-1)!;
    return [...points, at % 2 === 0 ? [turn, y] : [x, turn]];
  }, [start]);
  return turns.length === 0 ? [start, end] : [...corners, [corners.at(-1)![0], end[1]], end];
}

export function roundedPath(points: readonly Point[]): string {
  return points.map(([x, y], at) => {
    const [before, after] = [points[at - 1], points[at + 1]];
    if (!before) return `M${x} ${y}`;
    if (!after) return `L${x} ${y}`;
    const towards = ([toX, toY]: Point): Point => {
      const length = Math.hypot(toX - x, toY - y) || 1;
      const reach = Math.min(CORNER, length / 2) / length;
      return [Math.round(x + (toX - x) * reach), Math.round(y + (toY - y) * reach)];
    };
    return `L${towards(before).join(' ')}Q${x} ${y} ${towards(after).join(' ')}`;
  }).join('');
}

export const EDGES: readonly Edge[] = EDGE_ROWS.map((row) => ({ from: row[0]!, to: row[1]!, path: roundedPath(edgePoints(row)) }));

export function around(boxes: readonly Box[]): Box {
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));
  return {
    x, y,
    width: Math.max(...boxes.map((box) => box.x + box.width)) - x,
    height: Math.max(...boxes.map((box) => box.y + box.height)) - y,
  };
}

export const WORLD: Box = around(CARDS);

export function stepOf(cardNumber: number, label: string): Step {
  const found = CARDS[cardNumber - 1]?.steps.find((step) => step.label === label);
  if (!found) throw new Error(`no step "${label}" in card ${cardNumber}`);
  return found;
}

export function wayBetween(from: number, to: number): Edge[] {
  const cameBy = new Map<number, Edge>();
  const queue = [from];
  for (const step of queue) {
    if (step === to) break;
    for (const edge of EDGES) {
      if (edge.from !== step || edge.to === from || cameBy.has(edge.to)) continue;
      cameBy.set(edge.to, edge);
      queue.push(edge.to);
    }
  }
  const way: Edge[] = [];
  for (let edge = cameBy.get(to); edge; edge = cameBy.get(edge.from)) way.unshift(edge);
  return way;
}
