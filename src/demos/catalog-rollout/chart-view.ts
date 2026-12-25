import {
  LAST_DAY,
  FIRST_DAY,
  OUTAGE_DAY,
  PHASES,
  POINTS,
  STOCK_ASKED_DAY,
  STOCK_DAY,
  STOCK_LIVE_DAY,
  WAVES,
} from './data';
import { SQUARES, layoutOf, linePath, monthTicks, squaresPath, squaresWidth, type Layout, type Size } from './layout';
import { dayOf, phaseAt, type Calls, type PhaseStatus } from './story';
import { set, setText, svg } from './svg';

export interface ChartFrame {
  size: Size;
  zoom: number;
  day: number;
  calls: Calls;
  phaseSixDay: number;
  readoutDay: number | null;
}

const MOST_MONTHS = 12;
const GRID = [0, 50, 100];
const PHASE_NOTES: Partial<Record<PhaseStatus, string>> = { stale: 'day-old prices', unsure: 'tonight?' };
const SHOP = 'M1 1h10l1 4h-1v6H8V7H5v4H1V5H0z';
const SHOP_PITCH = 15;

const text = (className: string, anchor = 'start', content = '') =>
  svg('text', { class: className, 'text-anchor': anchor }, content);
const at = (x: number, y: number) => `translate(${x.toFixed(1)} ${y.toFixed(1)})`;

function endLabel(percent: string, date: string, filled: number, count: number, anchor: 'start' | 'end') {
  const width = count * SHOP_PITCH - 3;
  const second = { dx: 9 };
  const number = svg('tspan', { class: 'end-number', ...(anchor === 'end' && second) }, percent);
  const name = svg('tspan', { class: 'end-date', ...(anchor === 'start' && second) }, date);
  const shops = Array.from({ length: count }, (_, i) =>
    svg('path', { d: SHOP, class: i < filled ? 'shop full' : 'shop', transform: at(i * SHOP_PITCH, 0) }),
  );
  const row = svg('g', {}, ...shops);
  const words = svg('text', { 'text-anchor': anchor, y: -10 }, ...(anchor === 'end' ? [name, number] : [number, name]));
  const node = svg('g', { class: 'end' }, row, words);
  const place = (x: number, y: number, opacity: string, scale: number) => {
    set(node, { transform: at(x, y), opacity });
    set(row, { transform: `${at(anchor === 'end' ? -width * scale : 0, 0)} scale(${scale})` });
  };
  return { node, place };
}

function phaseRow(count: number) {
  const parts = {
    number: text('row-number', 'end'),
    name: text('row-name'),
    wash: svg('rect', { class: 'wash' }),
    preview: svg('rect', { class: 'preview' }),
    slide: svg('path', { class: 'slide' }),
    squares: svg('path', {}),
    note: text('row-note'),
  };
  return { ...parts, count, node: svg('g', {}, ...Object.values(parts)) };
}

