import type { Manifest } from './receipt.ts';

export interface Change {
  status: string;
  path: string;
}

const PHOTO = /^src\/assets\/about\/[a-z0-9-]+-\d+\.jpg$/;
const LISTS = ['src/components/about/photos.json', 'src/components/about/moments.json'];

const isAllowed = ({ status, path }: Change) => (PHOTO.test(path) && /^[AMD]$/.test(status)) || (LISTS.includes(path) && status === 'M');

export const parseChanges = (diff: string): Change[] =>
  diff
    .split('\n')
    .filter(Boolean)
    .flatMap((line) => {
      const [status = '', ...paths] = line.split('\t');
      return paths.map((path) => ({ status, path }));
    });

export const otherChanges = (changes: readonly Change[]): string[] =>
  changes.filter((change) => !isAllowed(change)).map(({ status, path }) => `${status} ${path}`);

const ABOUT = 'about/index.html';
const HEADERS = '_headers';
const BUILT = /^_astro\/[^/]+$/;
const TEXT = /\.(html|css|m?js|json|txt|xml|svg)$|^_headers$/;
const BUILT_NAME = /[\w.@~-]+\.[a-z0-9]+/gi;

function reachedElsewhere(files: Manifest, read: (file: string) => string): Set<string> {
  const reached = new Set<string>();
  const queue = Object.keys(files).filter((file) => TEXT.test(file) && !BUILT.test(file) && file !== ABOUT);
  for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
    for (const [name] of read(file).matchAll(BUILT_NAME)) {
      const path = `_astro/${name}`;
      if (!(path in files) || reached.has(path)) continue;
      reached.add(path);
      if (TEXT.test(path)) queue.push(path);
    }
  }
  return reached;
}

export function otherBuiltChanges(before: Manifest, after: Manifest, read: (file: string) => string): string[] {
  const reached = reachedElsewhere(after, read);
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((file) => before[file] !== after[file] && file !== ABOUT && file !== HEADERS)
    .filter((file) => !BUILT.test(file) || reached.has(file))
    .toSorted();
}
