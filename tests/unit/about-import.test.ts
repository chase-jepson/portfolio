import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { SINGLE, slots } from '../../scripts/about/add-photo.mjs';
import { contactSheet } from '../../scripts/about/contact-sheet';
import { applyImport, planImport, type Places } from '../../scripts/about/import-photos';
import { LABELED_SLOTS, parseList, slipsIn } from '../../scripts/about/photo-list';

const sharp = createRequire(realpathSync('node_modules/astro/package.json'))('sharp');
const LABELS = parseListLabels();

function parseListLabels(): string[] {
  return parseList('').problems.map((problem) => problem.replace(/: its row is gone.*/, ''));
}
const slotOf = (label: string) => parseList(`| ${label} | x | y | a.jpg | b |`).rows[0]!.slot;

const listWith = (given: Record<string, { photo?: string; moment?: string }> = {}) =>
  LABELS.map((label) => {
    const { photo = 'skip', moment = 'skip' } = given[label] ?? {};
    return SINGLE.includes(slotOf(label)) ? `| ${label} | what fits | ${photo} |` : `| ${label} | photo, moment | what fits | ${photo} | ${moment} |`;
  }).join('\n');

let dir = '';
let places: Places;
const folder = () => join(dir, 'photos');
const alt = (notes: Record<string, unknown>) => writeFileSync(join(places.work, 'alt.json'), JSON.stringify(notes));
const photo = async (name: string, color = '#4a7a8a', width = 1600, height = 1200) =>
  sharp({ create: { width, height, channels: 3, background: color } })
    .withExif({ IFD0: { Make: 'Phone' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '18/1 33/1 0/1' } })
    .toFile(join(folder(), name));
const plan = (text: string) => {
  writeFileSync(join(dir, 'list.md'), text);
  return planImport({ folder: folder(), list: join(dir, 'list.md'), places });
};

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'about-import-'));
  mkdirSync(folder());
  places = { work: join(dir, 'work'), assets: join(dir, 'assets'), photosJson: join(dir, 'photos.json'), momentsJson: join(dir, 'moments.json') };
  mkdirSync(places.work);
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

test('the list has a row for every slot of the page, and no other', () => {
  expect([...LABELED_SLOTS].toSorted()).toEqual(slots().toSorted());
});

test('a full list: photos come out 4:3 without their data, sentences stay as written, skips are kept', async () => {
  await photo('IMG_1.JPG');
  await photo('two.png', '#aa3322');
  writeFileSync(join(folder(), 'IMG_1.MOV'), 'live photo');
  alt({ 'IMG_1.JPG': { alt: 'White houses on a hill' }, 'two.png': { alt: 'A narrow street at night', keep: 'top' } });
  const { crops, ...ready } = await plan(listWith({ Taxco: { photo: 'img_1, two.png', moment: 'We ate pozole, and it rained | hard.'.replace('|', '\\|') } }));
  expect(ready.problems).toEqual([]);
  expect(ready.remarks).toEqual([]);
  applyImport(ready, crops, places);

  expect(readdirSync(places.assets).toSorted()).toEqual(['taxco-1.jpg', 'taxco-2.jpg']);
  for (const name of readdirSync(places.assets)) {
    const { width, height, exif, xmp, iptc } = await sharp(join(places.assets, name)).metadata();
    expect([width, height, exif, xmp, iptc]).toEqual([1600, 1200, undefined, undefined, undefined]);
    expect(readFileSync(join(places.assets, name)).includes('GPS')).toBe(false);
  }
  expect(JSON.parse(readFileSync(places.photosJson, 'utf8'))).toEqual({
    taxco: [{ src: 'taxco-1.jpg', alt: 'White houses on a hill' }, { src: 'taxco-2.jpg', alt: 'A narrow street at night' }],
  });
  const given = JSON.parse(readFileSync(places.momentsJson, 'utf8'));
  expect(given.moments).toEqual({ taxco: 'We ate pozole, and it rained | hard.' });
  expect(given.skipPhoto).toContain('hello');
  expect(given.skipPhoto).not.toContain('taxco');
  expect(given.skipMoment).toHaveLength(LABELS.length - SINGLE.length - 1);

  const before = readdirSync(places.assets).map((name) => readFileSync(join(places.assets, name)));
  const again = await plan(listWith({ Taxco: { photo: 'img_1, two.png', moment: 'x.' } }));
  applyImport(again, again.crops, places);
  expect(readdirSync(places.assets).map((name) => readFileSync(join(places.assets, name)))).toEqual(before);
  const fewer = await plan(listWith({ Taxco: { photo: 'two.png' } }));
  applyImport(fewer, fewer.crops, places);
  expect(readdirSync(places.assets)).toEqual(['taxco-1.jpg']);
});