export function createChart(root: SVGElement) {
  const band = svg('rect', { class: 'band' });
  const grid = GRID.map((percent) => ({ percent, line: svg('line', { class: 'grid' }), label: text('tick', 'end', percent === 100 ? '100%' : `${percent}`) }));
  const months = Array.from({ length: MOST_MONTHS }, () => ({ mark: svg('line', { class: 'axis' }), label: text('tick') }));
  const axis = svg('line', { class: 'axis' });
  const waves = WAVES.map((wave) => ({ ...wave, line: svg('path', { class: 'wave' }), label: text('wave-name', 'middle') }));
  const area = svg('path', { class: 'area' });
  const line = svg('path', { class: 'line' });
  const points = POINTS.map((point) => ({
    ...point,
    day: dayOf(point.date),
    dot: svg('circle', { r: 4.5, class: point.basis === 'measured' ? 'dot' : 'dot open' }),
  }));
  const rowsHead = text('rows-head', 'start', 'Stores · time zone');
  const rows = PHASES.map(({ group }) => phaseRow(SQUARES[group]));
  const stock = {
    label: text('row-name'),
    asked: svg('circle', { r: 3.5, class: 'stock-asked' }),
    wait: svg('line', { class: 'stock-wait' }),
    build: svg('rect', { class: 'stock-build' }),
    live: svg('rect', { class: 'stock-live' }),
    note: text('row-note'),
  };
  const stockRow = svg('g', {}, ...Object.values(stock));
  const outage = { line: svg('line', { class: 'outage' }), label: text('mark-name', 'end') };
  const needle = svg('line', { class: 'needle' });
  const ends = [endLabel('13%', 'April 2025', 1, 8, 'start'), endLabel('90%', 'March 2026', 9, 10, 'end')] as const;
  const leader = svg('line', { class: 'leader' });

  root.replaceChildren(
    svg(
      'defs',
      {},
      svg(
        'pattern',
        { id: 'hatch', width: 5, height: 5, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' },
        svg('rect', { width: 1.5, height: 5, class: 'hatch' }),
      ),
    ),
    band,
    ...grid.flatMap((each) => [each.line, each.label]),
    rowsHead,
    ...rows.map(({ node }) => node),
    stockRow,
    axis,
    ...months.flatMap((each) => [each.mark, each.label]),
    ...waves.flatMap((each) => [each.line, each.label]),
    outage.line,
    outage.label,
    area,
    line,
    needle,
    leader,
    ...points.map(({ dot }) => dot),
    ...ends.map(({ node }) => node),
  );

  const near = (zoom: number) => Math.max(0, zoom * 2 - 1);
  const far = (zoom: number) => Math.max(0, 1 - zoom * 2);

  function drawFrame(layout: Layout, { size, zoom }: ChartFrame) {
    const { left, right, axisY, x, y } = layout;
    const from = Math.max(left, x(FIRST_DAY));
    const to = Math.min(right, x(LAST_DAY));
    set(band, { x: from, width: to - from, y: y(100), height: axisY - y(100), opacity: `${far(zoom)}` });
    for (const { percent, line: gridLine, label } of grid) {
      set(gridLine, { x1: left, x2: right, y1: y(percent), y2: y(percent) });
      set(label, { x: left - 8, y: y(percent) + 4 });
    }
    set(axis, { x1: left, x2: right, y1: axisY, y2: axisY });
    const ticks = monthTicks(layout);
    months.forEach(({ mark, label }, i) => {
      const tick = ticks[i];
      set(mark, { visibility: tick ? 'visible' : 'hidden' });
      setText(label, tick?.name ?? '');
      if (!tick) return;
      set(mark, { x1: tick.x, x2: tick.x, y1: axisY, y2: axisY + 5 });
      set(label, { x: tick.x + 4, y: axisY + 17 });
    });
    for (const wave of waves) {
      const [a, b] = [Math.max(left, x(wave.from)) + 3, Math.min(right, x(wave.to)) - 3];
      const top = size.height - 21;
      set(wave.line, { d: `M${a.toFixed(1)} ${top - 4}v4H${Math.max(a, b).toFixed(1)}v-4`, opacity: `${far(zoom)}` });
      setText(wave.label, layout.isNarrow ? wave.short : wave.name);
      set(wave.label, { x: (a + b) / 2, y: size.height - 6, opacity: `${far(zoom)}` });
    }
  }

  function drawLine(layout: Layout, { day, zoom, readoutDay }: ChartFrame) {
    const { x, y, left, firstDay, axisY } = layout;
    const d = linePath(layout, day);
    const tip = Math.max(x(day), left);
    set(line, { d });
    set(area, { d: `${d}V${y(0).toFixed(1)}H${left.toFixed(1)}z` });
    for (const { day: pointDay, stores, dot } of points) {
      const isShown = pointDay >= firstDay - 0.01 && pointDay <= day;
      set(dot, { cx: x(pointDay), cy: y(stores), visibility: isShown ? 'visible' : 'hidden' });
    }
    const needleX = readoutDay === null ? tip : x(readoutDay);
    const isShown = readoutDay !== null || zoom > 0.5;
    set(needle, { x1: needleX, x2: needleX, y1: y(100), y2: axisY, visibility: isShown ? 'visible' : 'hidden' });

    const opacity = `${far(zoom)}`;
    const [startX, endX] = [x(points[0]!.day), x(points.at(-1)!.day)];
    const startY = Math.min(y(66), y(13) - 46);
    const scale = layout.isNarrow ? 0.85 : 1;
    ends[0].place(startX, startY, opacity, scale);
    ends[1].place(endX + 4, y(100) - 21, opacity, scale);
    set(leader, { x1: startX, x2: startX, y1: startY + 18, y2: y(13) - 9, opacity });
  }

  function drawRows(layout: Layout, frame: ChartFrame) {
    const { x, left, rowTop, rowHeight, square, isNarrow } = layout;
    const { day, zoom, calls, phaseSixDay } = frame;
    const barHeight = Math.max(3, rowHeight * 0.4);
    const squaresTop = (rowHeight - square.size * 2 - square.gap) / 2;
    set(rowsHead, { x: 46, y: rowTop(0) - 3, opacity: `${near(zoom)}`, visibility: isNarrow ? 'hidden' : 'visible' });
    rows.forEach((row, i) => {
      const phase = PHASES[i]!;
      const { status, day: dueDay } = phaseAt(phase, day, calls);
      const shownDue = phase.plannedDay === phase.liveDay ? dueDay : phaseSixDay;
      const [top, middle] = [rowTop(i), rowTop(i) + rowHeight / 2];
      const [start, due, now] = [x(phase.previewDay), x(shownDue), Math.max(left, x(day))];
      const isLive = status === 'live' || status === 'stale';
      set(row.node, { class: `row ${status}` });
      set(row.number, { x: isNarrow ? 20 : 36, y: middle + 4, opacity: `${near(zoom)}` });
      const hasRoom = rowHeight >= 11 || phase.number % 2 === 1;
      setText(row.number, hasRoom ? `${phase.number}` : '');
      set(row.name, { x: 46, y: middle + 4.5, opacity: `${near(zoom)}` });
      setText(row.name, isNarrow || !hasRoom ? '' : phase.name);
      const previewEnd = Math.max(start, isLive ? due : Math.min(now, due));
      set(row.preview, {
        x: start,
        y: middle - barHeight / 2,
        width: status === 'waiting' ? 0 : Math.max(0, previewEnd - start - 2),
        height: barHeight,
      });
      set(row.wash, { x: due, y: top + 1, width: isLive ? Math.max(0, now - due) : 0, height: Math.max(1, rowHeight - 2) });
      const isHeld = shownDue > phase.plannedDay + 2;
      const plannedX = x(phase.plannedDay);
      set(row.slide, {
        d: `M${plannedX.toFixed(1)} ${(middle - 4).toFixed(1)}v8m0-4H${(due - 3).toFixed(1)}m-4-3l4 3l-4 3`,
        visibility: isHeld ? 'visible' : 'hidden',
        opacity: `${near(zoom)}`,
      });
      set(row.squares, {
        class: isLive ? 'squares full' : 'squares',
        transform: at(due + 2, top + squaresTop),
        d: status === 'waiting' ? '' : squaresPath(row.count, square, isLive ? 0 : 0.5),
        opacity: `${near(zoom)}`,
      });
      setText(row.note, PHASE_NOTES[status] ?? '');
      set(row.note, { x: due + squaresWidth(row.count, square) + 9, y: middle + 4 });
    });
  }

  function drawStock(layout: Layout, { day, zoom, calls }: ChartFrame) {
    const { x, rowTop, rowHeight, isNarrow, right } = layout;
    const middle = rowTop(PHASES.length) + rowHeight / 2;
    const [asked, chosen, live, now] = [x(STOCK_ASKED_DAY), x(STOCK_DAY), x(STOCK_LIVE_DAY), x(day)];
    const call = day >= STOCK_DAY ? calls.stock : null;
    const isLookingAhead = day < STOCK_DAY + 0.01;
    const buildEnd = { reuse: isLookingAhead ? live : Math.min(now, live), sync: right, search: chosen }[call ?? 'search'] ?? chosen;
    const height = Math.max(4, rowHeight * 0.45);
    set(stockRow, { opacity: `${near(zoom)}`, visibility: day >= STOCK_ASKED_DAY && zoom > 0.5 ? 'visible' : 'hidden' });
    set(stock.label, { x: isNarrow ? 4 : 46, y: middle + 4.5 });
    setText(stock.label, isNarrow ? 'Stock' : 'Stock counts');
    set(stock.asked, { cx: asked, cy: middle });
    set(stock.wait, { x1: asked + 6, x2: Math.max(asked + 6, Math.min(now, chosen)), y1: middle, y2: middle });
    set(stock.build, { x: chosen, y: middle - height / 2, width: Math.max(0, buildEnd - chosen), height, class: `stock-build ${call ?? ''}` });
    set(stock.live, { x: live, y: middle - height / 2, width: Math.max(0, now - live), height });
    const notes: Record<string, string> = { sync: 'far too long →', search: 'counts, but no link', reuse: 'three weeks' };
    const isNoteShown = call !== null && isLookingAhead;
    setText(stock.note, isNoteShown ? notes[call] ?? '' : '');
    const noteX = call === 'sync' ? right : call === 'reuse' ? live + 7 : chosen + 13;
    set(stock.note, { x: noteX, y: call === 'sync' ? middle - height / 2 - 4 : middle + 4, 'text-anchor': call === 'sync' ? 'end' : 'start' });
  }

  function drawOutage(layout: Layout, { day, zoom }: ChartFrame) {
    const isShown = day >= OUTAGE_DAY && zoom > 0.5;
    const outageX = layout.x(OUTAGE_DAY);
    const visibility = isShown ? 'visible' : 'hidden';
    set(outage.line, { x1: outageX, x2: outageX, y1: layout.y(100), y2: layout.axisY, visibility, opacity: `${near(zoom)}` });
    set(outage.label, { x: outageX - 6, y: layout.y(100) + 11, visibility, opacity: `${near(zoom)}` });
    setText(outage.label, 'Cloud outage');
  }

  return (frame: ChartFrame): Layout => {
    const layout = layoutOf(frame.size, frame.zoom);
    set(root, {
      width: frame.size.width,
      height: frame.size.height,
      class: layout.isTight ? 'tight' : '',
    });
    drawFrame(layout, frame);
    drawLine(layout, frame);
    drawRows(layout, frame);
    drawStock(layout, frame);
    drawOutage(layout, frame);
    return layout;
  };
}
