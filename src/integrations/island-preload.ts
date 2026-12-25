import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';

export type ChunkGraph = ReadonlyMap<string, readonly string[]>;

const ISLAND = /<astro-island\s[^>]*>/g;
const ISLAND_SCRIPT = /\s(?:component|renderer|before-hydration)-url="([^"]+)"/g;
const HEAD_END = '</head>';
const SCRIPT_FILE = /<script\b[^>]*\ssrc=/;

export function islandScripts(html: string): string[] {
  const islands = html.match(ISLAND) ?? [];
  return [...new Set(islands.flatMap((tag) => [...tag.matchAll(ISLAND_SCRIPT)].map(([, url]) => url!)))];
}

export function staticClosure(graph: ChunkGraph, entries: readonly string[]): string[] {
  const found = new Set(entries);
  for (const file of found) {
    const imports = graph.get(file);
    if (!imports) throw new Error(`island-preload: ${file} is not a chunk of the client build`);
    imports.forEach((imported) => found.add(imported));
  }
  return [...found];
}

export function withModulePreloads(html: string, hrefs: readonly string[]): string {
  const headEnd = html.indexOf(HEAD_END);
  if (headEnd === -1) throw new Error('island-preload: the page has no </head>');
  const firstScript = html.slice(0, headEnd).search(SCRIPT_FILE);
  const at = firstScript === -1 ? headEnd : firstScript;
  const links = hrefs.map((href) => `<link rel="modulepreload" href="${href}">`).join('');
  return `${html.slice(0, at)}${links}${html.slice(at)}`;
}

export function preloadIslands(html: string, graph: ChunkGraph, base: string): string {
  const entries = islandScripts(html).map((url) => {
    if (!url.startsWith(base)) throw new Error(`island-preload: ${url} is outside ${base}`);
    return url.slice(base.length);
  });
  if (entries.length === 0) return html;
  return withModulePreloads(html, staticClosure(graph, entries).map((file) => `${base}${file}`));
}

const addressOf = (file: string) => `/${file.split(sep).join('/')}`.replace(/index\.html$/, '');

export default function islandPreload({ skip = [] }: { skip?: readonly string[] } = {}): AstroIntegration {
  const graph = new Map<string, readonly string[]>();
  let base = '/';
  return {
    name: 'island-preload',
    hooks: {
      'astro:config:setup': ({ updateConfig }) => {
        updateConfig({
          vite: {
            plugins: [{
              name: 'island-preload:chunk-graph',
              apply: 'build',
              applyToEnvironment: (environment) => environment.name === 'client',
              writeBundle(_options, bundle) {
                for (const output of Object.values(bundle)) {
                  if (output.type === 'chunk') graph.set(output.fileName, output.imports);
                }
              },
            }],
          },
        });
      },
      'astro:config:done': ({ config }) => {
        base = config.base.endsWith('/') ? config.base : `${config.base}/`;
      },
      'astro:build:done': async ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        const files = (await readdir(root, { recursive: true })).filter((file) => file.endsWith('.html'));
        const gone = skip.filter((address) => !files.some((file) => addressOf(file) === address));
        if (gone.length > 0) throw new Error(`island-preload: no page to skip at ${gone.join(', ')}`);
        const pages = files.filter((file) => !skip.includes(addressOf(file)));
        const changed = await Promise.all(pages.map(async (page) => {
          const html = await readFile(join(root, page), 'utf8');
          const preloaded = preloadIslands(html, graph, base);
          if (preloaded === html) return false;
          await writeFile(join(root, page), preloaded);
          return true;
        }));
        logger.info(`modulepreload links added to ${changed.filter(Boolean).length} pages with islands`);
      },
    },
  };
}
