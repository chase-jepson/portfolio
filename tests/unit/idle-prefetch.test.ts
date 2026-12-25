import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import idlePrefetch from '../../src/integrations/idle-prefetch';

const SCRIPT = '<script type="module" src="/_astro/page.AAAA1111.js"></script>';
const OWN = '<script type="module" src="/_astro/app.BBBB2222.js"></script>';
let dir = '';
const put = (file: string, text: string) => {
  mkdirSync(join(dir, file, '..'), { recursive: true });
  writeFileSync(join(dir, file), text);
};
const read = (file: string) => readFileSync(join(dir, file), 'utf8');
const finish = () => idlePrefetch().hooks['astro:build:done']!({ dir: new URL(`file://${dir}/`), logger: { info: () => {} } } as never);

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'idle-prefetch-'));
  put('_astro/page.AAAA1111.js', 'a.dataset.astroPrefetch');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

test('a demo without a marked link loses the script and nothing else, and every other page keeps it', () => {
  put('demos/x/index.html', `<head>${SCRIPT}${OWN}</head>`);
  put('demos/linked/index.html', `<head>${SCRIPT}</head><a href="/work/" data-astro-prefetch>Work</a>`);
  put('work/index.html', `<head>${SCRIPT}</head>`);
  finish();
  expect(read('demos/x/index.html')).toBe(`<head>${OWN}</head>`);
  expect(read('demos/linked/index.html')).toContain(SCRIPT);
  expect(read('work/index.html')).toContain(SCRIPT);
});

test('the build stops when the script is another one, or is gone', () => {
  put('demos/x/index.html', '<head></head>');
  expect(finish).toThrow(/no demo page had the script/);
  put('demos/x/index.html', `<head>${SCRIPT}</head>`);
  put('_astro/page.AAAA1111.js', 'somethingElse()');
  expect(finish).toThrow(/is not the prefetch script/);
});
