import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { FIRST, KEEP, MIN_ALT, TOO_DETAILED, lightQuality, preparePhoto } from './add-photo.mjs';
import { contactSheet } from './contact-sheet.ts';
import { parseList, slipsIn, type Row } from './photo-list.ts';

const PHOTO = /\.(?:hei[cf]|jpe?g|png|webp|tiff?|avif)$/i;
const LEFTOVER = /\.(?:mov|mp4|aae|xmp)$|^\./i;
const AT_ONCE = 6;

interface Note {
  alt: string;
  keep?: string;
}

export interface Photo {
  slot: string;
  label: string;
  file: string;
  src: string;
  note: Note;
  quality?: number;
}

export interface Places {
  work: string;
  assets: string;
  photosJson: string;
  momentsJson: string;
}

export interface Import {
  photos: readonly Photo[];
  rows: readonly Row[];
  problems: readonly string[];
  remarks: readonly string[];
}

const readNotes = (file: string): Record<string, Partial<Note>> => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {});
const writeJson = (file: string, value: unknown) => writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
const sameName = (a: string, b: string) => a.normalize('NFC').toLowerCase() === b.normalize('NFC').toLowerCase();

function findFile(name: string, files: readonly string[]): string | { problem: string } {
  const exact = files.filter((file) => sameName(file, name));
  const found = exact.length > 0 ? exact : files.filter((file) => sameName(basename(file, extname(file)), name));
  if (found.length === 1) return found[0]!;
  return { problem: found.length === 0 ? `"${name}" is not in the folder` : `"${name}" could be ${found.join(' or ')}` };
}

async function inParallel<Item, Out>(items: readonly Item[], work: (item: Item) => Promise<Out>): Promise<Out[]> {
  const out = new Array<Out>(items.length);
  const queue = [...items.entries()];
  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) out[next[0]] = await work(next[1]);
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  return out;
}

const digest = (data: Uint8Array | string) => createHash('sha256').update(data).digest('hex').slice(0, 16);

async function cropOf(path: string, keep: string | undefined, work: string): Promise<string> {
  const crop = join(work, 'crops', `${digest(readFileSync(path))}-${keep ?? 'auto'}.jpg`);
  if (!existsSync(crop)) writeFileSync(crop, (await preparePhoto(path, keep)).data);
  return crop;
}

export async function planImport({ folder, list, places }: { folder: string; list: string; places: Places }): Promise<Import & { crops: ReadonlyMap<string, string> }> {
  mkdirSync(join(places.work, 'crops'), { recursive: true });
  const { rows, problems: listProblems } = parseList(readFileSync(list, 'utf8'));
  const inFolder = readdirSync(folder, { withFileTypes: true }).filter((entry) => entry.isFile()).map(({ name }) => name).toSorted();
  const files = inFolder.filter((name) => PHOTO.test(name));
  const noteFile = join(places.work, 'alt.json');
  const notes = readNotes(noteFile);

  const wanted = rows.flatMap((row) => row.files.map((name, i) => ({ row, name, i, found: findFile(name, files) })));
  const missing = wanted.flatMap(({ row, found }) => (typeof found === 'string' ? [] : [`${row.label}: ${found.problem}`]));
  const found = wanted.flatMap(({ row, i, found: file }): Photo[] => {
    if (typeof file !== 'string') return [];
    const { alt = '', keep } = notes[file] ?? {};
    return [{ slot: row.slot, label: row.label, file, src: `${row.slot}-${i + 1}.jpg`, note: { alt: alt.trim(), ...(keep ? { keep } : {}) } }];
  });

  const byBytes = Map.groupBy(found, ({ file }) => digest(readFileSync(join(folder, file))));
  const twice = [...byBytes.values()].filter((same) => same.length > 1).map((same) => `${same.map(({ label, file }) => `${label} (${file})`).join(' and ')}: the same photo in two places`);

  const crops = new Map<string, string>();
  const qualities = new Map<string, number>();
  const broken = await inParallel(found, async ({ slot, label, file, note: { keep } }) => {
    if (keep && !KEEP.includes(keep)) return `${label}: "keep" in alt.json takes ${KEEP.join(', ')}`;
    try {
      const crop = await cropOf(join(folder, file), keep, places.work);
      crops.set(file, crop);
      if (slot !== FIRST) return '';
      const quality = await lightQuality(crop);
      if (quality === null) return `${label}: ${file}: ${TOO_DETAILED}`;
      qualities.set(file, quality);
      return '';
    } catch (error) {
      return `${label}: ${file}: ${error instanceof Error ? error.message.split('\n')[0] : error}`;
    }
  });
  const photos = found.map((photo): Photo => (photo.slot === FIRST && qualities.has(photo.file) ? { ...photo, quality: qualities.get(photo.file)! } : photo));
  const noAlt = photos.filter(({ note }) => note.alt.length < MIN_ALT).map(({ label, file }) => `${label}: ${file} has no words for people who can’t see it, in ${noteFile}`);

  writeJson(noteFile, { ...notes, ...Object.fromEntries(photos.map(({ file, note }) => [file, note])) });
  const used = new Set(photos.map(({ file }) => file));
  return {
    rows,
    photos,
    crops,
    problems: [...listProblems, ...missing, ...twice, ...broken.filter(Boolean), ...noAlt],
    remarks: [
      ...files.filter((file) => !used.has(file)).map((file) => `${file} is in the folder, and the list doesn’t name it`),
      ...inFolder.filter((file) => !PHOTO.test(file) && !LEFTOVER.test(file)).map((file) => `${file} is not a photo that I can read`),
      ...rows.flatMap(({ label, moment }) => slipsIn(moment).map((slip) => `${label}: ${slip}: “${moment}”`)),
    ],
  };
}

