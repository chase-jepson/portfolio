import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';

const LOOKS = [
  { dir: 'src/demos/kit/css', layer: 'kit', outside: ['fonts.css'], minFiles: 30 },
  { dir: 'src/demos/salesforce', layer: 'salesforce', outside: [], minFiles: 1 },
];

const isOnlyImportant = (rest: string) => [...rest.matchAll(/\{([^{}]*)\}/g)]
  .every(([, body]) => body!.split(';').map((each) => each.trim()).filter(Boolean).every((each) => each.endsWith('!important')));

function outsideTheLayer(css: string, layer: string) {
  const block = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*(@import[^;]+;\s*)*/, '').trim();
  if (!block.startsWith(`@layer ${layer} {`)) return block.slice(0, 60);
  let depth = 0;
  for (const [index, char] of [...block].entries()) {
    depth += char === '{' ? 1 : char === '}' ? -1 : 0;
    if (depth === 0 && char === '}') {
      const rest = block.slice(index + 1).trim();
      return isOnlyImportant(rest) ? '' : rest.slice(0, 60);
    }
  }
  return 'the layer block never closes';
}

describe.each(LOOKS)('the $layer layer', ({ dir, layer, outside, minFiles }) => {
  const files = readdirSync(dir).filter((name) => name.endsWith('.css') && !outside.includes(name));

  test('covers every stylesheet of the look', () => {
    expect(files.length).toBeGreaterThanOrEqual(minFiles);
  });

  test.each(files)('%s has every rule inside its layer', (name) => {
    expect(outsideTheLayer(readFileSync(join(dir, name), 'utf8'), layer)).toBe('');
  });
});

test.each(LOOKS)('$layer keeps its !important values outside its layer', ({ dir, layer, outside }) => {
  for (const name of readdirSync(dir).filter((each) => each.endsWith('.css') && !outside.includes(each))) {
    const css = readFileSync(join(dir, name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const start = css.indexOf(`@layer ${layer} {`);
    let depth = 0;
    let end = start;
    for (const [index, char] of [...css].entries()) {
      if (index < start) continue;
      depth += char === '{' ? 1 : char === '}' ? -1 : 0;
      if (depth === 0 && char === '}') {
        end = index;
        break;
      }
    }
    expect(css.slice(start, end), `${name}: !important inside the layer`).not.toContain('!important');
  }
});

test('kit fonts.css holds only @font-face rules', () => {
  const code = readFileSync('src/demos/kit/css/fonts.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  expect(code.replace(/@font-face\s*\{[^}]*\}/g, '').trim()).toBe('');
});
