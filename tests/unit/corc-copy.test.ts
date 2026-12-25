import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import answers from '../../src/demos/corc/answers.json';

const source = readFileSync('src/content/projects/corc.md', 'utf8');

function field(name: string): string {
  const text = new RegExp(`^${name}: >-\\n((?: {2}.*\\n)+)`, 'm').exec(source)?.[1];
  if (text === undefined) throw new Error(`corc.md has no ${name}`);
  return text.replace(/\s+/g, ' ').trim();
}

describe('corc project copy', () => {
  test('the caption says that it is scripted, and names two things to try on every screen', () => {
    expect(field('demoCaption')).toMatch(/Rotate a session in this scripted version, or ask Corc a question\./);
    expect(field('demoCaption')).not.toMatch(/minimize|move/);
  });

  test('the summary says that visitors can minimize the window, move Corc, and ask it questions', () => {
    const summary = field('demoSummary');
    for (const words of ['scripted and invented', 'minimize the window', 'move Corc', 'four ready-made questions']) {
      expect(summary).toContain(words);
    }
    expect(answers).toHaveLength(4);
    expect(summary).toMatch(/On a phone, the demo follows one Claude pane\.$/);
  });

  test('Corc is a toad, as in the app, on the page and in its answers', () => {
    expect(field('demoSummary')).toContain('toad');
    expect(JSON.stringify(answers)).toContain('toad');
    expect(source + JSON.stringify(answers)).not.toMatch(/frog/i);
  });
});
