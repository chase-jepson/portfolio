import type { Point } from './series';

export interface Size {
  width: number;
  height: number;
}
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
export type Scale = (value: number) => number;

export const scale =
  ([from, to]: readonly [number, number], [start, end]: readonly [number, number]): Scale =>
  (value) =>
    start + ((value - from) / (to - from)) * (end - start);

export const steps = (max: number, step: number): number[] =>
  Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step);

const px = (value: number) => String(Math.round(value * 10) / 10);

export function tag(name: string, attributes: Record<string, string | number>, inside = ''): string {
  const text = Object.entries(attributes)
    .map(([key, value]) => ` ${key}="${typeof value === 'number' ? px(value) : value}"`)
    .join('');
  return `<${name}${text}>${inside}</${name}>`;
}

export const pathOf = (points: Point[], x: Scale, y: Scale): string =>
  points.map(([day, value], i) => `${i === 0 ? 'M' : 'L'}${px(x(day))} ${px(y(value))}`).join('');

export function spread(positions: number[], gap: number): number[] {
  const order = positions.map((at, i) => ({ at, i })).toSorted((a, b) => a.at - b.at);
  const groups = order.reduce<{ members: { at: number; i: number }[]; start: number }[]>((done, item) => {
    let group = { members: [item], start: item.at };
    let rest = done;
    while (rest.length > 0) {
      const above = rest.at(-1)!;
      if (above.start + above.members.length * gap <= group.start) break;
      const members = [...above.members, ...group.members];
      const middle = members.reduce((total, { at }) => total + at, 0) / members.length;
      group = { members, start: middle - ((members.length - 1) * gap) / 2 };
      rest = rest.slice(0, -1);
    }
    return [...rest, group];
  }, []);
  const placed = new Map(groups.flatMap(({ members, start }) => members.map(({ i }, n) => [i, start + n * gap] as const)));
  return positions.map((_, i) => placed.get(i)!);
}
