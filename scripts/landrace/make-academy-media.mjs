import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const LIMITS = { width: 1280, height: 720, videoBytes: 1_100_000, posterBytes: 25_000 };
const SITE_FOLDER = fileURLToPath(new URL('../../public/demos/landrace/academy/', import.meta.url));
const USAGE = 'Usage: make-academy-media.mjs <video.mp4> <captions.vtt> <poster.png> <name> [--end <seconds>] [--out <folder>]';
const POSTER_QUALITIES = [82, 74, 66, 58, 50, 42, 34];
const LENGTH_SLACK = 1;
const CUT_SLACK = 0.15;

export function parseArgs(argv) {
  const files = [];
  const options = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (!argv[i].startsWith('--')) files.push(argv[i]);
    else {
      if (!['--end', '--out'].includes(argv[i])) throw new Error(`Unknown option ${argv[i]}. ${USAGE}`);
      options[argv[i].slice(2)] = argv[i + 1];
      i += 1;
    }
  }
  const [video, captions, poster, name] = files;
  if (files.length !== 4) throw new Error(USAGE);
  if (!/^[a-z0-9-]+$/.test(name)) throw new Error(`The name may hold a-z, 0-9, and "-": ${name}`);
  const end = 'end' in options ? Number(options.end) : null;
  if (end !== null && !(end > 0)) throw new Error(`--end needs a number of seconds above 0: ${options.end}`);
  return { video, captions, poster, name, end, ...(options.out ? { out: options.out } : {}) };
}

const TIME = String.raw`(?:(\d+):)?(\d{2}):(\d{2}\.\d{3})`;
const TIMES = new RegExp(`^${TIME} +--> +${TIME}`);
const toSeconds = (hours, minutes, seconds) => Number(((Number(hours ?? 0) * 60 + Number(minutes)) * 60 + Number(seconds)).toFixed(3));

export function parseCues(vtt) {
  return vtt.replaceAll('\r\n', '\n').split(/\n{2,}/).flatMap((block) => {
    const lines = block.trim().split('\n');
    const at = lines.findIndex((line) => TIMES.test(line));
    if (at === -1) return [];
    const [, h1, m1, s1, h2, m2, s2] = lines[at].match(TIMES);
    return [{ start: toSeconds(h1, m1, s1), end: toSeconds(h2, m2, s2), text: lines.slice(at + 1).join('\n') }];
  });
}

export const cutCues = (cues, end) =>
  cues.filter((cue) => cue.start < end).map((cue) => ({ ...cue, end: Math.min(cue.end, end) }));

export const cutSentences = (cues, end) =>
  cues.filter((cue) => cue.start < end && cue.end > end + CUT_SLACK).map(({ text }) => text);

function toTime(seconds) {
  const ms = Math.round(seconds * 1000);
  const pad = (n, size = 2) => String(n).padStart(size, '0');
  return `${pad(Math.floor(ms / 3_600_000))}:${pad(Math.floor(ms / 60_000) % 60)}:${pad(Math.floor(ms / 1000) % 60)}.${pad(ms % 1000, 3)}`;
}

export const writeCues = (cues) =>
  `WEBVTT\n\n${cues.map(({ start, end, text }) => `${toTime(start)} --> ${toTime(end)}\n${text}\n`).join('\n')}`;

function readBoxes(buffer) {
  const boxes = [];
  for (let at = 0; at + 8 <= buffer.length; ) {
    const short = buffer.readUInt32BE(at);
    const size = short === 1 ? Number(buffer.readBigUInt64BE(at + 8)) : short || buffer.length - at;
    if (size < 8) throw new Error('This is not an MP4 file.');
    boxes.push({ type: buffer.toString('latin1', at + 4, at + 8), body: buffer.subarray(at + 8, at + size) });
    at += size;
  }
  return boxes;
}

export function readMp4(buffer) {
  const boxes = readBoxes(buffer);
  const types = boxes.map(({ type }) => type);
  const index = boxes.find(({ type }) => type === 'moov');
  const header = index && readBoxes(index.body).find(({ type }) => type === 'mvhd')?.body;
  if (!header) throw new Error('This MP4 file has no index.');
  const isLong = header[0] === 1;
  const scale = header.readUInt32BE(isLong ? 20 : 12);
  const length = isLong ? Number(header.readBigUInt64BE(24)) : header.readUInt32BE(16);
  return { seconds: length / scale, isFastStart: types.indexOf('moov') < types.indexOf('mdat') };
}

