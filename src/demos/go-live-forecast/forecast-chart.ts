import { LAST_DAY, MONTH_STARTS, YEAR, dayLabel, monthLabel } from './days';
import { DOMO, FORECAST_LOOK, LATER_DASH, type LineKey } from './look';
import { NOTHING, adds, isEnough, mixPoints, round1, shownYearEnd, type Mix } from './mix';
import type { Model } from './model';
import { pathOf, scale, spread, steps, tag, type Box, type Scale, type Size } from './plot';
import { goalPoints, launchPoints, promisedPoints, valueAt, type Point } from './series';

export const VIEWS: [from: number, to: number][] = [
  [0, LAST_DAY],
  [59, 272],
  [120, 211],
];
const CLOSE_VIEW = 2;

export interface ForecastState {
  picked: LineKey | null;
  view: number;
  mix: Mix;
  hasGap: boolean;
  revealUntil: number | null;
}

const LABEL_GAP = 14;
const SMALLEST_LABELED_GAP = 25;
const NARROW = 390;

const boxOf = ({ width, height }: Size): Box => ({ left: 31, top: 12, right: width - 46, bottom: height - 25 });

export function scales(size: Size, view: number): { box: Box; x: Scale; y: Scale } {
  const box = boxOf(size);
  return {
    box,
    x: scale(VIEWS[view]!, [box.left, box.right]),
    y: scale([0, FORECAST_LOOK.axis.max], [box.bottom, box.top]),
  };
}

export function linesOf(model: Model): Record<LineKey, Point[]> {
  return {
    actual: launchPoints(model),
    goal: goalPoints(model),
    projected: promisedPoints(model),
    forecast: promisedPoints(model, model.rates),
  };
}

function dateTicks(view: number, width: number): { day: number; text: string }[] {
  const [from, to] = VIEWS[view]!;
  const months = MONTH_STARTS.filter((day) => day >= from && day <= to);
  if (view === CLOSE_VIEW) {
    return months.flatMap((day) => [day, day + 14]).map((day) => ({ day, text: dayLabel(day) }));
  }
  const every = view === 0 && width < NARROW ? 2 : 1;
  return months.filter((_, i) => i % every === 0).map((day) => ({ day, text: monthLabel(day) }));
}

const domoText = { fill: DOMO.text, 'font-size': DOMO.textSize };

export function forecastGrid(size: Size, view: number): string {
  const { box, x, y } = scales(size, view);
  const { max, step } = FORECAST_LOOK.axis;
  const rows = steps(max, step).map(
    (value) =>
      tag('path', { d: `M${box.left} ${y(value)}H${box.right}`, stroke: DOMO.grid, 'stroke-width': 1.25 }) +
      tag('text', { x: box.left - 8, y: y(value) + 4, 'text-anchor': 'end', ...domoText }, String(value)),
  );
  const dates = dateTicks(view, size.width).map(({ day, text }) =>
    tag('text', { x: x(day), y: box.bottom + 18, 'text-anchor': 'middle', ...domoText }, text),
  );
  return [...rows, ...dates].join('');
}

const labelOf = (value: number) => String(round1(value));

function upTo(points: Point[], day: number): Point[] {
  const value = valueAt(points, day);
  return value === undefined ? points : [...points.filter(([pointDay]) => pointDay < day), [day, value]];
}

