export type LineKey = 'actual' | 'goal' | 'projected' | 'forecast';

export const FORECAST_LOOK = {
  title: 'Case Activations and Forecasted Projections',
  plain: 'Year-end launch forecast',
  lines: [
    { key: 'actual', label: 'activations', name: 'Actual', color: '#569e38', dash: '' },
    { key: 'forecast', label: 'forecast_projections', name: 'Forecast', color: '#65a027', dash: '3 3' },
    { key: 'goal', label: 'goal', name: 'Goal', color: '#4398d2', dash: '8 3' },
    { key: 'projected', label: 'projected', name: 'Promised', color: '#a882c3', dash: '9 3 2 3' },
  ] satisfies { key: LineKey; label: string; name: string; color: string; dash: string }[],
  quiet: '#e4e5e5',
  lineWidth: 2.2,
  axis: { max: 125, step: 25 },
} as const;

export const LATER_DASH = '0.1 5';

export const lineSample = (color: string, dash: string): string =>
  `<svg class="sample" viewBox="0 0 19 5" aria-hidden="true" style="color:${color}"><path d="M0 2.5H19" stroke="currentColor" stroke-width="3"${dash ? ` stroke-dasharray="${dash}"${dash === LATER_DASH ? ' stroke-linecap="round"' : ''}` : ''}/></svg>`;

export const BREAK_EVEN_LOOK = {
  title: 'Cases Slug Linear',
  plain: 'Break-even line',
  line: '#569e38',
  lineWidth: 2.2,
  tick: 4.4,
} as const;

export const DOMO = { grid: '#d3d3d2', text: '#54585a', textSize: 11.7 } as const;
