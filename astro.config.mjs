import preact from '@astrojs/preact';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import { cspHeaders } from './scripts/csp-headers.mjs';
import sitemap from './scripts/sitemap.mjs';
import idlePrefetch from './src/integrations/idle-prefetch.ts';
import islandPreload from './src/integrations/island-preload.ts';
import previewPages from './src/integrations/preview-pages.ts';
import thirdPartyNotices from './src/integrations/third-party-notices.ts';

export default defineConfig({
  site: 'https://chasejepson.com',
  trailingSlash: 'always',
  build: { inlineStylesheets: 'auto' },
  prefetch: { defaultStrategy: 'hover' },
  integrations: [
    preact({ compat: true, include: ['src/demos/**/*.tsx'] }),
    previewPages(),
    idlePrefetch(),
    islandPreload({ skip: ['/demos/bulk-price-update/'] }),
    cspHeaders(),
    sitemap(),
    thirdPartyNotices(),
  ],
  vite: { plugins: [tailwindcss()], worker: { format: 'es' } },
});
