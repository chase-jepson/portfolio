import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  agentSummary,
  formatElapsed,
  formatReset,
  messageStatus,
  rotatedLabel,
  rotationNote,
  splitHandoffLine,
} from '../../src/demos/corc/labels';
import { stateAt } from '../../src/demos/corc/reducer';
import { parseScript } from '../../src/demos/corc/script';
import scriptJson from '../../src/demos/corc/script.json';
import type { MessageView } from '../../src/demos/corc/types';

const message = (change: Partial<MessageView>): MessageView => ({
  id: 'm1',
  from: 'a',
  to: 'c',
  body: 'Hello?',
  state: 'queued',
  heldReason: null,
  ackLine: null,
  ackPending: false,
  ackDueMs: null,
  ...change,
});

describe('formatElapsed', () => {
  it('writes the time since launch the way the native header does', () => {
    expect(formatElapsed(0)).toBe('0s');
    expect(formatElapsed(59_999)).toBe('59s');
    expect(formatElapsed(60_000)).toBe('1m');
    expect(formatElapsed(48 * 60_000)).toBe('48m');
    expect(formatElapsed(65 * 60_000)).toBe('1h 05m');
  });
});

describe('formatReset', () => {
  it('writes the time until a usage window resets', () => {
    expect(formatReset(130)).toBe('2h 10m');
    expect(formatReset(95)).toBe('1h 35m');
    expect(formatReset(45)).toBe('0h 45m');
  });
});

describe('messageStatus', () => {
  it('uses plain words for each state', () => {
    expect(messageStatus(message({}))).toBe('Waiting');
    expect(messageStatus(message({ state: 'delivered' }))).toBe('Delivered');
    expect(messageStatus(message({ state: 'acknowledged' }))).toBe('Confirmed');
  });

  it('says why a held message waits', () => {
    expect(messageStatus(message({ heldReason: 'rotation in progress' }))).toBe(
      'Waiting · rotation in progress',
    );
  });
});

describe('agentSummary', () => {
  const script = parseScript(scriptJson);
  it.each([
    [0, '4 agents working'],
    [4_800, '3 agents working · 1 waiting'],
    [37_000, '3 agents working · 1 idle'],
    [40_200, '1 agent working · 3 idle'],
    [45_000, '4 agents idle'],
  ])('counts what the panes show at %i ms', (ms, text) => {
    expect(agentSummary(stateAt(script, [], ms))).toBe(text);
  });
});

describe('rotatedLabel', () => {
  it('reads out the rotation count', () => {
    expect(rotatedLabel(1)).toBe('Rotated once');
    expect(rotatedLabel(3)).toBe('Rotated 3 times');
  });
});

describe('splitHandoffLine', () => {
  it('splits the field name from its text at the first colon only', () => {
    expect(splitHandoffLine('Next: Ship 2.4: the notes')).toEqual({
      field: 'Next:',
      text: 'Ship 2.4: the notes',
    });
  });

  it('keeps a line with no field name whole', () => {
    expect(splitHandoffLine('No field here')).toEqual({ field: '', text: 'No field here' });
  });
});

describe('palette', () => {
  const css = readFileSync('src/demos/corc/corc.css', 'utf8');
  const token = (name: string): string => {
    const value = css.match(new RegExp(`--corc-${name}:\\s*(#[0-9a-f]{6})`))?.[1];
    if (!value) throw new Error(`--corc-${name} is missing`);
    return value;
  };
  const luminance = (hex: string): number => {
    const channels = [1, 3, 5].map((at) => {
      const c = parseInt(hex.slice(at, at + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  };
  const contrast = (a: string, b: string): number => {
    const [hi, lo] = [luminance(token(a)), luminance(token(b))].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };

  it.each([
    ['text', 'bg'],
    ['text', 'card'],
    ['text', 'info'],
    ['text', 'ask'],
    ['text', 'sent'],
    ['text', 'line'],
    ['muted', 'bg'],
    ['muted', 'card'],
    ['ok', 'bg'],
    ['ok', 'card'],
    ['warning', 'bg'],
    ['warning', 'card'],
    ['critical-text', 'card'],
    ['claude', 'chip'],
    ['codex', 'chip'],
    ['on-accent', 'accent'],
    ['on-accent', 'warning'],
  ])('%s on %s meets WCAG AA', (text, surface) => {
    expect(contrast(text, surface)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('rotationNote', () => {
  it('says what a rotation does, before the first one and after any', () => {
    expect(rotationNote(0)).toContain('A rotation moves the task to a fresh session.');
    expect(rotationNote(1)).toBe(
      'A rotation hands the task to a fresh session, with an almost empty context.',
    );
    expect(rotationNote(3)).toBe(rotationNote(1));
  });
});