export function forecastLines(model: Model, state: ForecastState, size: Size): string {
  const { box, x, y } = scales(size, state.view);
  const [from, to] = VIEWS[state.view]!;
  const lines = linesOf(model);
  const isQuiet = (key: LineKey) => state.picked !== null && state.picked !== key;
  const isSigning = adds(model, state.mix) > 0;
  const withMix = mixPoints(model, state.mix);
  const later = launchPoints(model, 'later');

  const base = FORECAST_LOOK.lines
    .toSorted((a, b) => {
      const order = (key: LineKey) => state.picked === key ? 2 : key === 'actual' ? 1 : 0;
      return order(a.key) - order(b.key);
    })
    .map(({ key, color, dash }) =>
      tag('path', {
        d: pathOf(lines[key], x, y),
        fill: 'none',
        stroke: isQuiet(key) ? FORECAST_LOOK.quiet : color,
        'stroke-width': state.picked === key ? 4 : isQuiet(key) ? 1.5 : FORECAST_LOOK.lineWidth,
        ...(dash ? { 'stroke-dasharray': dash } : { 'stroke-linecap': 'round' }),
        'stroke-linejoin': 'round',
        'data-line': key,
      }),
    );

  const reveal =
    state.revealUntil === null
      ? ''
      : tag('path', {
          class: 'added',
          d: pathOf(upTo(later, state.revealUntil), x, y),
          fill: 'none',
          stroke: FORECAST_LOOK.lines[0].color,
          'stroke-width': 3,
          'stroke-dasharray': LATER_DASH,
          'stroke-linecap': 'round',
          'data-line': 'later',
        });
  const signed = isSigning
    ? tag('path', { class: 'added mix-line', d: pathOf(withMix, x, y), 'data-line': 'mix' })
    : '';

  const { today } = model;
  const todayMark =
    today >= from && today <= to
      ? tag(
          'g',
          { class: 'added' },
          tag('path', { class: 'today', d: `M${x(today)} ${box.top}V${box.bottom}` }) +
            tag('text', { x: x(today) - 6, y: box.top + 11, 'text-anchor': 'end' }, 'Today') +
            tag('text', { x: x(today) - 6, y: box.top + 26, 'text-anchor': 'end' }, dayLabel(today)),
        )
      : '';

  const isWholeYear = state.view === 0;
  const goalEnd = valueAt(lines.goal, LAST_DAY)!;
  const mixEnd = valueAt(withMix, LAST_DAY)!;
  const gapMark =
    state.hasGap && isWholeYear && !isEnough(model, state.mix)
      ? tag(
          'g',
          { class: 'added' },
          tag('path', { class: 'gap', d: `M${x(LAST_DAY) - 4} ${y(goalEnd)}h8m-4 0V${y(mixEnd)}m-4 0h8` }) +
            (goalEnd - mixEnd < SMALLEST_LABELED_GAP
              ? ''
              : tag(
                  'text',
                  { class: 'halo', x: x(LAST_DAY) - 8, y: y((goalEnd + mixEnd) / 2) + 4, 'text-anchor': 'end' },
                  `${labelOf(goalEnd - shownYearEnd(model, state.mix))} short`,
                )),
        )
      : '';

  const mixText = isWholeYear ? labelOf(shownYearEnd(model, state.mix)) : undefined;
  const ends = [
    ...FORECAST_LOOK.lines.map(({ key }) => ({ value: valueAt(lines[key], to), isAdded: false, text: undefined })),
    { value: isSigning ? valueAt(withMix, to) : undefined, isAdded: true, text: mixText },
    { value: state.revealUntil === LAST_DAY ? valueAt(later, to) : undefined, isAdded: true, text: undefined },
  ].filter((end): end is typeof end & { value: number } => end.value !== undefined);
  const heights = spread(ends.map(({ value }) => y(value)), LABEL_GAP);
  const labels = ends.map(({ value, isAdded, text }, i) =>
    tag(
      'text',
      { ...(isAdded ? { class: 'added strong' } : domoText), x: box.right + 7, y: heights[i]! + 4 },
      text ?? labelOf(value),
    ),
  );
  const liveNow = model.liveDays.length;
  const nowLabel =
    today >= from && today <= to
      ? tag('text', { ...domoText, x: x(today) + 5, y: y(liveNow) + 15 }, String(liveNow))
      : '';

  const clip = `<clipPath id="forecast-clip">${tag('rect', { x: box.left, y: 0, width: box.right - box.left, height: box.bottom + 2 })}</clipPath>`;
  return `${clip}<g clip-path="url(#forecast-clip)">${base.join('')}${todayMark}${reveal}${signed}</g>${gapMark}${nowLabel}${labels.join('')}`;
}

export const START: ForecastState = { picked: null, view: 0, mix: NOTHING, hasGap: true, revealUntil: null };

export function readDay(model: Model, state: ForecastState, day: number) {
  const lines = linesOf(model);
  const mixValue = day === LAST_DAY ? shownYearEnd(model, state.mix) : valueAt(mixPoints(model, state.mix), day);
  const rows = [
    ...FORECAST_LOOK.lines.map(({ key, name, color, dash }) => ({ name, color, dash, value: valueAt(lines[key], day) })),
    ...(adds(model, state.mix) > 0 ? [{ name: 'With your mix', color: 'var(--accent)', dash: '', value: mixValue }] : []),
    ...(state.revealUntil === LAST_DAY
      ? [{ name: 'What happened', color: FORECAST_LOOK.lines[0].color, dash: LATER_DASH, value: valueAt(launchPoints(model, 'later'), day) }]
      : []),
  ].flatMap(({ value, ...row }) => (value === undefined ? [] : [{ ...row, value: labelOf(value) }]));
  const title = `${dayLabel(day)}, ${YEAR}`;
  return { title, rows, text: `${title}. ${rows.map(({ name, value }) => `${name} ${value}`).join(', ')}` };
}
