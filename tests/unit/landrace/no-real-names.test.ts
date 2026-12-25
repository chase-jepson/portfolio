import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, test } from 'vitest';
import { LANDRACE_SEED, generateMarket } from '../../../src/demos/landrace/fixture/generate';
import {
  BLOCKLIST_PATH, BLOCKLIST_VERSION, MIN_DISTINCTIVE_TOKENS, MIN_EXACT_NAMES, MISSING_MESSAGE, REQUIRED_SOURCES,
  SALT, findBlocked, hashName, isGuardSkipped, loadBlocklist, normalizeName, tokensAndNgrams,
  type Blocklist, type BlocklistFile,
} from './name-guard';
import { stripAcademyProse, stripAllowedShapes } from './allowed-shapes';
import { walk } from './walk';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const VISITOR_FOLDERS = ['src/demos', 'src/pages/demos', 'public/demos', 'src/components/project/landrace'];
const VISITOR_FILES = ['src/content/projects/landrace-ops.md', 'src/components/previews/LandracePreview.astro'];
const BINARY_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif', '.ico', '.woff', '.woff2', '.pdf', '.zip', '.mp4']);
const visitorFiles = () => [
  ...VISITOR_FOLDERS.flatMap((d) => walk(join(ROOT, d))),
  ...VISITOR_FILES.map((f) => join(ROOT, f)).filter(existsSync),
].filter((f) => !BINARY_EXTENSIONS.has(extname(f)));
const CODE_SHAPES = [/\.astro\b/g, /\bAstro\.props\b/g];
const stripCodeShapes = (text: string) => CODE_SHAPES.reduce((acc, shape) => acc.replace(shape, ' '), text);
const HEX64 = /^[0-9a-f]{64}$/;

const skipped = isGuardSkipped();
let blocklist: Blocklist = { exactNames: new Set(), distinctiveTokens: new Set() };

test('the name guard reaches source data and inline UI from every demo', () => {
  const scanned = new Set(visitorFiles());
  const sources = ['src/demos', 'src/pages/demos', 'public/demos'].flatMap((dir) => walk(join(ROOT, dir)));
  const missing = sources.filter((file) => /\.(?:[cm]?[jt]sx?|astro|json|csv|html|vtt)$/.test(file) && !scanned.has(file));
  expect(missing.map((file) => relative(ROOT, file))).toEqual([]);
});

describe('name-guard helpers', () => {
  test('normalizeName folds case, accents, and punctuation', () => {
    expect(normalizeName("  Café-Ñandú's  Best! ")).toBe('cafe nandu s best');
  });

  test('hashName is a salted sha256 hex of the normalized name', () => {
    expect(hashName('A  B')).toBe(hashName('a b'));
    expect(hashName('a b')).toMatch(HEX64);
    expect(SALT).toContain('v1');
  });

  test('tokensAndNgrams returns tokens plus every run of 2 to 6', () => {
    const grams = tokensAndNgrams('a b c d e f g');
    expect(grams).toEqual(expect.arrayContaining(['a', 'g', 'a b', 'e f g', 'b c d e', 'c d e f g', 'b c d e f g']));
    expect(grams).not.toContain('a b c d e f g');
  });
});

