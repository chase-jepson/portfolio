import { existsSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { addPhoto, slots } from '../../scripts/about/add-photo.mjs';
import photos from '../../src/components/about/photos.json';
import { story } from '../../src/components/about/story';

const sharp = createRequire(realpathSync('node_modules/astro/package.json'))('sharp');
const ALT = 'White houses on a hill';
let dir = '';
let options: { assets: string; list: string };

const phonePhoto = async (name: string, width = 2000, height = 1500) => {
  const file = join(dir, name);
  await sharp({ create: { width, height, channels: 3, background: '#4a7a8a' } })
    .withExif({ IFD0: { Make: 'Phone' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '18/1 33/1 0/1' } })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toFile(file);
  return file;
};
const listed = () => JSON.parse(readFileSync(options.list, 'utf8'));

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'about-photo-test-'));
  options = { assets: join(dir, 'assets'), list: join(dir, 'photos.json') };
  writeFileSync(options.list, '{}\n');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

test('a photo comes out upright, 4:3, and with nothing about where it was taken', async () => {
  const file = await phonePhoto('in.jpg');
  expect((await sharp(file).metadata()).exif).toBeDefined();
  const added = await addPhoto({ where: 'taxco', file, alt: ALT, ...options });
  const out = await sharp(join(options.assets, added.src)).metadata();
  expect([out.width, out.height, out.orientation, out.exif, out.xmp]).toEqual([1600, 1200, undefined, undefined, undefined]);
  expect(listed()).toEqual({ taxco: [{ src: 'taxco-1.jpg', alt: ALT }] });
});

test('a photo taken on its side is turned, the right way around', async () => {
  const [BLUE, RED] = ['#2040c0', '#c02020'];
  const half = { width: 1000, height: 1500, channels: 3 as const };
  const file = join(dir, 'two-colors.jpg');
  await sharp({ create: { ...half, width: 2000, background: RED } })
    .composite([{ input: { create: { ...half, background: BLUE } }, left: 0, top: 0 }])
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toFile(file);
  const isBlue = async (src: string) => {
    const { data, info } = await sharp(join(options.assets, src)).raw().toBuffer({ resolveWithObject: true });
    return [40, info.width - 40].map((x) => {
      const i = (Math.round(info.height / 4) * info.width + x) * info.channels;
      return data[i + 2]! > data[i]!;
    });
  };
  const top = await addPhoto({ where: 'taxco', file, alt: ALT, keep: 'top', ...options });
  const bottom = await addPhoto({ where: 'taxco', file, alt: ALT, keep: 'bottom', ...options });
  expect(await isBlue(top.src)).toEqual([true, true]);
  const { data, info } = await sharp(join(options.assets, bottom.src)).raw().toBuffer({ resolveWithObject: true });
  const last = data.length - info.channels;
  expect(data[last]! > data[last + 2]!, 'red at the bottom').toBe(true);
});

test('a place takes three photos; --replace starts again and removes the old files', async () => {
  const file = await phonePhoto('in.jpg');
  for (let i = 0; i < 3; i++) await addPhoto({ where: 'oaxaca', file, alt: ALT, ...options });
  expect(listed().oaxaca).toHaveLength(3);
  await expect(addPhoto({ where: 'oaxaca', file, alt: ALT, ...options })).rejects.toThrow(/3 photos already/);
  await addPhoto({ where: 'oaxaca', file, alt: ALT, replace: true, ...options });
  expect(listed().oaxaca.map(({ src }: { src: string }) => src)).toEqual(['oaxaca-4.jpg']);
  expect(readdirSync(options.assets)).toEqual(['oaxaca-4.jpg']);
});

test('a wrong place, a missing file, no words, or a tiny photo changes nothing', async () => {
  const file = await phonePhoto('in.jpg');
  const tiny = await phonePhoto('tiny.jpg', 500, 400);
  await expect(addPhoto({ where: 'atlantis', file, alt: ALT, ...options })).rejects.toThrow(/not a place/);
  await expect(addPhoto({ where: 'taxco', file: join(dir, 'none.jpg'), alt: ALT, ...options })).rejects.toThrow(/no file/);
  await expect(addPhoto({ where: 'taxco', file, alt: ' ', ...options })).rejects.toThrow(/what the photo shows/);
  await expect(addPhoto({ where: 'taxco', file: tiny, alt: ALT, ...options })).rejects.toThrow(/at least 720/);
  expect(listed()).toEqual({});
  expect(existsSync(options.assets)).toBe(false);
});

test('the script knows every slot of the page, and the page knows every photo in the list', () => {
  expect(slots().toSorted()).toEqual(['hello', 'climbing', 'mycology', ...Object.keys(story.places)].toSorted());
  for (const [slot, entries] of Object.entries(photos as Record<string, { src: string; alt: string }[]>)) {
    expect(slots()).toContain(slot);
    for (const { src, alt } of entries) {
      expect(existsSync(`src/assets/about/${src}`), src).toBe(true);
      expect(alt.length).toBeGreaterThan(7);
    }
  }
});
