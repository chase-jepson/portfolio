import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const FONT_TOOLS = ['--from', 'fonttools==4.69.1', '--with', 'brotli==1.2.1'];
const inRepo = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));

const LETTERS_AND_DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const SPANISH = '¡¿ÁÉÍÑÓÚÜáéíñóúü';
const SENTENCE_MARKS = ` !"%&'()+,-./:;?`;
const TYPOGRAPHY = '\u00a0·–—‘’“”…';
const TYPED_MARKS = '#$*<=>@_~';
const MATH = '×÷−';

const PROSE = LETTERS_AND_DIGITS + SPANISH + SENTENCE_MARKS + TYPOGRAPHY;
const DEMO_TEXT = `${PROSE}${TYPED_MARKS}${MATH}[\\]^\`{|}•°®™©½¼¢€`;

const REPORT_SIGNS = '←→↑↓↗›‹⌄▲▼▸▾≥≤©';

const FAMILIES = [
  {
    package: '@fontsource/jost@5.3.1',
    sha512: '6UPWMmnf1toSJKwYy/h1bVrUo+ORtkOwlJWwfxQHGpdPc1306UKajSAEAEVU0OKVila82QMdj2Am5ckzkhW+Bw==',
    out: inRepo('src/fonts/'),
    license: inRepo('public/fonts/OFL.txt'),
    features: 'kern',
    files: [
      { from: 'jost-latin-400-normal.woff2', to: 'jost-400.woff2', characters: PROSE + TYPED_MARKS + MATH },
      { from: 'jost-latin-400-italic.woff2', to: 'jost-400-italic.woff2', characters: PROSE },
      { from: 'jost-latin-600-normal.woff2', to: 'jost-600.woff2', characters: PROSE },
    ],
  },
  {
    package: '@fontsource/roboto@5.3.1',
    sha512: 'tkzW42hwQnrcWdr3yjZldgTslD3z9l8z93BE478r/hAWTDKoq4fZR6tgAaGVheYH8j+M/ffa8R8iaDPsau2fyw==',
    out: inRepo('src/demos/kit/fonts/'),
    license: inRepo('public/demos/kit/roboto-license.txt'),
    features: 'kern,liga',
    files: [400, 500, 600, 700].map((weight) => ({
      from: `roboto-latin-${weight}-normal.woff2`,
      to: `roboto-${weight}.woff2`,
      characters: DEMO_TEXT,
    })),
  },
  {
    package: '@fontsource-variable/hanken-grotesk@5.3.1',
    sha512: 'ySeVPck2WO9F12RQchVM102SIfKWVR7mnP0cMBMO9XN2hKduqluDJkZ3mCVKRcWP9YaZj4ZZ9gKNitzGc9izFA==',
    out: inRepo('src/demos/winston-reports/fonts/'),
    license: inRepo('public/demos/winston-reports/hanken-grotesk-license.txt'),
    features: 'kern,liga,tnum',
    files: [{ from: 'hanken-grotesk-latin-wght-normal.woff2', to: 'hanken-grotesk.woff2', characters: `${DEMO_TEXT}${REPORT_SIGNS}` }],
  },
];

function downloadPackage(name, sha512, dir) {
  const packed = execFileSync('npm', ['pack', name, '--ignore-scripts', '--silent', '--pack-destination', dir], { encoding: 'utf8' });
  const archive = join(dir, packed.trim());
  const hash = createHash('sha512').update(readFileSync(archive)).digest('base64');
  if (hash !== sha512) throw new Error(`${name} has an unexpected hash: ${hash}`);
  execFileSync('tar', ['-xzf', archive, '-C', dir]);
  return join(dir, 'package');
}

function subset(source, target, characters, features) {
  execFileSync('uvx', [
    ...FONT_TOOLS, 'pyftsubset', source,
    `--output-file=${target}`,
    `--text=${characters}`,
    '--flavor=woff2',
    `--layout-features=${features}`,
    '--no-hinting',
    '--name-IDs=0,1,2,4,6,14',
    '--drop-tables+=STAT,GDEF,gasp,prep',
  ]);
}

for (const family of FAMILIES) {
  const workDir = mkdtempSync(join(tmpdir(), 'fonts-'));
  const source = downloadPackage(family.package, family.sha512, workDir);
  mkdirSync(family.out, { recursive: true });
  mkdirSync(dirname(family.license), { recursive: true });
  copyFileSync(join(source, 'LICENSE'), family.license);
  for (const { from, to, characters } of family.files) {
    subset(join(source, 'files', from), join(family.out, to), characters, family.features);
    console.log(`${to}: ${statSync(join(family.out, to)).size} bytes`);
  }
  rmSync(workDir, { recursive: true });
}
