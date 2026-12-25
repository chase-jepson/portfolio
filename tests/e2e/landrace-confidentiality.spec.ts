import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { brokenRules, isPrivateDataMissing, privateRules } from '../unit/helpers/private-data';
import { markersIn, platformsIn } from '../unit/landrace/markers';
import { PICKABLE_IDS } from '../../src/demos/landrace/fixture/generate';
import { findBlocked, isGuardSkipped, loadBlocklist } from '../unit/landrace/name-guard';
import { stripAboutShapes, stripAcademyProse, stripAllowedShapes, stripCaptionRatio, stripCareerEmployer, stripConsultingEmployer, stripSearchEmployer } from '../unit/landrace/allowed-shapes';
import { listFiles } from './dist-files';

test.beforeEach(() => {
  test.skip(test.info().project.name !== 'desktop', 'reads dist/ once, not per device');
});

const DIST = 'dist';
const DEMO_DIR = join(DIST, 'demos', 'landrace');
const HOST_PAGE = join(DIST, 'work', 'landrace-ops', 'index.html');
const DEMO_PAGES = ['', 'phone', 'academy'].map((folder) => join(DEMO_DIR, folder, 'index.html'));
const HOME_PAGE = join(DIST, 'index.html');
const ABOUT_PAGE = join(DIST, 'about', 'index.html');
const CONSULTING_DIR = join(DIST, 'consulting');
const ASSET_REF = /\/_astro\/[\w.@-]+\.(?:js|css)|\.\/[\w.@-]+\.(?:js|css)/g;

const read = (file: string) => readFileSync(file, 'utf8');

function assetClosure(pages: string[]): Set<string> {
  const seen = new Set<string>();
  const queue = pages.flatMap((page) => (read(page).match(ASSET_REF) ?? []).map((ref) => join(DIST, ref)));
  while (queue.length > 0) {
    const file = queue.pop()!;
    if (seen.has(file) || !existsSync(file)) continue;
    seen.add(file);
    for (const ref of read(file).match(ASSET_REF) ?? []) {
      queue.push(ref.startsWith('./') ? join(DIST, '_astro', ref.slice(2)) : join(DIST, ref));
    }
  }
  return seen;
}

const PICTURE_OR_SOUND = /\.(?:mp4|webp)$/;
const demoFiles = () => listFiles(DEMO_DIR).filter((file) => !PICTURE_OR_SOUND.test(file));
const demoAssets = () => [...assetClosure(DEMO_PAGES)];
const demoSet = () => [...new Set([...demoFiles(), ...demoAssets()])];
const isLandraceFile = (file: string) => file.startsWith(`${DEMO_DIR}/`);

function aboutOnlyFiles(): Set<string> {
  const others = listFiles(DIST).filter((file) => file.endsWith('.html') && file !== ABOUT_PAGE);
  const shared = assetClosure(others);
  return new Set([ABOUT_PAGE, ...[...assetClosure([ABOUT_PAGE])].filter((file) => !shared.has(file))]);
}

function scannedSet() {
  const assets = listFiles(DIST).filter((file) => /\.(?:html|[cm]?js|css|json|vtt)$/i.test(file));
  return [...new Set([...demoFiles(), ...assets])];
}

const NAMED_ENTITIES: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
const decodeEntities = (text: string) =>
  text.replace(/&(?:#(\d+)|#x([\da-f]+)|([a-z]+));/gi, (entity, decimal, hex, name) => {
    if (name) return NAMED_ENTITIES[name.toLowerCase()] ?? entity;
    return String.fromCodePoint(decimal ? Number(decimal) : parseInt(hex, 16));
  });
const readText = (file: string) => (file.endsWith('.html') ? decodeEntities(read(file)) : read(file));

test('the scan includes all shipped pages, styles, scripts and data, even lazy chunks', () => {
  const files = new Set(scannedSet());
  const build = listFiles(DIST);
  for (const suffix of ['.html', '.css', '.js', '.mjs', '.cjs', '.json', '.vtt']) {
    const shipped = build.filter((file) => file.endsWith(suffix));
    expect.soft(shipped.filter((file) => !files.has(file)), suffix).toEqual([]);
  }
});

test('the scan includes the Landrace reports, captions and complete dependency graph', () => {
  const files = scannedSet();
  expect(files).toEqual(expect.arrayContaining([...DEMO_PAGES, HOST_PAGE, HOME_PAGE, ABOUT_PAGE, join(DIST, '404.html')]));
  expect(files.filter((f) => isLandraceFile(f) && f.endsWith('.json'))).toHaveLength(2 * PICKABLE_IDS.length);
  for (const chunk of [/LandraceDemo\.[\w-]+\.js$/, /PhoneDemo\.[\w-]+\.js$/, /AcademyDemo\.[\w-]+\.js$/, /client\.[\w-]+\.js$/]) {
    expect(files.filter((f) => chunk.test(f)), String(chunk)).toHaveLength(1);
  }
  expect(files.some((f) => f.endsWith('.vtt'))).toBe(true);
  const wanted = demoSet().flatMap((file) =>
    (read(file).match(ASSET_REF) ?? []).map((ref) => join(DIST, ref.startsWith('./') ? join('_astro', ref.slice(2)) : ref)),
  );
  expect(wanted.filter((file) => existsSync(file) && !files.includes(file))).toEqual([]);
  expect(wanted.filter((file) => file.endsWith('.css')).length).toBeGreaterThan(0);
});

