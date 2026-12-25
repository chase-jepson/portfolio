import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { CLOSING_LINES, pauseLines, rotateLines, windDownLines, type Line } from '../../src/components/skills/demo/transcripts';

interface Step {
  kind: string;
  text?: string;
  command?: string;
  exit_code?: number;
  output?: Record<string, unknown>;
}
const research: { scenes: { id: string; steps: Step[] }[] } = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '../fixtures/skills/demo-scenes.json'), 'utf8'),
);
const stepsOf = (id: string) => research.scenes.find((scene) => scene.id === id)!.steps;

const asShown = ({ command, exit_code, output }: Step) => ({
  command,
  output: [
    ...(exit_code ? [`Error: Exit code ${exit_code}`] : []),
    Object.entries(output!)
      .map(([key, value]) => `${JSON.stringify(key)}: ${JSON.stringify(value, null, 2)}`)
      .join(',\n'),
  ].join('\n'),
  failed: exit_code !== 0,
});
const scriptLines = (lines: readonly Line[]) =>
  lines.flatMap((line) =>
    line.kind === 'script' ? [{ command: line.command, output: line.output, failed: line.failed === true }] : [],
  );

it.each([
  ['rotate', rotateLines, 1],
  ['wind-down', windDownLines, 3],
  ['pause', pauseLines, 4],
] as const)('every script line of /%s is real output, in the order it ran', (id, lines, count) => {
  const real = stepsOf(id).filter(({ kind }) => kind === 'script_output').map(asShown);
  const shown = scriptLines(lines);
  expect(shown).toHaveLength(count);
  const places = shown.map((line) => real.findIndex((one) => JSON.stringify(one) === JSON.stringify(line)));
  expect(places).not.toContain(-1);
  expect(places).toEqual([...places].sort((a, b) => a - b));
});

it('the closing lines of /rotate are the research’s own words', () => {
  const said = stepsOf('rotate').map(({ text }) => text);
  for (const line of Object.values(CLOSING_LINES)) expect(said).toContain(line);
});
