import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import index from '../../src/demos/chido/data/index.json';
import { PHASE_ORDER, type ExerciseType } from '../../src/demos/chido/lib/session';

const source = readFileSync('src/content/projects/chido-guey.md', 'utf8');

function field(name: string): string {
  const text = new RegExp(`^${name}: >-\\n((?: {2}.*\\n)+)`, 'm').exec(source)?.[1];
  if (text === undefined) throw new Error(`chido-guey.md has no ${name}`);
  return text.replace(/\s+/g, ' ').trim();
}

const PHASE_WORDS: Record<ExerciseType, string> = {
  flashcard: 'flashcards',
  multipleChoice: 'multiple choice',
  listeningMatch: 'listening',
  speakCompare: 'speaking',
  fillBlank: 'fill-in-the-blank',
};

describe('chido project copy', () => {
  test('the summary names the lesson phases in the demo’s order, speaking included', () => {
    const summary = field('demoSummary');
    const places = PHASE_ORDER.map((phase) => summary.indexOf(PHASE_WORDS[phase]));
    expect(places.every((place) => place >= 0), PHASE_ORDER.join(', ')).toBe(true);
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(field('demoCaption') + summary).not.toMatch(/no speaking/i);
  });

  test('the speaking choice uses the words on the demo’s own buttons', () => {
    const buttons = readFileSync('src/demos/chido/ui/SpeakChoice.tsx', 'utf8');
    expect(field('demoSummary')).toContain('“Pretend I said it.”');
    expect(buttons).toContain('Pretend I said it');
    expect(field('demoSummary')).toContain('microphone');
  });

  test('the first topic is the one the summary starts with', () => {
    expect(index.topics[0].title).toBe('CDMX Slang');
    expect(field('demoSummary')).toContain('starting with CDMX slang');
  });

  test('Hangman eats a taco, and no person shows in the copy', () => {
    expect(field('demoSummary')).toContain('bite out of a taco');
    expect(source).not.toMatch(/\b(hanged|person|figure|gallows|noose)\b/i);
  });
});
