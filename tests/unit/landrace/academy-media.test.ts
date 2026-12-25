import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { LIMITS, cutCues, cutSentences, parseArgs, parseCues, readMp4, writeCues } from '../../../scripts/landrace/make-academy-media.mjs';
import { courses } from '../../../src/demos/landrace/academy/content';

const SCRIPT = fileURLToPath(new URL('../../../scripts/landrace/make-academy-media.mjs', import.meta.url));
const MEDIA = fileURLToPath(new URL('../../../public/demos/landrace/academy/', import.meta.url));

const VTT = `WEBVTT

NOTE Made for this test.

1
00:00:00.000 --> 00:00:02.500 align:start
First line,
and a second one.

00:03.000 --> 00:06.250
No number, and a short time.

3
00:00:07.000 --> 00:00:09.000
The last one.
`;

describe('the captions', () => {
  test('cues are read with and without a number, hours, settings, or Windows line ends', () => {
    const cues = [
      { start: 0, end: 2.5, text: 'First line,\nand a second one.' },
      { start: 3, end: 6.25, text: 'No number, and a short time.' },
      { start: 7, end: 9, text: 'The last one.' },
    ];
    expect(parseCues(VTT)).toEqual(cues);
    expect(parseCues(VTT.replaceAll('\n', '\r\n'))).toEqual(cues);
  });

  test('a cut drops what starts later, and shortens the cue that it goes through', () => {
    const cues = parseCues(VTT);
    expect(cutCues(cues, 7)).toEqual(cues.slice(0, 2));
    expect(cutCues(cues, 6.25)).toEqual(cues.slice(0, 2));
    expect(cutCues(cues, 5)).toEqual([cues[0], { ...cues[1], end: 5 }]);
    expect(cutCues(cues, 60)).toEqual(cues);
  });

  test('a cut through a spoken sentence is named', () => {
    const cues = parseCues(VTT);
    expect(cutSentences(cues, 5)).toEqual(['No number, and a short time.']);
    expect(cutSentences(cues, 6.5)).toEqual([]);
  });

  test('written cues read back the same, past one hour too', () => {
    const cues = [...parseCues(VTT), { start: 3725.04, end: 3726.999, text: 'Late.' }];
    expect(writeCues(cues)).toMatch(/^WEBVTT\n\n00:00:00\.000 --> 00:00:02\.500\n/);
    expect(writeCues(cues)).toContain('01:02:05.040 --> 01:02:06.999');
    expect(parseCues(writeCues(cues))).toEqual(cues);
  });
});

describe('the command line', () => {
  const files = ['in.mp4', 'in.vtt', 'in.png'];

  test('the end is optional', () => {
    expect(parseArgs([...files, 'analytics'])).toEqual({ video: 'in.mp4', captions: 'in.vtt', poster: 'in.png', name: 'analytics', end: null });
    expect(parseArgs([...files, 'compliance', '--end', '102.8']).end).toBe(102.8);
  });

  test.each([
    ['a missing name', files],
    ['a name with a folder', [...files, '../x']],
    ['an end that is no number', [...files, 'x', '--end', 'soon']],
    ['an end of zero', [...files, 'x', '--end', '0']],
    ['an unknown option', [...files, 'x', '--loud']],
  ])('%s is refused', (_, argv) => {
    expect(() => parseArgs(argv)).toThrow();
  });
});

const hasTools = ['ffmpeg', 'ffprobe', 'cwebp'].every((tool) => spawnSync('which', [tool]).status === 0);

