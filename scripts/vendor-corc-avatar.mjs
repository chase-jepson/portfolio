import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPTS = ['corc-arm-3d.js', 'corc-renderer.js', 'corc-animations.js', 'corc-controller.js'];
const TARGET = fileURLToPath(new URL('../src/demos/corc/avatar/', import.meta.url));

const USED_DATA = ['arm-piece', 'cap-mesh', 'deform', 'depth', 'joint', 'pivot', 'upper-contour', 'volume-rings'];
const NOTE_ATTRIBUTES = new RegExp(
  `\\s(?:data-(?!(?:${USED_DATA.join('|')})=)[\\w-]+|(?:xmlns:)?inkscape(?::\\w+)?|role|aria-labelledby)="[^"]*"`,
  'g',
);
const PATH_DECIMALS = 1;

const SCRIPT_HEADER = '// @ts-nocheck\n// Copied by scripts/vendor-corc-avatar.mjs. Change the source, not this file.\n';

const roundPath = (path) =>
  path.replace(/\d+\.\d+/g, (number) => String(Number(Number(number).toFixed(PATH_DECIMALS))));

function cleanSvg(html) {
  const [svg] = html.match(/<svg class="avatar"[\s\S]*?<\/svg>/) ?? [];
  if (!svg) throw new Error('corc-animation-demo.html has no <svg class="avatar">');
  return svg
    .replace(/<(metadata|title|desc)\b[\s\S]*?<\/\1>\s*/g, '')
    .replace(NOTE_ATTRIBUTES, '')
    .replace(/\sd="([^"]*)"/g, (_, path) => ` d="${roundPath(path)}"`)
    .replace('<svg ', '<svg aria-hidden="true" ');
}

const source = process.argv[2];
if (!source) {
  console.error('Usage: node scripts/vendor-corc-avatar.mjs <source-folder>');
  process.exit(1);
}

const page = await readFile(join(source, 'corc-animation-demo.html'), 'utf8');
const scripts = await Promise.all(
  SCRIPTS.map(async (name) => [name, SCRIPT_HEADER + (await readFile(join(source, name), 'utf8'))]),
);
await mkdir(TARGET, { recursive: true });
for (const [name, text] of [['avatar.svg.html', `${cleanSvg(page)}\n`], ...scripts]) {
  await writeFile(join(TARGET, name), text);
  console.log(`${name}: ${Buffer.byteLength(text)} bytes`);
}
