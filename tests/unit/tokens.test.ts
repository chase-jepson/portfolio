import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const css = readFileSync('src/styles/tokens.css', 'utf8');

function token(name: string): string {
  const match = css.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i'));
  if (!match) throw new Error(`--${name} is not a hex color in tokens.css`);
  return match[1];
}

test('muted and accent text meet WCAG AA on both paper colors', () => {
  for (const paper of [token('paper'), token('paper-2')]) {
    expect(contrast(token('muted'), paper)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(token('accent'), paper)).toBeGreaterThanOrEqual(4.5);
  }
});

test('tokens.css holds the approved muted and accent values', () => {
  expect(token('muted')).toBe('#73695d');
  expect(token('accent')).toBe('#ac4f28');
});
