import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { AstroIntegration } from 'astro';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import thirdPartyNotices, { NOTICES, noticeOf, noticesText, packageFolder } from '../../src/integrations/third-party-notices';

const vite = createRequire(realpathSync('node_modules/astro/package.json')).resolve('vite');
const { build } = (await import(vite)) as { build(config: object): Promise<unknown> };

let dir = '';
const put = (file: string, text: string) => {
  mkdirSync(dirname(join(dir, file)), { recursive: true });
  writeFileSync(join(dir, file), text);
};
const addPackage = (name: string, license?: string) => {
  put(`node_modules/${name}/package.json`, JSON.stringify({ name, version: '1.2.3', main: 'index.js', type: 'module' }));
  put(`node_modules/${name}/index.js`, `export const word = ${JSON.stringify(`from ${name}`)};\n`);
  if (license) put(`node_modules/${name}/LICENSE`, license);
};

async function notices(): Promise<string> {
  const { hooks } = thirdPartyNotices() as AstroIntegration;
  const plugins: unknown[] = [];
  const updateConfig = ({ vite }: { vite: { plugins: unknown[] } }) => void plugins.push(...vite.plugins);
  hooks['astro:config:setup']!({ updateConfig } as never);
  await build({ root: dir, configFile: false, logLevel: 'silent', plugins, build: { outDir: 'dist', rollupOptions: { input: join(dir, 'main.js') } } });
  hooks['astro:build:done']!({ dir: new URL(`file://${dir}/dist/`), logger: { info: () => {} } } as never);
  return readFileSync(join(dir, 'dist', NOTICES), 'utf8');
}

beforeEach(() => void (dir = realpathSync(mkdtempSync(join(tmpdir(), 'notices-')))));
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('the notices follow the bundle', () => {
  test('a bundled package is named with its license, also one with a scope, and an unused one is not', async () => {
    addPackage('plain-words', 'License of plain-words');
    addPackage('@sample/kit', 'License of the kit');
    addPackage('never-used', 'License of never-used');
    put('main.js', "import { word } from 'plain-words';\nimport('@sample/kit').then((kit) => console.log(word, kit.word));\n");
    const text = await notices();
    for (const part of ['plain-words 1.2.3', 'License of plain-words', '@sample/kit 1.2.3', 'License of the kit', 'Lucide icons 0.462']) expect(text).toContain(part);
    expect(text).not.toContain('never-used');
  });

  test('a bundled package without a license file stops the build', async () => {
    addPackage('no-license');
    put('main.js', "import { word } from 'no-license';\nconsole.log(word);\n");
    await expect(notices()).rejects.toThrow('no-license is in the build and has no license file');
  });
});

test('the folder of a package is the last one in the path, and the site’s own code has none', () => {
  expect(packageFolder('/x/node_modules/.pnpm/a@1/node_modules/@b/c/dist/d.js')).toBe('/x/node_modules/.pnpm/a@1/node_modules/@b/c');
  expect(packageFolder('/x/node_modules/a/index.js')).toBe('/x/node_modules/a');
  expect(packageFolder('/x/src/a.ts')).toBeNull();
});

test('a package that two bundles share is listed once', () => {
  const preact = noticeOf('node_modules/preact');
  expect(noticesText([preact, preact]).match(/^preact /gm)).toHaveLength(1);
  expect(preact.license).toMatch(/Copyright \(c\) 2015-present Jason Miller[\s\S]*Permission is hereby granted/);
});
