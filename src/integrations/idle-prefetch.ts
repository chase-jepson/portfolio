import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';

const PAGE_SCRIPT = /<script type="module" src="\/(_astro\/page\.[\w-]+\.js)"><\/script>/g;
const MARK = 'data-astro-prefetch';

export const withoutIdlePrefetch = (html: string): string => (html.includes(MARK) ? html : html.replace(PAGE_SCRIPT, ''));

export default function idlePrefetch(): AstroIntegration {
  return {
    name: 'idle-prefetch',
    hooks: {
      'astro:build:done': ({ dir, logger }) => {
        const root = fileURLToPath(dir);
        const pages = readdirSync(join(root, 'demos'), { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.html')).map((file) => join(root, 'demos', file));
        const scripts = new Set(pages.flatMap((page) => [...readFileSync(page, 'utf8').matchAll(PAGE_SCRIPT)].map(([, file]) => file!)));
        for (const script of scripts) {
          if (!/astroPrefetch/.test(readFileSync(join(root, script), 'utf8'))) throw new Error(`idle-prefetch: ${script} is not the prefetch script`);
        }
        const changed = pages.filter((page) => {
          const html = readFileSync(page, 'utf8');
          const lean = withoutIdlePrefetch(html);
          if (lean !== html) writeFileSync(page, lean);
          return lean !== html;
        });
        if (changed.length === 0) throw new Error('idle-prefetch: no demo page had the script. Has Astro changed how it adds it?');
        logger.info(`prefetch script left out of ${changed.length} demo pages`);
      },
    },
  };
}
