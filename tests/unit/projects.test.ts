import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { displayNumber, neighbors, splitSections } from '../../src/lib/projects';

const CONTENT_DIR = 'src/content/projects';
const PERSONAL_SLUGS = ['chido-guey', 'corc', 'landrace-ops', 'use-ai'];
const SLUGS = readdirSync(CONTENT_DIR)
  .filter((file) => file.endsWith('.md'))
  .map((file) => file.slice(0, -'.md'.length));
const kindOf = (slug: string) =>
  readFileSync(join(CONTENT_DIR, `${slug}.md`), 'utf8').match(/^kind: (\w+)$/m)?.[1];
const SECTION_ERROR =
  'project body must have exactly two H2 sections: Why it matters, How it works';

describe('displayNumber', () => {
  test('counts from one and pads to two digits', () => {
    expect(displayNumber(0)).toBe('01');
    expect(displayNumber(9)).toBe('10');
  });
});

describe('neighbors', () => {
  test('wraps around at both ends', () => {
    expect(neighbors(['a', 'b', 'c'], 0)).toEqual({ prev: 'c', next: 'b' });
    expect(neighbors(['a', 'b', 'c'], 2)).toEqual({ prev: 'b', next: 'a' });
  });
});

describe('splitSections', () => {
  test('returns each section without its heading', () => {
    const html =
      '<h2 id="why-it-matters">Why it matters</h2><p>A</p><h2 id="how-it-works">How it works</h2><p>B</p>';
    expect(splitSections(html)).toEqual({ why: '<p>A</p>', how: '<p>B</p>' });
  });

  test.each([
    ['one section', '<h2>Only one</h2><p>x</p>'],
    ['sections in the wrong order', '<h2>How it works</h2><p>B</p><h2>Why it matters</h2><p>A</p>'],
    [
      'a third section',
      '<h2>Why it matters</h2><p>A</p><h2>How it works</h2><p>B</p><h2>Extra</h2><p>C</p>',
    ],
    [
      'text before the first heading',
      '<p>lost</p><h2>Why it matters</h2><p>A</p><h2>How it works</h2><p>B</p>',
    ],
  ])('throws on %s', (_name, html) => {
    expect(() => splitSections(html)).toThrow(SECTION_ERROR);
  });
});

describe('project content files', () => {
  test('the four personal projects are projects, and everything else is work', () => {
    expect(SLUGS.filter((slug) => kindOf(slug) === 'project').sort()).toEqual(PERSONAL_SLUGS);
    expect(SLUGS.filter((slug) => !['project', 'work'].includes(kindOf(slug) ?? ''))).toEqual([]);
  });

  test.each(SLUGS)('%s has exactly the two write-up headings, in order', (slug) => {
    const raw = readFileSync(join(CONTENT_DIR, `${slug}.md`), 'utf8');
    expect(raw.match(/^## .*$/gm)).toEqual(['## Why it matters', '## How it works']);
  });
});