test('one run names every problem, and nothing is added while one is left', async () => {
  await photo('a.jpg');
  await photo('copy-of-a.jpg');
  await photo('tiny.jpg', '#112233', 500, 400);
  await photo('same.jpg', '#223344');
  await photo('same.png', '#334455');
  writeFileSync(join(folder(), 'broken.jpg'), 'not a photo');
  alt({ 'a.jpg': { alt: 'A street in the sun' }, 'copy-of-a.jpg': { alt: 'A street in the sun' }, 'tiny.jpg': { alt: 'Something small' }, 'broken.jpg': { alt: 'Something broken' } });
  const text = listWith({
    Taxco: { photo: 'a.jpg' }, Puebla: { photo: 'copy-of-a.jpg' }, Oaxaca: { photo: 'tiny.jpg' }, Pisa: { photo: 'nowhere.heic' },
    Naples: { photo: 'same' }, Venice: { photo: 'broken.jpg' }, Tigard: { photo: 'same.jpg' }, Portland: { photo: '', moment: '' },
    'Hello, 7:00': { photo: 'same.png, a.jpg' },
  }).replace(/\| Corvallis .*\n/, '| Atlantis | x | y | skip | skip |\n');
  const { crops, ...bad } = await plan(text);
  const all = bad.problems.join('\n');
  for (const problem of [
    /"Atlantis" is not a place/, /Corvallis: its row is gone/, /Portland: the photo is empty/, /Portland: the moment is empty/, /Pisa: "nowhere\.heic" is not in the folder/,
    /Naples: "same" could be same\.jpg or same\.png/, /Puebla \(copy-of-a\.jpg\) and Taxco \(a\.jpg\): the same photo in two places/, /Oaxaca: .*at least 720/, /Venice: broken\.jpg/,
    /Tigard: same\.jpg has no words/, /Hello, 7:00: 2 photos, and there is room for 1/,
  ]) expect(all).toMatch(problem);
  expect(() => applyImport(bad, crops, places)).toThrow(/Nothing was added/);
  expect(existsSync(places.assets)).toBe(false);
  expect(JSON.parse(readFileSync(join(places.work, 'alt.json'), 'utf8'))['same.jpg']).toEqual({ alt: '' });
});

test('a photo that nobody named, and a slip in a sentence, are only remarks', async () => {
  await photo('extra.jpg');
  const { problems, remarks } = await plan(listWith({ Taxco: { moment: 'we we saw  the sea' } }));
  expect(problems).toEqual([]);
  expect(remarks.join('\n')).toMatch(/extra\.jpg is in the folder/);
  expect(remarks.filter((line) => line.startsWith('Taxco'))).toHaveLength(4);
  expect(slipsIn('I saw the sea.')).toEqual([]);
});

test('the first photo gets the best quality that still arrives in time, and one with too much detail is a problem', async () => {
  const grain = async (name: string, size: number) => {
    let seed = 1;
    const noise = Buffer.from(Array.from({ length: size * size * 3 }, () => (seed = (seed * 48271) % (2 ** 31 - 1)) % 256));
    await sharp(noise, { raw: { width: size, height: size, channels: 3 } }).resize(1600, 1200, { fit: 'fill' }).jpeg({ quality: 95 }).toFile(join(folder(), name));
  };
  const fits = async (file: string, quality: number) => (await sharp(file).resize({ width: 560 }).avif({ quality }).toBuffer()).length <= 7 * 1024;
  await photo('calm.jpg');
  await grain('busy.jpg', 40);
  await grain('wild.jpg', 400);
  alt({ 'calm.jpg': { alt: 'A calm street' }, 'busy.jpg': { alt: 'A busy street' }, 'wild.jpg': { alt: 'A wild street' } });
  const first = async (name: string) => plan(listWith({ 'Hello, 7:00': { photo: name } }));

  expect((await first('calm.jpg')).photos[0]!.quality).toBe(40);
  const busy = await first('busy.jpg');
  const { quality } = busy.photos[0]!;
  const crop = busy.crops.get('busy.jpg')!;
  expect(quality).toBeLessThan(40);
  expect([await fits(crop, quality!), await fits(crop, quality! + 5)]).toEqual([true, false]);
  expect((await first('wild.jpg')).problems.join()).toMatch(/too much fine detail/);
  expect((await plan(listWith({ Taxco: { photo: 'wild.jpg' } }))).problems).toEqual([]);
  applyImport(busy, busy.crops, places);
  expect(JSON.parse(readFileSync(places.photosJson, 'utf8')).hello[0]).toEqual({ src: 'hello-1.jpg', alt: 'A busy street', quality });
});

describe('the contact sheet', () => {
  test('shows each crop with its words, and escapes them', async () => {
    await photo('a.jpg');
    alt({ 'a.jpg': { alt: 'A "big" street' } });
    const { crops, ...ready } = await plan(listWith({ Taxco: { photo: 'a.jpg', moment: 'Fish & <b>chips</b>.' } }));
    const html = contactSheet(ready, crops, places.work);
    expect(html).toMatch(/<img src="crops\/[\w-]+\.jpg" alt="A &#34;big&#34; street">/);
    expect(html).toContain('Fish &#38; &#60;b&#62;chips&#60;/b&#62;.');
    expect(html).toContain('Photos: 1. Moments: 1.');
  });
});
