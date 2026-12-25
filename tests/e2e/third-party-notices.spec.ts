import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { headersFor, parseRules } from '../../scripts/launch/header-rules';
import { listFiles } from './dist-files';

test.beforeEach(() => {
  test.skip(test.info().project.name !== 'desktop', 'reads dist/ once, not per device');
});

const NOTICES = 'dist/third-party-notices.txt';

test('the notices name every package that a script or style in the build comes from', () => {
  const titles = [...readFileSync(NOTICES, 'utf8').matchAll(/^={80}\n(.+) \S+\n={80}$/gm)].map(([, name]) => name);
  expect(titles).toEqual([
    '@astrojs/preact', '@astrojs/preact-renderer', '@open-spaced-repetition/srs-kit', '@preact/signals', '@preact/signals-core',
    'Lucide icons', 'astro', 'preact', 'tailwindcss', 'ts-fsrs', 'vite',
  ]);
});

test('each license that the notices point to is on the site, and robots.txt points to the notices', () => {
  const paths = [...readFileSync(NOTICES, 'utf8').matchAll(/^- .+: (\/\S+)$/gm)].map(([, path]) => path!);
  expect(paths).toHaveLength(5);
  for (const path of paths) expect(existsSync(join('dist', path)), path).toBe(true);
  expect(readFileSync('dist/robots.txt', 'utf8')).toContain('https://chasejepson.com/third-party-notices.txt');
});

test('browsers keep the fonts for good, and ask again for all others', () => {
  const rules = parseRules(readFileSync('dist/_headers', 'utf8'));
  const caching = (file: string) => headersFor(rules, file.slice('dist'.length).replace(/index\.html$/, ''))['cache-control'];
  const files = listFiles('dist');
  const hashed = files.filter((file) => file.startsWith('dist/_astro/'));
  expect(hashed.length).toBeGreaterThan(200);
  expect(hashed.filter((file) => !/[.-][\w-]{8}(?:_\w+)?\.\w+$/.test(file)), 'no hash in the name').toEqual([]);
  const fonts = hashed.filter((file) => file.endsWith('.woff2'));
  expect(fonts.length).toBeGreaterThan(0);
  expect(fonts.filter((file) => caching(file) !== 'public, max-age=31536000, immutable')).toEqual([]);
  expect(files.filter((file) => !fonts.includes(file) && caching(file) !== undefined)).toEqual([]);
});