const run = (tool, args) => execFileSync(tool, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const streamsOf = (file) =>
  JSON.parse(run('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name,width,height,channels,avg_frame_rate', '-of', 'json', file])).streams;
const secondsOf = (file) => Number(run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]));

function encodeVideo(input, output, end) {
  run('ffmpeg', [
    '-loglevel', 'error', '-y', '-i', input, '-t', String(end),
    '-map', '0:v:0', '-map', '0:a:0', '-map_metadata', '-1', '-map_chapters', '-1', '-fflags', '+bitexact',
    '-vf', `scale=${LIMITS.width}:-2,fps=1,format=yuv420p`,
    '-c:v', 'libx264', '-level:v', '4.0', '-preset', 'veryslow', '-tune', 'stillimage', '-crf', '24', '-flags:v', '+bitexact',
    '-c:a', 'aac', '-ac', '1', '-ar', '48000', '-b:a', '48k', '-flags:a', '+bitexact',
    '-movflags', '+faststart', output,
  ]);
}

function encodePoster(input, output) {
  for (const quality of POSTER_QUALITIES) {
    run('cwebp', ['-quiet', '-metadata', 'none', '-m', '6', '-q', String(quality), '-resize', String(LIMITS.width), '0', input, '-o', output]);
    if (statSync(output).size <= LIMITS.posterBytes) return;
  }
}

function problemsOf({ video, captions, poster }, end) {
  const [picture, sound] = ['h264', 'aac'].map((codec) => streamsOf(video).find(({ codec_name }) => codec_name === codec));
  const { seconds, isFastStart } = readMp4(readFileSync(video));
  const [still] = streamsOf(poster);
  const cues = parseCues(readFileSync(captions, 'utf8'));
  const size = `${LIMITS.width}x${LIMITS.height}`;
  const isInOrder = cues.every((cue, i) => cue.start < cue.end && cue.end <= seconds && (i === 0 || cue.start >= cues[i - 1].start));
  const checks = [
    [`the video is H.264 at ${size}`, `${picture?.width}x${picture?.height}` === size],
    ['the video has one frame per second', picture?.avg_frame_rate === '1/1'],
    ['the sound is AAC with one channel', sound?.channels === 1],
    [`the video is ${end} s long, not ${seconds} s`, seconds >= end - 0.1 && seconds <= end + LENGTH_SLACK],
    ['the video starts before all of it is there', isFastStart],
    [`the video has at most ${LIMITS.videoBytes} bytes, not ${statSync(video).size}`, statSync(video).size <= LIMITS.videoBytes],
    [`the poster is ${size}`, `${still?.width}x${still?.height}` === size],
    [`the poster has at most ${LIMITS.posterBytes} bytes, not ${statSync(poster).size}`, statSync(poster).size <= LIMITS.posterBytes],
    ['there are captions, in order, all inside the video', cues.length > 0 && isInOrder],
  ];
  return checks.filter(([, isRight]) => !isRight).map(([rule]) => rule);
}

function main(argv) {
  const { video, captions, poster, name, end: wantedEnd, out = SITE_FOLDER } = parseArgs(argv);
  for (const file of [video, captions, poster]) if (!existsSync(file)) throw new Error(`No such file: ${file}`);
  const inputSeconds = secondsOf(video);
  if (wantedEnd > inputSeconds) throw new Error(`--end is ${wantedEnd}, but the video is ${inputSeconds} s long.`);
  const end = wantedEnd ?? inputSeconds;
  const draft = mkdtempSync(join(tmpdir(), 'academy-'));
  try {
    const cues = parseCues(readFileSync(captions, 'utf8'));
    const files = { video: join(draft, `${name}.mp4`), captions: join(draft, `${name}.vtt`), poster: join(draft, `${name}.webp`) };
    encodeVideo(video, files.video, end);
    writeFileSync(files.captions, writeCues(cutCues(cues, end)));
    encodePoster(poster, files.poster);
    const problems = problemsOf(files, end);
    if (problems.length > 0) throw new Error(`Not saved. These rules are broken:\n- ${problems.join('\n- ')}`);
    for (const text of cutSentences(cues, end)) console.log(`The end cuts this sentence: ${text}`);
    mkdirSync(out, { recursive: true });
    for (const file of Object.values(files)) {
      const target = join(out, file.slice(draft.length + 1));
      copyFileSync(file, target);
      console.log(`${target}: ${statSync(target).size} bytes`);
    }
  } finally {
    rmSync(draft, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.stderr || error.message);
    process.exitCode = 1;
  }
}
