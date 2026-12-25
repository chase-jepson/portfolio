import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { expect, test } from 'vitest';
import { contentEntries, sitePages } from '../../scripts/site-pages.mjs';

function folderWith(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'site-pages-'));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

const INVENTED = {
  'src/pages/index.astro': '',
  'src/pages/about.astro': '',
  'src/pages/404.astro': '',
  'src/pages/work/index.astro': '',
  'src/pages/work/[slug].astro': '',
  'src/pages/demos/shelf/index.astro': '',
  'src/content/projects/shelf-counter.md': '---\nkind: work\ntitle: Shelf counter\n---\n\n## Why it matters\n\nx\n\n---\n',
  'src/content/projects/pocket-radio.md': "---\nkind: project\ntitle: 'Pocket: radio'\n---\n",
  'src/content/projects/notes.txt': 'not a page',
};

test('lists every page from the folders, without the 404 page, the demos, and the page templates', () => {
  expect(sitePages(folderWith(INVENTED))).toEqual([
    '/', '/about/', '/work/', '/work/pocket-radio/', '/work/shelf-counter/',
  ]);
});

test('reads the front matter of every project file', () => {
  expect(contentEntries(folderWith(INVENTED))).toEqual([
    { slug: 'pocket-radio', kind: 'project', title: 'Pocket: radio' },
    { slug: 'shelf-counter', kind: 'work', title: 'Shelf counter' },
  ]);
});

test('finds the real pages of this site', () => {
  expect(sitePages()).toEqual(expect.arrayContaining([
    '/', '/about/', '/skills/', '/work/', '/work/landrace-ops/', '/work/use-ai/', '/work/chido-guey/', '/work/corc/',
  ]));
});
