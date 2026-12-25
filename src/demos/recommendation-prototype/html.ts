const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const esc = (text: string) => text.replace(/[&<>"']/g, (char) => ENTITIES[char]!);

export const each = <T>(items: readonly T[], view: (item: T, index: number) => string) => items.map(view).join('');

export const laneKey = (lane: string) => lane.toLowerCase().replace(/ /g, '-');

const COLORS: Record<string, string> = {
  'slate blue': '#6a7fa8', 'deep violet': '#5b3b8c', apricot: '#f2a65a', 'forest green': '#2f6b3a', lemon: '#f2d64b',
  gray: '#9a9a9a', red: '#c0392b', amber: '#d9902f', teal: '#2a9d8f', 'dusty pink': '#d8a7b1', silver: '#b8bcc2',
  'sky blue': '#7fb8e6', stone: '#a69f94', bronze: '#a0703c', yellow: '#f4c430', copper: '#b87333', 'ember orange': '#e2652b',
  cream: '#efe6cf', plum: '#7d3c6b', peach: '#f6b38e', 'dark brown': '#5a3a26', oat: '#d8c39a', white: '#f7f7f7',
  ginger: '#c9772f', orange: '#f08a24', navy: '#23395d', mint: '#8fd3b6', cedar: '#9b5b3a', clove: '#7a4a3a', blue: '#3b6fd8',
  fig: '#6e3b5c', 'dusk gray': '#6f7480', lime: '#9bd13b', citrus: '#f5a623', gold: '#d4af37', black: '#2b2b2b',
  green: '#3a9d4a', kraft: '#c4a27a', 'matte black': '#333333', steel: '#8a9199',
};
const SHAPES: [RegExp, string][] = [
  [/tube/, 'M13 4h6v24h-6z'],
  [/pod|cartridge|vape|battery/, 'M12 3h8v5h-1v21h-6V8h-1z'],
  [/bottle|can/, 'M13 3h6v5l3 4v17H10V12l3-4z'],
  [/bar|booklet/, 'M5 10h22v12H5z'],
  [/pouch|bag|packet|wrapper/, 'M8 6h16l-2 4 3 18H7l3-18z'],
  [/grinder/, 'M16 6a10 10 0 1 1 0 20 10 10 0 1 1 0-20z'],
  [/lighter/, 'M12 8h8v20h-8zM14 4h4v4h-4z'],
  [/jar|tin/, 'M9 7h14v4h1v17H8V11h1z'],
];

export function swatch(look: string): string {
  const [shape = '', color = ''] = look.split(', ');
  const path = SHAPES.find(([pattern]) => pattern.test(shape))?.[1] ?? 'M8 8h16v16H8z';
  const fill = COLORS[color] ?? '#9a9a9a';
  return `<svg class="sw" viewBox="0 0 32 32" aria-hidden="true"><path d="${path}" fill="${fill}"/></svg>`;
}