describe.skipIf(!hasTools)('the script', () => {
  const folder = mkdtempSync(join(tmpdir(), 'academy-media-'));
  const input = (name: string) => join(folder, name);
  const ffmpeg = (...args: string[]) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...args]);
  const run = (...args: string[]) =>
    spawnSync('node', [SCRIPT, input('in.mp4'), input('in.vtt'), input('in.png'), ...args, '--out', input('out')], { encoding: 'utf8' });

  beforeAll(() => {
    const picture = ['-f', 'lavfi', '-i', 'testsrc2=size=1920x1080:rate=25:duration=12'];
    const tone = ['-f', 'lavfi', '-i', 'sine=frequency=300:sample_rate=48000:duration=12'];
    ffmpeg(...picture, ...tone, '-ac', '2', '-c:v', 'libx264', '-preset', 'ultrafast', '-metadata', 'title=Private title', input('in.mp4'));
    ffmpeg('-f', 'lavfi', '-i', 'color=c=0x0d0f17:size=1920x1080', '-frames:v', '1', input('in.png'));
    writeFileSync(input('in.vtt'), VTT);
  }, 60_000);
  afterAll(() => rmSync(folder, { recursive: true, force: true }));

  test('it makes a small video, its captions, and its poster, and leaves out what comes after the end', () => {
    const result = run('short', '--end', '6.5');
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
    expect(readdirSync(input('out')).sort()).toEqual(['short.mp4', 'short.vtt', 'short.webp']);
    const probe = JSON.parse(
      execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', input('out/short.mp4')], { encoding: 'utf8' }),
    );
    expect(probe.streams).toMatchObject([
      { codec_name: 'h264', level: 40, width: 1280, height: 720, pix_fmt: 'yuv420p', avg_frame_rate: '1/1' },
      { codec_name: 'aac', channels: 1 },
    ]);
    expect(JSON.stringify(probe)).not.toContain('Private title');
    const { seconds, isFastStart } = readMp4(readFileSync(input('out/short.mp4')));
    expect(seconds).toBeGreaterThanOrEqual(6.5);
    expect(seconds).toBeLessThan(7.6);
    expect(isFastStart).toBe(true);
    expect(parseCues(readFileSync(input('out/short.vtt'), 'utf8'))).toHaveLength(2);
  }, 60_000);

  test('it says when the end cuts a sentence, and still makes the files', () => {
    const result = run('cut', '--end', '5');
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('No number, and a short time.');
  }, 60_000);

  test('a file that breaks a rule is not published', () => {
    ffmpeg('-f', 'lavfi', '-i', 'color=c=black:size=1080x1920', '-frames:v', '1', input('tall.png'));
    const args = [SCRIPT, input('in.mp4'), input('in.vtt'), input('tall.png'), 'tall', '--out', input('out')];
    const result = spawnSync('node', args, { encoding: 'utf8' });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('1280x720');
    expect(existsSync(input('out/tall.mp4'))).toBe(false);
  }, 60_000);

  test('an end after the last second is refused', () => {
    const result = run('late', '--end', '40');
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('12');
    expect(existsSync(input('out/late.mp4'))).toBe(false);
  }, 60_000);
});

describe('the files on the site', () => {
  const names = [...new Set(courses.map(({ lesson }) => lesson.video.file))];

  test('there are three for each lesson, and no others', () => {
    const wanted = names.flatMap((name) => ['mp4', 'vtt', 'webp'].map((ending) => `${name}.${ending}`));
    expect(readdirSync(MEDIA).sort()).toEqual(wanted.sort());
  });

  test.each(names)('%s: small enough, starts at once, and its captions fit inside it', (name) => {
    const { seconds, isFastStart } = readMp4(readFileSync(join(MEDIA, `${name}.mp4`)));
    expect(statSync(join(MEDIA, `${name}.mp4`)).size).toBeLessThanOrEqual(LIMITS.videoBytes);
    expect(statSync(join(MEDIA, `${name}.webp`)).size).toBeLessThanOrEqual(LIMITS.posterBytes);
    expect(isFastStart).toBe(true);
    const cues = parseCues(readFileSync(join(MEDIA, `${name}.vtt`), 'utf8'));
    expect(cues.length).toBeGreaterThan(0);
    expect(cues.filter(({ start, end }) => start >= end || end > seconds)).toEqual([]);
  });

  test('the length that an approved lesson names is the length of its video', () => {
    for (const { status, lesson } of courses) {
      if (status !== 'approved') continue;
      const { seconds } = readMp4(readFileSync(join(MEDIA, `${lesson.video.file}.mp4`)));
      expect(Math.abs(seconds - lesson.video.seconds), lesson.title).toBeLessThanOrEqual(1);
    }
  });
});