describe('the list of real names, when its file is missing', () => {
  const missing = join(tmpdir(), 'landrace-no-such-blocklist.json');

  test('a load, and any run that needs the list, fails and says where to get it', () => {
    expect(() => loadBlocklist(missing)).toThrow(MISSING_MESSAGE);
    expect(() => isGuardSkipped(missing, true)).toThrow(MISSING_MESSAGE);
    expect(MISSING_MESSAGE).toMatch(/copy it from another worktree/);
  });

  test('only a public clone skips the check, and never when the file is there', () => {
    expect(isGuardSkipped(missing, false)).toBe(true);
    const dir = mkdtempSync(join(tmpdir(), 'landrace-guard-'));
    try {
      const path = join(dir, 'hashes.json');
      writeFileSync(path, JSON.stringify({ exactNames: [hashName('Zyxqv Orchard')], distinctiveTokens: [] }));
      expect(isGuardSkipped(path, false)).toBe(false);
      expect(loadBlocklist(path).exactNames.size).toBe(1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('findBlocked', () => {
  const planted: Blocklist = {
    exactNames: new Set([hashName('Zyxqv Orchard')]),
    distinctiveTokens: new Set([hashName('Quuxel'), hashName('Zorplanting'), hashName('Zorp')]),
  };

  test('flags a planted exact name and token, and returns only the generated string', () => {
    expect(findBlocked('Zyxqv Orchard 3.5g', planted)).toEqual(['zyxqv orchard']);
    expect(findBlocked('The Quuxel Pre-Roll', planted)).toEqual(['quuxel']);
    expect(findBlocked('Plain Meadow Flower', planted)).toEqual([]);
  });

  test.each(['Zyx Vorp Mell Quab Dorn', 'Zyx Vorp Mell Quab Dorn Fesk'])('finds a long name alone and inside a sentence: %s', (name) => {
    const long: Blocklist = { exactNames: new Set([hashName(name)]), distinctiveTokens: new Set() };
    for (const mode of ['name', 'prose'] as const) {
      expect(findBlocked(name, long, mode)).toEqual([name.toLowerCase()]);
      expect(findBlocked(`We moved ${name} to the new menu.`, long, mode)).toEqual([name.toLowerCase()]);
    }
  });

  test('a lone ordinary word is only flagged when it is the whole string', () => {
    const generic = { exactNames: new Set([hashName('Meadow')]), distinctiveTokens: new Set<string>() };
    expect(findBlocked('Meadow', generic)).toEqual(['meadow']);
    expect(findBlocked('Plain Meadow Flower', generic)).toEqual([]);
  });

  test.each(['Quuxels Farm', 'Quuxely Farm', 'Quuxeled Farm', 'Quuxeles Farm', 'Quuxely'])(
    'name mode catches a near miss: %s', (text) => {
      expect(findBlocked(text, planted)).not.toEqual([]);
    },
  );

  test('name mode catches a long real token glued inside a longer word', () => {
    expect(findBlocked('Zorplantingworks', planted)).toEqual(['zorplantingworks']);
    expect(findBlocked('Unzorplanting Co', planted)).toEqual(['unzorplanting']);
  });

  test('glued matching ignores real tokens shorter than 6 letters', () => {
    expect(findBlocked('Zorpworks', planted)).toEqual([]);
  });

  test('prose mode matches only exact tokens and names, not near misses', () => {
    expect(findBlocked('Quuxels and Zorplantingworks', planted, 'prose')).toEqual([]);
    expect(findBlocked('A Quuxel sentence', planted, 'prose')).toEqual(['quuxel']);
  });
});

test('the code filter takes file endings and props only, so a name in a file name still counts', () => {
  const planted: Blocklist = { exactNames: new Set(), distinctiveTokens: new Set([hashName('Quuxel')]) };
  expect(stripCodeShapes("import Bar from './Bar.astro'; const { current } = Astro.props;")).toBe("import Bar from './Bar '; const { current } =  ;");
  for (const text of ['A Quuxel sentence', "import Bar from './Quuxel.astro';"]) {
    expect(findBlocked(stripCodeShapes(text), planted, 'prose')).toEqual(['quuxel']);
  }
});

describe.skipIf(skipped)('against the local real-name blocklist', () => {
  beforeAll(() => { blocklist = loadBlocklist(); });
  const readFile = () => JSON.parse(readFileSync(BLOCKLIST_PATH, 'utf8')) as BlocklistFile;

  test('blocklist file holds only 64-char hex strings, and is not thin', () => {
    const data = readFile();
    expect(data.version).toBe(BLOCKLIST_VERSION);
    expect(Object.keys(data).sort()).toEqual(['counts', 'distinctiveTokens', 'exactNames', 'totals', 'version']);
    for (const list of [data.exactNames, data.distinctiveTokens]) {
      expect(list.every((v) => typeof v === 'string' && HEX64.test(v))).toBe(true);
    }
    expect(data.exactNames.length).toBeGreaterThan(MIN_EXACT_NAMES);
    expect(data.distinctiveTokens.length).toBeGreaterThan(MIN_DISTINCTIVE_TOKENS);
    expect(data.totals).toEqual({ exactNames: data.exactNames.length, distinctiveTokens: data.distinctiveTokens.length });
    for (const source of REQUIRED_SOURCES) expect(data.counts[source], source).toBeGreaterThan(0);
  });

  test('no generated store, brand, product, or city matches a real name, even a near miss', () => {
    const market = generateMarket(LANDRACE_SEED);
    const names = market.stores.flatMap((s) => [
      s.name, s.city, ...s.scrape.items.flatMap((i) => [i.brand, i.name]),
    ]);
    expect([...new Set(names.flatMap((n) => findBlocked(n, blocklist, 'name')))]).toEqual([]);
  });

  test('no visitor-readable file contains a real token or exact name', () => {
    const files = visitorFiles();
    expect(files.length).toBeGreaterThan(0);
    const hits = files.flatMap((file) => {
      const path = relative(ROOT, file);
      const source = stripCodeShapes(readFileSync(file, 'utf8'));
      const text = path.includes('/landrace/') || VISITOR_FILES.includes(path) ? source : stripAllowedShapes(source, true);
      const count = findBlocked(stripAcademyProse(path, text), blocklist, 'prose').length;
      return count ? [`${path}: ${count} match(es)`] : [];
    });
    expect(hits).toEqual([]);
  });
});
