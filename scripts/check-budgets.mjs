import { existsSync, readdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { fontAddresses, loadsOf, namedFiles, outsideAddresses, toLocalPath } from './page-loads.mjs';

const KB = 1024;
const DEFAULT_BUDGETS = { home: 50 * KB, page: 60 * KB, scene: 30 * KB };
const FONT_FILE = /\.(woff2?|ttf|otf|ttc|eot)$/i;
const builtFont = (names) => new RegExp(`^/_astro/(${names.join('|')})\\.[\\w-]{8}\\.woff2$`);
const SITE_FONT = builtFont(['jost-400', 'jost-400-italic', 'jost-600']);
const DEMO_FONT_NAMES = ['roboto-400', 'roboto-500', 'roboto-600', 'roboto-700', 'open-sans-400', 'open-sans-600', 'hanken-grotesk'];
const DEMO_FONT = builtFont(DEMO_FONT_NAMES);
const FONT_SCRIPT = /\bFontFace\b/;
const HIDDEN_FONT = /data:(?:font\/|application\/(?:x-)?font|text\/css)/i;
const TEXT_FILE = /\.(html|css|m?js|svg)$/i;
const PAGE_FILE = /(^|\/)(index|404)\.html$/;
const SCENE_PAGE = /^demos\/previews\/[^/]+\/index\.html$/;
const MAX_SHOWN = 80;

const toPosix = (path) => path.split('\\').join('/');
const isDemo = (urlPath) => urlPath.startsWith('/demos/');
const sentBytes = (buffer, path) => (TEXT_FILE.test(path) ? gzipSync(buffer, { level: 9 }).length : buffer.length);

async function readBuilt(distDir, urlPath, pagePath) {
  const file = join(distDir, urlPath);
  if (!existsSync(file)) throw new Error(`${pagePath} references ${urlPath}, which is not in dist`);
  const buffer = await readFile(file);
  return { file: urlPath, bytes: sentBytes(buffer, urlPath), text: TEXT_FILE.test(urlPath) ? buffer.toString('utf8') : '' };
}

export async function measurePage(distDir, htmlRel) {
  const pagePath = `/${toPosix(htmlRel)}`;
  const counted = new Map();
  const lazy = new Map();
  const queue = [pagePath];
  while (queue.length > 0) {
    const urlPath = queue.shift();
    if (counted.has(urlPath)) continue;
    const { text, bytes } = await readBuilt(distDir, urlPath, pagePath);
    counted.set(urlPath, bytes);
    for (const { addresses, isLazy } of loadsOf(text, urlPath)) {
      const paths = addresses.map((address) => toLocalPath(address, urlPath)).filter((path) => path && !isDemo(path));
      const choices = await Promise.all(paths.map((path) => readBuilt(distDir, path, pagePath)));
      const [largest] = choices.toSorted((a, b) => b.bytes - a.bytes);
      if (largest && isLazy) lazy.set(largest.file, largest.bytes);
      else if (largest) queue.push(largest.file);
    }
  }
  return {
    bytes: [...counted.values()].reduce((sum, bytes) => sum + bytes, 0),
    files: [...counted.keys()],
    lazy: [...lazy].filter(([file]) => !counted.has(file)).map(([file, bytes]) => ({ file, bytes })),
  };
}

function listFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? listFiles(path) : [path];
  });
}

async function fileFailures(distDir, rel) {
  const isAllowedFont = (path) => SITE_FONT.test(path ?? '') || DEMO_FONT.test(path ?? '');
  if (FONT_FILE.test(rel) && !isAllowedFont(`/${rel}`)) return [`${rel}: this font is not on the list`];
  if (!TEXT_FILE.test(rel)) return [];
  const text = await readFile(join(distDir, rel), 'utf8');
  const strangers = fontAddresses(text).filter((address) => !isAllowedFont(toLocalPath(address, `/${rel}`)));
  return [
    ...outsideAddresses(text, rel).map((address) => `loads ${address.slice(0, MAX_SHOWN)} from another host`),
    ...strangers.map((address) => `loads a font that is not on the list: ${address.slice(0, MAX_SHOWN)}`),
    ...(FONT_SCRIPT.test(text) ? ['makes a font in a script (FontFace), where this gate cannot weigh it'] : []),
    ...(HIDDEN_FONT.test(text) ? ['holds a font or a stylesheet inside a data address, where a font can hide'] : []),
  ].map((problem) => `${rel}: ${problem}`);
}

