import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';

const inRepo = (path) => fileURLToPath(new URL(`../../${path}`, import.meta.url));
const sharp = createRequire(realpathSync(inRepo('node_modules/astro/package.json')))('sharp');

const WIDTH = 1600;
const HEIGHT = 1200;
const MIN_WIDTH = 720;
const QUALITY = 82;
export const MAX_PER_PLACE = 3;
export const MIN_ALT = 8;
export const SINGLE = ['hello', 'climbing', 'mycology'];
export const KEEP = ['top', 'bottom', 'left', 'right'];

function placeIds() {
  const text = readFileSync(inRepo('src/components/about/story.ts'), 'utf8');
  const list = /const PLACES = \{([\s\S]*?)\n\} as const;/.exec(text)?.[1] ?? '';
  return [...list.matchAll(/^\s+'?([\w-]+)'?: \[/gm)].map(([, id]) => id);
}
export const slots = () => [...SINGLE, ...placeIds()];

async function readable(file, dir) {
  if (!/^\.hei[cf]$/i.test(extname(file))) return file;
  const out = join(dir, 'photo.jpg');
  await promisify(execFile)('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '100', file, '--out', out]);
  return out;
}

export async function preparePhoto(file, keep) {
  const dir = mkdtempSync(join(tmpdir(), 'about-photo-'));
  try {
    const source = await readable(file, dir);
    const { width: across = 0, height: down = 0 } = await sharp(source).metadata();
    if (Math.min(across, down) < MIN_WIDTH) throw new Error(`This photo is ${across} by ${down}. Use one with at least ${MIN_WIDTH} pixels on its short side.`);
    const { data, info } = await sharp(source)
      .rotate()
      .resize({ width: WIDTH, height: HEIGHT, fit: 'cover', position: keep ?? 'attention' })
      .jpeg({ quality: QUALITY, mozjpeg: true })
      .toBuffer({ resolveWithObject: true });
    const { exif, xmp, iptc } = await sharp(data).metadata();
    if (exif || xmp || iptc) throw new Error('The new file still holds data about the photo. Nothing was added.');
    return { data, width: info.width, height: info.height };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export const FIRST = 'hello';
export const TOO_DETAILED = 'This photo has too much fine detail to show in time. Choose a calmer one for the top of the page.';
const FIRST_WIDTH = 560;
const FIRST_BYTES = 7 * 1024;
const QUALITIES = [40, 35, 30, 25, 20, 15];

export async function lightQuality(file) {
  for (const quality of QUALITIES) {
    const { length } = await sharp(file).resize({ width: FIRST_WIDTH }).avif({ quality }).toBuffer();
    if (length <= FIRST_BYTES) return quality;
  }
  return null;
}

export async function addPhoto({ where, file, alt = '', replace = false, keep, assets = inRepo('src/assets/about'), list = inRepo('src/components/about/photos.json') }) {
  if (!slots().includes(where)) throw new Error(`"${where}" is not a place on the page. Use one of: ${slots().join(', ')}`);
  if (!file || !existsSync(file)) throw new Error(`There is no file at ${file}`);
  if (alt.trim().length < MIN_ALT) throw new Error('Say what the photo shows, in a few words, for people who can’t see it.');
  if (keep && !KEEP.includes(keep)) throw new Error(`--keep takes one of: ${KEEP.join(', ')}`);
  const photos = JSON.parse(readFileSync(list, 'utf8'));
  const before = photos[where] ?? [];
  const kept = replace || SINGLE.includes(where) ? [] : before;
  if (kept.length >= MAX_PER_PLACE) throw new Error(`${where} has ${MAX_PER_PLACE} photos already. Add --replace to start again.`);

  const { data, width, height } = await preparePhoto(file, keep);
  const quality = where === FIRST ? await lightQuality(data) : undefined;
  if (quality === null) throw new Error(TOO_DETAILED);
  const taken = before.map(({ src }) => Number(/-(\d+)\.jpg$/.exec(src)?.[1] ?? 0));
  const entry = { src: `${where}-${Math.max(0, ...taken) + 1}.jpg`, alt: alt.trim(), ...(quality ? { quality } : {}) };
  mkdirSync(assets, { recursive: true });
  writeFileSync(join(assets, entry.src), data);
  writeFileSync(list, `${JSON.stringify({ ...photos, [where]: [...kept, entry] }, null, 2)}\n`);
  before.filter((old) => !kept.includes(old)).forEach(({ src }) => rmSync(join(assets, src), { force: true }));
  return { ...entry, width, height, bytes: data.length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const { values, positionals } = parseArgs({ allowPositionals: true, options: { replace: { type: 'boolean' }, keep: { type: 'string' } } });
    const [where, file, alt] = positionals;
    if (!where) {
      console.log(`pnpm about:photo <where> <file> "<what the photo shows>" [--replace] [--keep ${KEEP.join('|')}]\n\n<where>: ${slots().join(', ')}`);
    } else {
      const added = await addPhoto({ where, file, alt, ...values });
      console.log(`Added ${added.src}, ${added.width} by ${added.height}, ${Math.round(added.bytes / 1024)} KB, with no location data.`);
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
