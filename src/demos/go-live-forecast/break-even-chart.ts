import { BREAK_EVEN_LOOK, DOMO } from './look';
import { lineEnds, type Mix } from './mix';
import type { Model, PerType } from './model';
import { scale, steps, tag, type Box, type Scale, type Size } from './plot';

export interface Axes {
  x: { max: number; step: number };
  y: { max: number; step: number };
}
export const AXES: Axes = { x: { max: 200, step: 50 }, y: { max: 150, step: 50 } };

export function breakEvenScales({ width, height }: Size, axes: Axes = AXES): { box: Box; x: Scale; y: Scale } {
  const box = { left: 32, top: 9, right: width - 14, bottom: height - 26 };
  return { box, x: scale([0, axes.x.max], [box.left, box.right]), y: scale([0, axes.y.max], [box.bottom, box.top]) };
}

export function breakEvenCard(ends: PerType, size: Size, axes: Axes = AXES): string {
  const { box, x, y } = breakEvenScales(size, axes);
  const { tick, line, lineWidth } = BREAK_EVEN_LOOK;
  const text = { fill: DOMO.text, 'font-size': DOMO.textSize };
  const rows = steps(axes.y.max, axes.y.step).map(
    (value) =>
      tag('path', { d: `M${box.left - tick} ${y(value)}H${box.right}`, stroke: DOMO.grid }) +
      tag('text', { x: box.left - 10, y: y(value) + 4.2, 'text-anchor': 'end', ...text }, String(value)),
  );
  const columns = steps(axes.x.max, axes.x.step).map(
    (value) =>
      tag('path', { d: `M${x(value)} ${box.top}V${box.bottom + tick}`, stroke: DOMO.grid }) +
      tag('text', { x: x(value), y: box.bottom + 21, 'text-anchor': 'middle', ...text }, String(value)),
  );
  const path = tag('path', {
    d: `M${x(0)} ${y(ends.existing)}L${x(ends.new)} ${y(0)}`,
    stroke: line,
    'stroke-width': lineWidth,
    'stroke-linecap': 'round',
    'data-line': 'break-even',
  });
  return [...rows, ...columns, path].join('');
}

const NARROW = 320;

export interface BreakEvenNotes {
  hasShade: boolean;
  signed: Mix | null;
}

export function breakEvenNotes(model: Model, { hasShade, signed }: BreakEvenNotes, size: Size): string {
  const { box, x, y } = breakEvenScales(size);
  const ends = lineEnds(model);
  const shade = hasShade
    ? tag('path', {
        class: 'shade',
        d: `M${x(0)} ${y(ends.existing)}L${x(ends.new)} ${y(0)}H${box.right}V${box.top}H${box.left}Z`,
      }) + tag('text', { class: 'strong', x: box.right - 8, y: y(75) + 4, 'text-anchor': 'end' }, 'Goal reached')
    : '';
  const shops = size.width < NARROW ? '' : ' shops';
  const names =
    tag('text', { class: 'halo', x: box.left + 7, y: box.top + 16 }, `↑ Existing${shops}`) +
    tag('text', { class: 'halo', x: box.right - 5, y: box.bottom - 8, 'text-anchor': 'end' }, `New${shops} →`);
  const point = signed
    ? tag('circle', { class: 'signed', cx: x(signed.new), cy: y(signed.existing), r: 7 }) +
      tag('text', { class: 'halo strong', x: x(signed.new), y: y(signed.existing) + 23, 'text-anchor': 'middle' }, 'Signed later')
    : '';
  return shade + names + point;
}
