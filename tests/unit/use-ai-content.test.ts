import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const file = readFileSync('src/content/projects/use-ai.md', 'utf8');
const [, front = '', body = ''] = file.split('---\n', 3) as [string, string?, string?];
const field = (name: string) =>
  front.match(new RegExp(`^${name}: >-\\n((?:  .*\\n?)+)`, 'm'))?.[1]?.replace(/\n\s*/g, ' ').trim() ?? '';

describe('Use AI project copy', () => {
  it('demoCaption says the data is invented and names the real app', () => {
    const caption = field('demoCaption');
    expect(caption).toMatch(/invented/i);
    expect(caption).toMatch(/real/i);
  });

  it('demoSummary describes the three cards, their plans, and the controls', () => {
    const summary = field('demoSummary');
    for (const text of ['Claude', 'Codex', 'Personal on Max (5x)', 'Work on Pro', 'Side projects on Plus', 'Settings']) {
      expect(summary, text).toContain(text);
    }
  });

  it('demoSummary does not call a provider heading plus a label a card title', () => {
    expect(field('demoSummary')).not.toContain('·');
  });

  it('write-up names the plans, the warnings, and the read-only login', () => {
    for (const words of ['personal and work', '75% and 90%', 'Keychain', '5-hour clock']) expect(body, words).toContain(words);
  });

  it('demoSummary names the ⌘ shortcuts, because Escape works in the demo too', () => {
    expect(field('demoSummary')).toContain('the ⌘ shortcuts');
  });

  it('the highlights leave the settings out: no pings, no thresholds', () => {
    const highlights = file.slice(file.indexOf('\nhighlights:'), file.indexOf('\ndemo:'));
    expect(highlights).toContain('Inspired Corc');
    expect(highlights).not.toMatch(/pings|threshold/i);
  });

  it('has no real data', () => {
    expect(file).not.toMatch(/\S+@\S+/);
    expect(file).not.toContain('/Users/');
  });
});
