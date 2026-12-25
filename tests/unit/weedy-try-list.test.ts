import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const css = readFileSync('src/demos/weedy/weedy.css', 'utf8');

test('the Try list clips a long label, so that the demo cannot slide sideways on an iPhone', () => {
  const [, rules] = /^\.guide select \{([^}]*)\}/m.exec(css)!;
  expect(rules).toMatch(/^\s*overflow: clip;/m);
});