export function applyImport({ photos, rows, problems }: Import, crops: ReadonlyMap<string, string>, { assets, photosJson, momentsJson }: Places): void {
  if (problems.length > 0) throw new Error(`Nothing was added. ${problems.length} problem(s) are left.`);
  mkdirSync(assets, { recursive: true });
  const names = new Set(photos.map(({ src }) => src));
  readdirSync(assets).filter((name) => name.endsWith('.jpg') && !names.has(name)).forEach((name) => rmSync(join(assets, name)));
  photos.forEach(({ file, src }) => writeFileSync(join(assets, src), readFileSync(crops.get(file)!)));
  const listed = Map.groupBy(photos, ({ slot }) => slot);
  writeJson(photosJson, Object.fromEntries([...listed].map(([slot, own]) => [slot, own.map(({ src, note, quality }) => ({ src, alt: note.alt, ...(quality ? { quality } : {}) }))])));
  writeJson(momentsJson, {
    moments: Object.fromEntries(rows.filter(({ moment }) => moment).map(({ slot, moment }) => [slot, moment])),
    skipMoment: rows.filter(({ isMomentSkipped }) => isMomentSkipped).map(({ slot }) => slot),
    skipPhoto: rows.filter(({ isPhotoSkipped }) => isPhotoSkipped).map(({ slot }) => slot),
  });
}

const inRepo = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { list: { type: 'string' }, apply: { type: 'boolean' } } });
  const [folder] = positionals;
  if (!folder || !values.list) throw new Error('pnpm about:import <folder with the photos> --list <my list> [--apply]');
  const places: Places = {
    work: inRepo('.launch/photos'),
    assets: inRepo('src/assets/about'),
    photosJson: inRepo('src/components/about/photos.json'),
    momentsJson: inRepo('src/components/about/moments.json'),
  };
  const { crops, ...plan } = await planImport({ folder, list: values.list, places });
  const sheet = join(places.work, 'contact-sheet.html');
  writeFileSync(sheet, contactSheet(plan, crops, places.work));
  if (plan.remarks.length > 0) console.log(`To look at (${plan.remarks.length}):\n${plan.remarks.map((line) => `  - ${line}`).join('\n')}`);
  if (plan.problems.length > 0) throw new Error(`To fix (${plan.problems.length}):\n${plan.problems.map((line) => `  - ${line}`).join('\n')}\nContact sheet so far: ${sheet}`);
  if (values.apply) applyImport(plan, crops, places);
  const moments = plan.rows.filter(({ moment }) => moment).length;
  console.log(`${values.apply ? 'Added' : 'Ready'}: ${plan.photos.length} photos and ${moments} moments, with nothing about where or when a photo was taken.`);
  console.log(values.apply ? 'Next: commit src/assets/about/, photos.json, and moments.json, and run pnpm verify:photos.' : `Look at ${sheet}, then run this again with --apply.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await main().catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
