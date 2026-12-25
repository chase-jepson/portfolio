import { mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { aboutPictureProblems } from '../../scripts/launch/about-pictures';
import { otherBuiltChanges, otherChanges, parseChanges } from '../../scripts/launch/changes';
import { reasonsToWait, type Facts } from '../../scripts/launch/go-live';
import { headersFor, parseRules } from '../../scripts/launch/header-rules';
import { addressOf } from '../../scripts/launch/live-check';
import { manifestOf, withoutAboutRule, type Receipt } from '../../scripts/launch/receipt';
import { isFree } from '../../scripts/launch/serve';
import { runStep, sideBySide } from '../../scripts/launch/steps';

const sharp = createRequire(realpathSync('node_modules/astro/package.json'))('sharp');
let dir = '';
beforeEach(() => void (dir = mkdtempSync(join(tmpdir(), 'launch-gates-'))));
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('only photos and moments may change in the repo', () => {
  const others = (diff: string) => otherChanges(parseChanges(diff));

  test('photos, their list, and the moments pass', () => {
    expect(others('A\tsrc/assets/about/taxco-1.jpg\nD\tsrc/assets/about/pisa-2.jpg\nM\tsrc/components/about/photos.json\nM\tsrc/components/about/moments.json\n')).toEqual([]);
  });

  test.each([
    'M\tsrc/components/about/story.ts', 'M\tsrc/pages/index.astro', 'A\tsrc/assets/about/IMG_1234.HEIC', 'A\tsrc/assets/about/taxco-1.png',
    'D\tsrc/components/about/photos.json', 'M\tpackage.json', 'M\tworker/index.ts', 'A\tsrc/assets/other/taxco-1.jpg', 'M\ttests/unit/about-story.test.ts',
  ])('%s does not', (line) => expect(others(line)).toHaveLength(1));

  test('a renamed file counts under both names', () => {
    expect(others('R100\tsrc/a.ts\tsrc/b.ts')).toEqual(['R100 src/a.ts', 'R100 src/b.ts']);
  });
});

describe('every other page of the build must be the same', () => {
  const before = { 'index.html': 'h1', 'about/index.html': 'a1', '_astro/home.AAAA1111.js': 'j1', _headers: 'x1', 'sitemap.xml': 's1' };
  const texts: Record<string, string> = { 'index.html': '<script src="/_astro/home.AAAA1111.js">', 'about/index.html': '<img src="/_astro/taxco-1.BBBB2222.avif">', '_astro/home.AAAA1111.js': 'import "./part.CCCC3333.js"', _headers: '', 'sitemap.xml': '' };
  const others = (after: Record<string, string>, more: Record<string, string> = {}) => otherBuiltChanges(before, after, (file) => ({ ...texts, ...more })[file] ?? '');

  test('a new About page with its new pictures passes, and so does its own header rule', () => {
    expect(others({ ...before, 'about/index.html': 'a2', '_astro/taxco-1.BBBB2222.avif': 'p1', _headers: 'x2' })).toEqual([]);
  });

  test('a change in another page, in a list, or a page that is gone does not', () => {
    const { 'sitemap.xml': _, ...without } = before;
    expect(others({ ...before, 'index.html': 'h2' })).toEqual(['index.html']);
    expect(others({ ...before, 'sitemap.xml': 's2' })).toEqual(['sitemap.xml']);
    expect(others(without)).toEqual(['sitemap.xml']);
  });

  test('a picture or a script that another page also leads to does not, even through a script', () => {
    const picture = { ...before, '_astro/taxco-1.BBBB2222.avif': 'p1' };
    expect(others(picture, { 'index.html': '<img src="/_astro/taxco-1.BBBB2222.avif">' })).toEqual(['_astro/taxco-1.BBBB2222.avif']);
    expect(others({ ...before, '_astro/part.CCCC3333.js': 'n1' })).toEqual(['_astro/part.CCCC3333.js']);
  });

  test('the rest of _headers is compared without the About rule', () => {
    const headers = (hash: string) => `/*\n  A: 1\n\n/about/\n  ! A\n  A: ${hash}\n\n/demos/x/\n  B: 2\n`;
    expect(withoutAboutRule(headers('one'))).toBe(withoutAboutRule(headers('two')));
    expect(withoutAboutRule(headers('one'))).toContain('/demos/x/');
    expect(withoutAboutRule(headers('one'))).not.toContain('/about/');
  });
});

describe('the pictures of the built About page', () => {
  const build = async ({ html, exif = false, photos = {}, moments = {} }: { html: string; exif?: boolean; photos?: object; moments?: object }) => {
    mkdirSync(join(dir, 'dist/about'), { recursive: true });
    mkdirSync(join(dir, 'dist/_astro'));
    writeFileSync(join(dir, 'dist/about/index.html'), html);
    const image = sharp({ create: { width: 8, height: 8, channels: 3, background: '#fff' } });
    await (exif ? image.withExif({ IFD3: { GPSLatitudeRef: 'N' } }) : image).webp().toFile(join(dir, 'dist/_astro/a.webp'));
    writeFileSync(join(dir, 'photos.json'), JSON.stringify(photos));
    writeFileSync(join(dir, 'moments.json'), JSON.stringify({ moments }));
    return aboutPictureProblems({ dist: join(dir, 'dist'), files: ['_astro/a.webp'], source: dir }, sharp);
  };
  const photos = { taxco: [{ src: 'taxco-1.jpg', alt: 'Houses & "hills"' }] };

  test('all there: nothing to say', async () => {
    expect(await build({ html: '<img src="a" alt="Houses &#38; &quot;hills&quot;"><p>I can’t forget &amp; won’t.</p>', photos, moments: { taxco: 'I can’t forget & won’t.' } })).toEqual([]);
  });
  test('a missing photo, a changed sentence, no alt text, and a place in a picture', async () => {
    const found = (await build({ html: '<img src="a"><p>I can forget.</p>', exif: true, photos, moments: { taxco: 'I can’t forget.' } })).join('\n');
    expect(found).toMatch(/no alt text at all/);
    expect(found).toMatch(/taxco-1\.jpg is not on the page/);
    expect(found).toMatch(/taxco: its sentence is not on the page/);
    expect(found).toMatch(/a\.webp still says something/);
  });
});

describe('going live', () => {
  const step = { name: 'x', isOk: true, seconds: 1 };
  const receipt = (kind: Receipt['kind'], commit: string, more: Partial<Receipt> = {}): Receipt => ({ kind, commit, at: '', steps: [step], files: { 'index.html': 'a' }, ...more });
  const good: Facts = { commit: 'c2', isClean: true, full: receipt('full', 'c1'), photos: receipt('photos', 'c2', { base: 'c1' }), files: { 'index.html': 'a' }, secrets: ['RESUME_TO'] };

  test('goes when the bytes, the commits, and the secret are right', () => expect(reasonsToWait(good)).toEqual([]));

  test.each<[string, Partial<Facts>, RegExp]>([
    ['a file that is not committed', { isClean: false }, /not committed/],
    ['a commit after the check', { commit: 'c3' }, /photo check passed on c2/],
    ['a newer full check', { full: receipt('full', 'c9') }, /last full check/],
    ['a step that failed', { photos: receipt('photos', 'c2', { base: 'c1', steps: [{ ...step, isOk: false }] }) }, /photos check did not pass/],
    ['a check without steps', { full: receipt('full', 'c1', { steps: [] }) }, /full check did not pass/],
    ['another build', { files: { 'index.html': 'b' } }, /not the site that was checked/],
    ['a file too many', { files: { 'index.html': 'a', 'new.html': 'n' } }, /new\.html/],
    ['no address for the form', { secrets: [] }, /RESUME_TO/],
  ])('waits for %s', (_, change, reason) => expect(reasonsToWait({ ...good, ...change }).join('\n')).toMatch(reason));
});

test('header rules add up as Cloudflare does it: by path, with ! to take one away', () => {
  const rules = parseRules('# note\n/demos/*\n  X-Robots-Tag: noindex\n/*\n  A: one\n  B: two: three\n/demos/x/\n  ! A\n  A: own\n');
  expect(headersFor(rules, '/')).toEqual({ a: 'one', b: 'two: three' });
  expect(headersFor(rules, '/demos/x/')).toEqual({ a: 'own', b: 'two: three', 'x-robots-tag': 'noindex' });
  expect(headersFor(rules, '/demos/y/')).toEqual({ a: 'one', b: 'two: three', 'x-robots-tag': 'noindex' });
});

test('a built file has the address that a visitor uses', () => {
  expect(['index.html', 'about/index.html', 'og.png', '404.html'].map(addressOf)).toEqual(['/', '/about/', '/og.png', '/no-such-page-for-the-live-check/']);
});

test('a step that fails says so, keeps its log, and does not hide the others', async () => {
  const results = await sideBySide([{ name: 'good', run: ['node', '-e', ''] }, { name: 'bad', run: ['node', '-e', 'console.log("why"); process.exit(3)'] }], dir);
  expect(results.map(({ isOk }) => isOk)).toEqual([true, false]);
  expect(results[1]!.problem).toMatch(/exit 3/);
  expect((await runStep({ name: 'gone', run: ['no-such-program-here'] }, dir)).isOk).toBe(false);
  expect(readdirSync(dir).toSorted()).toEqual(['bad.log', 'gone.log', 'good.log']);
});

test.each(['127.0.0.1', '::1'])('a port that another server holds on %s alone is not free', async (host) => {
  const other = createServer();
  await new Promise<void>((resolve) => other.listen(0, host, resolve));
  const { port } = other.address() as AddressInfo;
  expect(await isFree(port)).toBe(false);
  await new Promise((resolve) => other.close(resolve));
  expect(await isFree(port)).toBe(true);
});

test('the list of built files is the same for every spelling of the folder', () => {
  mkdirSync(join(dir, 'dist/about'), { recursive: true });
  for (const file of ['index.html', '404.html', 'about/index.html', '_headers']) writeFileSync(join(dir, 'dist', file), file);
  const files = manifestOf(join(dir, 'dist'));
  expect(Object.keys(files)).toEqual(expect.arrayContaining(['404.html', 'about/index.html']));
  const from = relative(process.cwd(), join(dir, 'dist'));
  for (const folder of [`${dir}/dist/`, `${dir}/./dist`, from, `./${from}/`]) expect(manifestOf(folder)).toEqual(files);
});
