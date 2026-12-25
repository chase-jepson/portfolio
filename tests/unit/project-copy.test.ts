import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { parse } from 'yaml';
import { finalText, type Highlight } from '../../src/lib/highlight';

function readProject(slug: string) {
  const source = readFileSync(`src/content/projects/${slug}.md`, 'utf8');
  const [, front = '', body = ''] = source.split('---\n', 3);
  const data = parse(front) as { summary: string; highlights: Highlight[] };
  const [why = '', how = ''] = body.split('## How it works');
  const paragraphs = (text: string) => text.replace('## Why it matters', '').trim().split('\n\n');
  return {
    summary: data.summary,
    highlights: data.highlights.map((highlight) => `${finalText(highlight)} ${highlight.label}`),
    why: paragraphs(why),
    how: paragraphs(how),
  };
}

describe('Landrace Ops', () => {
  const { summary, highlights, why, how } = readProject('landrace-ops');

  test('the academy leads the summary and the highlights', () => {
    expect(summary).toBe('A training academy and market scans for dispensary operators.');
    expect(highlights).toEqual([
      '16 academy courses',
      '429 lessons',
      'Up to 10 nearby dispensaries compared',
      '8 scoring dimensions',
    ]);
  });

  test('"Why it matters" asks about training first, then "How it works" answers in the same order', () => {
    expect(why[0]).toMatch(/^How do I train my staff well\? How does my menu compare with the stores around me\? Landrace Ops answers both\./);
    expect(how[0]).toMatch(/^\*\*Operations Academy\*\* came first/);
    expect(how[1]).toMatch(/^\*\*Market Scan\*\* compares/);
  });

  test('says that the stores are invented and the scoring is simplified', () => {
    expect(how.at(-1)).toBe('In this demo the stores are invented, the lessons are abridged and the scoring is simplified.');
  });
});

describe('Chido Güey', () => {
  test('the last highlight says that progress syncs', () => {
    expect(readProject('chido-guey').highlights.at(-1)).toBe('iPhone, iPad + Mac progress syncs across all three');
  });

  test('the write-up says what the name means, with no hedge', () => {
    expect(readProject('chido-guey').why[0]).toMatch(/ Even the name is slang\. It means "Cool, dude\."$/);
  });
});

describe('Corc the Cyborg', () => {
  test('the last highlight names the three problems that the write-up explains', () => {
    const { highlights, why } = readProject('corc');
    expect(highlights.at(-1)).toBe('3 problems context, messages, limits');
    for (const problem of ['three ways', 'context', "can't talk to each other", 'usage limit', 'all three']) {
      expect(why[0]).toContain(problem);
    }
  });

  test('the highlights say what it does and that it is in use, not how it is packaged', () => {
    const { highlights } = readProject('corc');
    expect(highlights).toContain('In use in my own work today');
    expect(highlights.join()).not.toMatch(/packages/);
  });

  test('the rotation highlight says that it works, not that the app is released', () => {
    expect(readProject('corc').highlights[1]).toBe('Works today Claude session rotation');
  });

  test('says what is not released and what stays off', () => {
    expect(readProject('corc').how).toContain('**Still in progress:** the code is public, but there is no download yet. Rotation and messages for Codex stay off by default while I test them.');
  });
});

describe('results lead the highlights', () => {
  test.each([
    ['go-live-forecast', 'Q2 2023 business review that used the forecast'],
    ['customer-health-score', 'A blind spot found by checking customers we had lost'],
    ['prompt-to-product', '3 features here, live for every customer'],
    ['use-ai', 'Less than a day to build it'],
  ])('%s', (slug, first) => {
    expect(readProject(slug).highlights[0]).toBe(first);
  });
});

describe('Use AI', () => {
  test('claims only that it never logs out the Claude login it reads', () => {
    expect(readProject('use-ai').how.at(-2)).toContain("it only reads the Claude login from the Mac's Keychain, so it can never log me out.");
  });
});
