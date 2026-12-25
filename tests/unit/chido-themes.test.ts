import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { THEMES } from '../../src/demos/chido/lib/profile.ts';

const css = readFileSync(resolve(import.meta.dirname, '../../src/demos/chido/ui/app/themes.css'), 'utf8');

type Rgb = readonly [number, number, number];
type Rgba = readonly [...Rgb, number];
type Palette = ReadonlyMap<string, string>;

const TEXT = 4.5;
const SHAPE = 3;

function parseColor(value: string): Rgba {
  const hex = /^#([0-9a-f]{6})$/i.exec(value);
  if (hex) return [0, 2, 4].map((i) => Number.parseInt(hex[1].slice(i, i + 2), 16)).concat(1) as unknown as Rgba;
  const rgb = /^rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)$/.exec(value);
  if (!rgb) throw new Error(`can't read the color "${value}"`);
  return rgb.slice(1).map(Number) as unknown as Rgba;
}
const over = ([r, g, b, a]: Rgba, below: Rgb): Rgb => [r, g, b].map((c, i) => c * a + below[i] * (1 - a)) as unknown as Rgb;
function luminance(color: Rgb): number {
  const [r, g, b] = color.map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: Rgb, b: Rgb): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

function variables(selector: string): [string, string][] {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`no rule for ${selector}`);
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('\n}', start));
  return [...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]);
}
function side(value: string, mode: 'light' | 'dark'): string {
  const both = /^light-dark\((.+)\)$/.exec(value)?.[1].split(/,\s*(?![^(]*\))/);
  return both ? both[mode === 'light' ? 0 : 1] : value;
}
const chido: Palette = new Map(variables(':root'));
const green = (mode: 'light' | 'dark'): Palette =>
  new Map([...chido, ...variables(":root[data-theme='system']").map(([name, value]) => [name, side(value, mode)] as const)]);

const palettes: [string, Palette][] = [
  ['Chido Guey', chido],
  ['Verde Light, and System in light mode', green('light')],
  ['Forest Dark, and System in dark mode', green('dark')],
];

describe.each(palettes)('%s', (_name, palette) => {
  const raw = (name: string) => parseColor(palette.get(name) ?? `missing --${name}`);
  const bg = over(raw('bg'), [0, 0, 0]);
  const on = (name: string, below: Rgb = bg) => over(raw(name), below);
  const card = on('card');
  const surfaces: Record<string, Rgb> = {
    bg,
    card,
    'card-solid': on('card-solid'),
    'accent-soft on a card': on('accent-soft', card),
    'the tab bar': on('bar'),
    'the open tab': on('bar-on', on('bar')),
    'a field on a card': on('field', card),
    sidebar: on('sidebar'),
    'accent-fill': on('accent-fill'),
    'good-soft': on('good-soft'),
    'bad-soft': on('bad-soft'),
  };

  test.each<[string, string, number]>([
    ['text', 'bg', TEXT],
    ['text', 'card', TEXT],
    ['text', 'the tab bar', TEXT],
    ['text', 'a field on a card', TEXT],
    ['text', 'sidebar', TEXT],
    ['text-2', 'bg', TEXT],
    ['text-2', 'card', TEXT],
    ['text-2', 'card-solid', TEXT],
    ['text-2', 'sidebar', TEXT],
    ['text-2', 'a field on a card', TEXT],
    ['text-2', 'accent-soft on a card', TEXT],
    ['text', 'accent-soft on a card', TEXT],
    ['accent-text', 'bg', TEXT],
    ['accent-text', 'card', TEXT],
    ['accent-text', 'card-solid', TEXT],
    ['accent-text', 'accent-soft on a card', TEXT],
    ['accent-text', 'the open tab', TEXT],
    ['on-accent', 'accent-fill', TEXT],
    ['good', 'bg', TEXT],
    ['good', 'good-soft', TEXT],
    ['bad', 'bg', TEXT],
    ['bad', 'bad-soft', TEXT],
    ['accent', 'card', SHAPE],
    ['accent', 'accent-soft on a card', SHAPE],
    ['accent-text', 'a field on a card', SHAPE],
    ['control-line', 'bg', SHAPE],
    ['control-line', 'card', SHAPE],
  ])('%s on %s has a contrast of at least %s', (color, surface, least) => {
    expect(contrast(on(color, surfaces[surface]), surfaces[surface])).toBeGreaterThanOrEqual(least);
  });
});

test('every theme has its styles', () => {
  for (const theme of THEMES.filter((id) => id !== 'chido')) expect(css).toContain(`:root[data-theme='${theme}'] {`);
});