async function demoFontsOf(distDir, rel) {
  const seen = new Set();
  const queue = [`/${rel}`];
  while (queue.length > 0) {
    const urlPath = queue.shift();
    if (seen.has(urlPath)) continue;
    seen.add(urlPath);
    if (!TEXT_FILE.test(urlPath) || !existsSync(join(distDir, urlPath))) continue;
    const text = await readFile(join(distDir, urlPath), 'utf8');
    const addresses = [...loadsOf(text, urlPath).flatMap((load) => load.addresses), ...fontAddresses(text)];
    queue.push(...addresses.map((address) => toLocalPath(address, urlPath)).filter(Boolean), ...namedFiles(text, urlPath));
  }
  return [...seen].filter((path) => DEMO_FONT.test(path));
}

async function demoFontFailures(distDir, rel) {
  const fonts = await demoFontsOf(distDir, rel);
  return fonts.map((font) => `${rel}: loads ${font}, a font that only pages under /demos/ may load`);
}

const formatKb = (bytes) => `${(bytes / KB).toFixed(1)} KB`;

async function pageReport(distDir, rel, limit) {
  try {
    const { bytes, lazy } = await measurePage(distDir, rel);
    const lazyBytes = lazy.reduce((sum, image) => sum + image.bytes, 0);
    const images = `${lazy.length} lazy image${lazy.length === 1 ? '' : 's'}`;
    return {
      failures: bytes > limit ? [`${rel}: ${formatKb(bytes)} compressed, over the ${formatKb(limit)} budget`] : [],
      notes: lazy.length > 0 ? [`${rel}: ${formatKb(lazyBytes)} more in ${images}, not in the limit`] : [],
    };
  } catch (error) {
    return { failures: [`${rel}: ${error.message}`], notes: [] };
  }
}

export async function measureScene(distDir, htmlRel) {
  const { files } = await measurePage(distDir, htmlRel);
  const own = files.filter((file) => !SITE_FONT.test(file));
  const parts = await Promise.all(own.map((file) => readBuilt(distDir, file, `/${htmlRel}`)));
  return parts.reduce((sum, { bytes }) => sum + bytes, 0);
}

async function sceneReport(distDir, rel, limit) {
  try {
    const bytes = await measureScene(distDir, rel);
    return {
      failures: bytes > limit ? [`${rel}: ${formatKb(bytes)} compressed, over the ${formatKb(limit)} budget for a preview`] : [],
      notes: [`${rel}: ${formatKb(bytes)}, fetched when its preview is due (limit ${formatKb(limit)})`],
    };
  } catch (error) {
    return { failures: [`${rel}: ${error.message}`], notes: [] };
  }
}

export async function checkBudgets(distDir, budgets) {
  if (!existsSync(distDir)) return { ok: false, failures: [`${distDir} is missing; run the build first`], notes: [] };
  const files = listFiles(distDir).map((file) => toPosix(file.slice(distDir.length + 1)));
  const pages = files.filter((rel) => PAGE_FILE.test(rel) && !isDemo(`/${rel}`));
  if (pages.length === 0) return { ok: false, failures: [`${distDir} has no pages to measure`], notes: [] };

  const reports = await Promise.all(
    pages.map((rel) => pageReport(distDir, rel, rel === 'index.html' ? budgets.home : budgets.page)),
  );
  const scenes = await Promise.all(files.filter((rel) => SCENE_PAGE.test(rel)).map((rel) => sceneReport(distDir, rel, budgets.scene)));
  const problems = await Promise.all(files.map((rel) => fileFailures(distDir, rel)));
  const demoFonts = await Promise.all(pages.map((rel) => demoFontFailures(distDir, rel)));
  const failures = [...[...reports, ...scenes].flatMap((report) => report.failures), ...problems.flat(), ...demoFonts.flat()];
  return { ok: failures.length === 0, failures, notes: [...reports, ...scenes].flatMap((report) => report.notes) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const distDir = process.argv[2] ?? 'dist';
  const { ok, failures, notes } = await checkBudgets(distDir, DEFAULT_BUDGETS);
  if (notes.length > 0) console.log(`Apart from the limits:\n${notes.map((line) => `  - ${line}`).join('\n')}`);
  if (!ok) {
    console.error(`Budget check failed:\n${failures.map((line) => `  - ${line}`).join('\n')}`);
    process.exit(1);
  }
  console.log('Budget check passed.');
}