test('entities are read as the characters they stand for', () => {
  expect(decodeEntities('Ann&#39;s Leaf &amp; Co. &#x201C;x&#x201D; &quot;y&quot;')).toBe('Ann\'s Leaf & Co. \u201Cx\u201D "y"');
  expect(decodeEntities('a &unknown; b & c')).toBe('a &unknown; b & c');
});

test('the shape filter removes only the allowed shapes', () => {
  const word = 'astro';
  const markup = `<${word}-island ${word}-cid-abc1 data-${word}-x="">/_${word}/a.js ${word}:hydrate</${word}-island>`;
  expect(stripAllowedShapes(markup, false).toLowerCase()).not.toContain(word);
  expect(stripAllowedShapes(`Built with ${word} here`, false).toLowerCase()).toContain(word);
  expect(stripAllowedShapes(`Astro of ${word}`, false).toLowerCase()).toContain(word);
  expect(stripAllowedShapes('Mexico City', true)).not.toContain('Mexico');
  expect(stripAllowedShapes('Mexico City', false)).toContain('Mexico');
  expect(stripAllowedShapes('My work at Treez', true)).toBe('My work at  ');
  expect(stripAllowedShapes('Treezy and Bigtreez', true)).toBe('Treezy and Bigtreez');
  expect(stripAllowedShapes('Treez', false)).toBe('Treez');
  expect(stripAllowedShapes('Show me a video', true).trim()).toBe('');
  expect(stripAllowedShapes('Show me a leaf', true)).toBe('Show me a leaf');
  expect(stripAllowedShapes('pc-multi__chips --k-text-multi-label wa-product--treez', true).trim()).toBe('');
  expect(stripAllowedShapes('Show me my empty searches / Show me who to call', true).trim()).toBe('/');
  expect(stripAllowedShapes('pc-multi__other wa-product--treezy', true)).toBe('pc-multi__other wa-product--treezy');
  expect(stripAllowedShapes('font: "Apple Color Emoji", emoji', false)).toBe('font:  , emoji');
  expect(stripAllowedShapes('font: Apple Color Emoji', false)).toBe('font: Apple Color Emoji');
  expect(stripAllowedShapes(`page.${word}_${word}_type_script_index_0_lang.Ab1.js`, false)).toBe('page Ab1.js');
  expect(stripAllowedShapes(`${word}:after-swap ${word}:load`, false).trim()).toBe('');
  expect(stripAllowedShapes(`${word}:loading ${word}:madeup`, false)).toBe(`${word}:loading ${word}:madeup`);
});

test('no built page or shipped asset contains a blocklisted name', () => {
  test.skip(isGuardSkipped(), 'the list of real names is private');
  const blocklist = loadBlocklist();
  const about = aboutOnlyFiles();
  const hits = scannedSet().flatMap((file) => {
    const text = about.has(file) ? stripAboutShapes(readText(file)) : readText(file);
    const count = findBlocked(stripAllowedShapes(stripAcademyProse(file, text), !isLandraceFile(file)), blocklist, 'prose').length;
    return count ? [`${file}: ${count} match(es)`] : [];
  });
  expect(hits).toEqual([]);
});

function withoutEmployer(file: string): string {
  if (file === ABOUT_PAGE) return stripCareerEmployer(readText(file));
  if (file === join(DIST, 'search', 'index.html')) return stripSearchEmployer(readText(file));
  return file.startsWith(`${CONSULTING_DIR}/`) ? stripConsultingEmployer(readText(file)) : readText(file);
}

test('no built page or shipped asset has a platform name', () => {
  test.skip(isPrivateDataMissing, 'the list of platforms is private');
  const hits = scannedSet().flatMap((file) => platformsIn(withoutEmployer(file)).map((label) => `${file}: ${label}`));
  expect(hits).toEqual([]);
});

test('built demo output has no private endpoints or method markers', () => {
  test.skip(isPrivateDataMissing, 'the list of internal words is private');
  const services = privateRules('landrace-build');
  const hits = demoSet().flatMap((file) => {
    const text = stripCaptionRatio(file, read(file));
    return [...markersIn(text), ...brokenRules(text, services)].map((label) => `${file}: ${label}`);
  });
  expect(hits).toEqual([]);
});

test('no Landrace demo JS or Tailwind CSS on host pages', () => {
  const shared = assetClosure([HOME_PAGE]);
  const demoOnly = demoAssets().filter((file) => !shared.has(file));
  expect(demoOnly.length).toBeGreaterThanOrEqual(5);
  const hostPages = listFiles(join(DIST, 'work')).filter((f) => f.endsWith('index.html'));
  expect(hostPages.length).toBeGreaterThanOrEqual(4);
  const hits = hostPages.flatMap((page) => {
    const closure = assetClosure([page]);
    return demoOnly.filter((file) => closure.has(file)).map((file) => `${page}: ${file}`);
  });
  expect(hits).toEqual([]);
});
