import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import { PREVIEWS, previewPath } from '../components/previews/registry.ts';

const SCRIPT = /<script\b[^>]*><\/script>/g;

export default function previewPages(): AstroIntegration {
  return {
    name: 'preview-pages',
    hooks: {
      'astro:config:setup': ({ config, createCodegenDir, injectRoute }) => {
        const folder = fileURLToPath(new URL('components/previews/', config.srcDir));
        for (const [slug, component] of Object.entries(PREVIEWS)) {
          const entrypoint = new URL(`${slug}.astro`, createCodegenDir());
          const file = fileURLToPath(entrypoint);
          const from = relative(dirname(file), folder).split(sep).join('/');
          mkdirSync(dirname(file), { recursive: true });
          writeFileSync(
            file,
            `---\nimport Frame from '${from}/SceneFrame.astro';\nimport Scene from '${from}/${component}.astro';\n---\n\n<Frame><Scene /></Frame>\n`,
          );
          injectRoute({ pattern: previewPath(slug), entrypoint, prerender: true });
        }
      },
      'astro:build:done': ({ dir }) => {
        for (const slug of Object.keys(PREVIEWS)) {
          const file = new URL(`.${previewPath(slug)}index.html`, dir);
          writeFileSync(file, readFileSync(file, 'utf8').replace(SCRIPT, ''));
        }
      },
    },
  };
}
