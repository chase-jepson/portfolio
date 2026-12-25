import { FIRST_DAY, LAST_DAY, PHASES, POINTS } from './data';
import { mix, YEAR_FIRST_DAY, YEAR_LAST_DAY } from './run';
import { dayOf, drawnShare, monthName } from './story';

export interface Size {
  width: number;
  height: number;
}
export interface Square {
  size: number;
  gap: number;
}
export interface Layout {
  isNarrow: boolean;
  left: number;
  right: number;
  firstDay: number;
  lastDay: number;
  x: (day: number) => number;
  y: (percent: number) => number;
  rowTop: (row: number) => number;
  rowHeight: number;
  axisY: number;
  isTight: boolean;
  square: Square;
}

export const NARROW = 640;
const RUN_ROWS = PHASES.length + 1;
const NAMED_ROW = 16;
const MIN_LINE = 32;
const SQUARE_ROWS = 2;
const MIN_TICK_GAP = 34;
export const SQUARES = { small: 4, 'full-size': 12 } as const;
const MOST_SQUARES = Math.max(...Object.values(SQUARES));

export const squaresWidth = (count: number, { size, gap }: Square) => {
  const columns = Math.ceil(count / SQUARE_ROWS);
  return columns * size + (columns - 1) * gap;
};

function squareFor(rowHeight: number): Square {
  const gap = rowHeight >= 18 ? 2 : 1;
  const size = Math.min(7, Math.max(2, Math.floor((rowHeight - 2 - gap) / SQUARE_ROWS)));
  return { size, gap };
}

export function layoutOf({ width, height }: Size, zoom: number): Layout {
  const isNarrow = width < NARROW;
  const right = width - (isNarrow ? 16 : 24);
  const left = mix(isNarrow ? 36 : 56, isNarrow ? 40 : 216, zoom);

  const axisY = height - mix(isNarrow ? 44 : 50, 28, zoom);
  const lineTop = mix(isNarrow ? Math.min(60, height * 0.2) : 36, 8, zoom);
  const gap = mix(8, isNarrow ? 8 : 12, zoom);
  const rowsBottom = axisY - mix(0, 5, zoom);
  const inner = rowsBottom - lineTop - gap;
  const yearRows = Math.min(isNarrow ? 62 : 80, inner * 0.35);
  const evenRow = (inner * 0.66) / RUN_ROWS;
  const namedRow = Math.min(NAMED_ROW, (inner - MIN_LINE) / RUN_ROWS);
  const runRow = isNarrow ? evenRow : Math.max(evenRow, namedRow);
  const rowHeight = mix(yearRows / PHASES.length, runRow, zoom);
  const rowsHeight = mix(yearRows, runRow * RUN_ROWS, zoom);
  const rowsTop = rowsBottom - rowsHeight;
  const lineBottom = rowsTop - gap;

  const square = squareFor(runRow);
  const runWidth = right - left - squaresWidth(MOST_SQUARES, square) - 4;
  const runLastDay = FIRST_DAY + ((LAST_DAY - FIRST_DAY) * (right - left)) / runWidth;
  const firstDay = mix(YEAR_FIRST_DAY, FIRST_DAY, zoom);
  const lastDay = mix(YEAR_LAST_DAY, runLastDay, zoom);

  return {
    isNarrow,
    left,
    right,
    firstDay,
    lastDay,
    x: (day) => mix(left, right, (day - firstDay) / (lastDay - firstDay)),
    y: (percent) => mix(lineBottom, lineTop, percent / 100),
    rowTop: (row) => rowsTop + row * rowHeight,
    rowHeight,
    axisY,
    isTight: evenRow < NAMED_ROW,
    square,
  };
}

const spot = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`;

export function linePath({ x, y, firstDay }: Layout, day: number): string {
  const between = POINTS.filter(({ date }) => dayOf(date) > firstDay && dayOf(date) < day);
  const days = [firstDay, ...between.map(({ date }) => dayOf(date)), Math.max(day, firstDay)];
  return `M${days.map((each) => spot(x(each), y(drawnShare(each)))).join('L')}`;
}

export function squaresPath(count: number, { size, gap }: Square, inset: number): string {
  const side = size - 2 * inset;
  return Array.from({ length: count }, (_, i) => {
    const left = Math.floor(i / SQUARE_ROWS) * (size + gap) + inset;
    const top = (i % SQUARE_ROWS) * (size + gap) + inset;
    return `M${left} ${top}h${side}v${side}h${-side}z`;
  }).join('');
}

export function monthTicks({ x, right, firstDay, lastDay }: Layout): { x: number; name: string }[] {
  const starts = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(2025, 4 + i, 1)))
    .map((date) => dayOf(date.toISOString().slice(0, 10)))
    .filter((day) => day >= firstDay && day <= lastDay);
  const every = Math.ceil(MIN_TICK_GAP / (x(30) - x(0)));
  return starts.map((day, i) => {
    const hasRoom = i % every === 0 && x(day) + MIN_TICK_GAP <= right + 4;
    return { x: x(day), name: hasRoom ? monthName(day) : '' };
  });
}
