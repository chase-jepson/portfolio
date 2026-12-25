import { html, Html } from '../salesforce/html';
import { FALL_STARTS, ticketRows } from './data';
import { PERIOD_DAYS, tenDayAverages, type Series } from './model';

const TOP = 240;
const STEP = 60;
const WIDTH = 600;
const HEIGHT = 200;
const round = (value: number) => Math.round(value * 10) / 10;
const y = (tickets: number) => round(HEIGHT - (tickets / TOP) * HEIGHT);

const rows = ticketRows();
const lineOf = (series: Series) => {
  const points = tenDayAverages(rows, series);
  return points.map((value, i) => `${i === 0 ? 'M' : 'L'}${round((i / (points.length - 1)) * WIDTH)} ${y(value)}`).join('');
};
const LINES: Record<Series, string> = { steady: lineOf('steady'), falling: lineOf('falling') };
const FALL_AT = (rows.findIndex(({ date }) => date === FALL_STARTS) / rows.length) * 100;
const HALF = (PERIOD_DAYS / rows.length) * 100;
const TICKS = Array.from({ length: TOP / STEP + 1 }, (_, i) => TOP - i * STEP);

export function usageChart(picked: Series | null): Html {
  const line = (series: Series) => {
    const look = picked === null ? '' : picked === series ? 'is-picked' : 'is-quiet';
    return `<path class="line ${series} ${look}" d="${LINES[series]}" vector-effect="non-scaling-stroke"/>`;
  };
  const order: Series[] = picked === 'steady' ? ['falling', 'steady'] : ['steady', 'falling'];
  const grid = TICKS.map((tick) => `<path class="grid" d="M0 ${y(tick)}H${WIDTH}" vector-effect="non-scaling-stroke"/>`).join('');
  return html`<div class="chart" role="img" aria-label="Tickets per day. Saltmarrow stays near the same level for 180 days. Moonmilk starts level with it, then falls from mid-June to less than half.">
    <div class="ticks">${TICKS.map((tick) => html`<span>${tick}</span>`)}</div>
    <div class="plot"><svg viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="none">${new Html(grid)}</svg>
      <svg class="lines" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="none">${new Html(order.map(line).join(''))}</svg>
      <i class="half" style="left:${HALF}%"></i><i class="fall" style="left:${FALL_AT}%"><span>Jun 12</span></i></div>
    <div class="periods"><span>Prior 90 days</span><span>Last 90 days</span></div>
  </div>`;
}
