import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';

export const NOTICES = 'third-party-notices.txt';

export interface Notice {
  name: string;
  version: string;
  license: string;
}

const COPIED = [{ name: 'Lucide icons', version: '0.462', file: '../demos/bulk-price-update/prototype/icons-license.txt' }];

const ELSEWHERE = [
  ['Jost, a font', '/fonts/OFL.txt'],
  ['Roboto, a font', '/demos/kit/roboto-license.txt'],
  ['Open Sans, a font', '/demos/go-live-forecast/open-sans-OFL.txt'],
  ['Hanken Grotesk, a font', '/demos/winston-reports/hanken-grotesk-license.txt'],
  ['Material Symbols, icons', '/demos/kit/icons-license.txt'],
] as const;

const LICENSE_FILES = ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'license', 'license.md'];
const BUILD_TOOLS_ONLY = /\n# Licenses of bundled dependencies[\s\S]*$/;

export function packageFolder(module: string): string | null {
  const at = module.lastIndexOf('/node_modules/');
  if (at === -1) return null;
  const [scope = '', name = ''] = module.slice(at + '/node_modules/'.length).split('/');
  return join(module.slice(0, at), 'node_modules', scope, scope.startsWith('@') ? name : '');
}

export function noticeOf(folder: string): Notice {
  const { name, version } = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')) as { name: string; version: string };
  const file = LICENSE_FILES.map((one) => join(folder, one)).find(existsSync);
  if (!file) throw new Error(`${NOTICES}: ${name} is in the build and has no license file`);
  return { name, version, license: readFileSync(file, 'utf8').replace(BUILD_TOOLS_ONLY, '').trim() };
}

export function noticesText(notices: readonly Notice[]): string {
  const once = [...new Map(notices.map((notice) => [`${notice.name} ${notice.version}`, notice])).entries()].toSorted(([a], [b]) => (a < b ? -1 : 1));
  return [
    'Open-source code and icons in this site, with their licenses.',
    '',
    'These files keep their license beside them:',
    ...ELSEWHERE.map(([what, path]) => `- ${what}: ${path}`),
    ...once.flatMap(([title, { license }]) => ['', '='.repeat(80), title, '='.repeat(80), '', license]),
    '',
  ].join('\n');
}

const resolve = createRequire(import.meta.url).resolve;
const folderOf = (module: string) => (module.startsWith('\0vite/') ? dirname(resolve('vite/package.json', { paths: [dirname(resolve('astro/package.json'))] })) : packageFolder(module));

type Bundle = Record<string, { type: string; modules?: Record<string, unknown> }>;

export const packagesIn = (bundle: Bundle): string[] =>
  Object.values(bundle).flatMap(({ modules = {} }) => Object.keys(modules).flatMap((module) => folderOf(module) ?? []));

function hasTailwind(root: string): boolean {
  const styles = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.css'));
  return styles.some((file) => readFileSync(join(root, file), 'utf8').includes('/*! tailwindcss v'));
}

export default function thirdPartyNotices(): AstroIntegration {
  const folders = new Set<string>();
  const collect = {
    name: 'third-party-notices:packages',
    apply: 'build' as const,
    generateBundle(_options: unknown, bundle: unknown) {
      packagesIn(bundle as Bundle).forEach((folder) => folders.add(folder));
    },
  };
  return {
    name: 'third-party-notices',
    hooks: {
      'astro:config:setup': ({ updateConfig }) => {
        updateConfig({
          vite: {
            plugins: [{ ...collect, applyToEnvironment: (environment) => environment.name === 'client' }],
            worker: { plugins: () => [collect] },
          },
        });
      },
      'astro:build:done': ({ dir, logger }) => {
        if (folders.size === 0) throw new Error(`${NOTICES}: the bundler named no package`);
        const copied = COPIED.map(({ name, version, file }) => ({ name, version, license: readFileSync(new URL(file, import.meta.url), 'utf8').trim() }));
        const styles = hasTailwind(fileURLToPath(dir)) ? [dirname(resolve('tailwindcss/package.json'))] : [];
        const notices = [...copied, ...[...folders, ...styles].map(noticeOf)];
        writeFileSync(fileURLToPath(new URL(NOTICES, dir)), noticesText(notices));
        logger.info(`${NOTICES} names ${notices.length} sets of code and icons`);
      },
    },
  };
}
