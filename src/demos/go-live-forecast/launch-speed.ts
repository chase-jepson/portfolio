import { scale, tag, type Size } from './plot';

export const SPEED = {
  years: [1, 2, 3, 4],
  all: [100, 96, 91, 85],
  existing: [100, 86, 75, 70],
  new: [100, 106, 112, 118],
} as const;

const RANGE: [number, number] = [55, 128];
const START_LINE = 100;
const change = (end: number) => `${end < START_LINE ? '−' : '+'}${Math.abs(Math.round(end) - START_LINE)}%`;
const NARROW = 300;

export function speedChart({ width, height }: Size, split: number): string {
  const box = { left: 4, top: 10, right: width - 118, bottom: height - 24 };
  const x = scale([0, SPEED.years.length - 1], [box.left, box.right]);
  const y = scale(RANGE, [box.bottom, box.top]);
  const path = (values: readonly number[]) =>
    values.map((value, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(value).toFixed(1)}`).join('');
  const between = (values: readonly number[]) => values.map((value, i) => SPEED.all[i]! + (value - SPEED.all[i]!) * split);

  const years = SPEED.years.map((year, i) =>
    tag('text', { x: x(i), y: box.bottom + 18, 'text-anchor': i === 0 ? 'start' : 'middle' }, width < NARROW ? `Y${year}` : `Year ${year}`),
  );
  const start = tag('path', { class: 'base', d: `M${box.left} ${y(START_LINE)}H${box.right}` });
  const line = (kind: 'all' | 'new' | 'existing', values: readonly number[], name: string) => {
    const end = values.at(-1)!;
    return (
      tag('path', { class: `line ${kind}`, d: path(values) }) +
      tag('circle', { class: `end ${kind}`, cx: box.right, cy: y(end), r: 4 }) +
      tag('text', { class: 'name', x: box.right + 10, y: y(end) + 4 }, `${name} ${change(end)}`)
    );
  };
  const types = line('new', between(SPEED.new), 'New') + line('existing', between(SPEED.existing), 'Existing');
  const all = line('all', SPEED.all, 'All stores');
  return start + years.join('') + (split > 0 ? tag('g', { class: 'faded' }, all) + types : all);
}
