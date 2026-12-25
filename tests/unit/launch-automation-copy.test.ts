import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { parse } from 'yaml';
import { finalText, type Highlight } from '../../src/lib/highlight';

const [, front = '', body = ''] = readFileSync('src/content/projects/launch-automation.md', 'utf8').split('---\n');

test('the highlights show how the tools connect', () => {
  const { highlights } = parse(front) as { highlights: Highlight[] };
  expect(highlights.map((item) => finalText(item))).toEqual(['Still in use', '1 form', '1 word', 'Rocketlane']);
});

test('the page says what broke, how it showed, and what is off today', () => {
  expect(body).toContain('Every screen looked fine. The only clue was an error email.');
  expect(body).toContain('The migration and calendar automations are off.');
});
