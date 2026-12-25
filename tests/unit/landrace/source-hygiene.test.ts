import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import { isPrivateDataMissing, parsePrivateData } from '../helpers/private-data';
import { REAL_WORDS, cat, markersIn, platformsIn, type Words } from './markers';
import { walk } from './walk';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));

const COMMENT_PATTERN = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g;
const TRACKER_PATTERNS = [/#\d{2,}/, /PR \d/, /issue #/i];
const COMMENT_EXTENSIONS = new Set(['.ts', '.tsx', '.astro', '.mjs', '.js']);

export function scanText(extension: string, text: string, words: Words = REAL_WORDS): string[] {
  const findings = [...platformsIn(text, words).slice(0, 1), ...markersIn(text, words)];
  if (COMMENT_EXTENSIONS.has(extension)) {
    for (const comment of text.match(COMMENT_PATTERN) ?? []) {
      if (TRACKER_PATTERNS.some((p) => p.test(comment))) findings.push('issue or PR reference in a comment');
    }
  }
  return findings;
}

export function scanPath(relativePath: string, words: Words = REAL_WORDS): string[] {
  return platformsIn(relativePath, words).length > 0 ? ['platform name in file or folder name'] : [];
}

const isUnderLandraceTests = (file: string) =>
  relative(join(ROOT, 'tests'), file).split(sep).some((part) => /^landrace/i.test(part));

function collectFiles(root: string): string[] {
  const direct = ['src/demos/landrace', 'src/pages/demos/landrace', 'src/components/project/landrace', 'scripts/landrace']
    .flatMap((d) => walk(join(root, d)));
  const tests = walk(join(root, 'tests')).filter((f) => relative(join(root, 'tests'), f).split(sep).some((p) => /^landrace/i.test(p)));
  const single = ['src/content/projects/landrace-ops.md'].map((f) => join(root, f)).filter(existsSync);
  return [...direct, ...tests, ...single];
}

export function scanFiles(root: string, files: string[], words: Words = REAL_WORDS): string[] {
  return files.flatMap((file) => {
    const rel = relative(root, file);
    const text = readFileSync(file, 'utf8');
    return [...scanPath(rel, words), ...scanText(extname(file), text, words)].map((f) => `${rel}: ${f}`);
  });
}

describe('demo source hygiene', () => {
  const files = collectFiles(ROOT);

  test('the scan covers the demo, script, and test files', () => {
    const rel = files.map((f) => relative(ROOT, f));
    expect(rel.some((f) => f.startsWith('src/demos/landrace/fixture/'))).toBe(true);
    expect(rel.some((f) => f.startsWith('scripts/landrace/'))).toBe(true);
    expect(rel.some((f) => f.startsWith('tests/unit/landrace/'))).toBe(true);
    expect(rel).toContain('tests/unit/landrace/source-hygiene.test.ts');
  });

  test.skipIf(isPrivateDataMissing)('no scanned file or file name leaks', () => {
    expect(scanFiles(ROOT, files)).toEqual([]);
    expect(isUnderLandraceTests(join(ROOT, 'tests/unit/landrace/x.ts'))).toBe(true);
  });
});

describe('the scanner catches planted leaks', () => {
  const [a, b, c] = ['quibblex', 'zorvantic', 'mellorand'];
  const { rules } = parsePrivateData(JSON.stringify({ platforms: [a], vendorHashes: ['0'], rules: { markers: [{ label: 'secret term', pattern: 'plimsoll(?!_version)', catches: [] }] } }));
  const words: Words = { platforms: [a, b, c], markers: rules.markers! };
  const split = (word: string) => `${word.slice(0, 4)}-${word.slice(4)}`;

  test('one leak of each kind in a temp folder is found', () => {
    const dir = mkdtempSync(join(tmpdir(), 'landrace-hygiene-'));
    try {
      const planted: [string, string, string][] = [
        ['plain.ts', `export const x = '${a}';`, 'platform name'],
        ['hyphen.md', `Notes on ${split(b)} menus.`, 'platform name'],
        ['spaced.json', `{"note":"${c.slice(0, 4)} ${c.slice(4)}"}`, 'platform name'],
        ['upper.css', `/* ${a.toUpperCase()} */`, 'platform name'],
        ['marker.ts', 'const Plimsoll = 1;', 'secret term'],
        ['tracker.ts', cat('/', '/ fixes #3', '50'), 'issue or PR reference in a comment'],
        ['tracker.astro', cat('<!', '-- see PR 1', '2 -->'), 'issue or PR reference in a comment'],
      ];
      for (const [name, text] of planted) writeFileSync(join(dir, name), text);
      mkdirSync(join(dir, `${b}-notes`));
      writeFileSync(join(dir, `${b}-notes`, 'clean.txt'), 'harmless text');
      const found = scanFiles(dir, walk(dir), words);
      for (const [name, , label] of planted) expect(found, name).toContain(`${name}: ${label}`);
      expect(found.some((f) => f.includes('platform name in file or folder name'))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test('clean text and a versioned field name pass', () => {
    expect(scanText('.ts', 'plimsoll_version', words)).toEqual([]);
    expect(scanText('.ts', 'const color = "#ff00aa";', words)).toEqual([]);
    expect(scanText('.md', 'A plain sentence about a leaf and a deli.', words)).toEqual([]);
  });
});
