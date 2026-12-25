import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PACKAGE = '@fontsource/open-sans@5.3.1';
const PACKAGE_SHA512 = 'wlDkPKQM9qrD98W/7UfeAMv3fBcBX8WZo+EqhFK4ePRCvEAe1LELSz6KJ1UQYa44x9fTXMBOolQZ8lsGx4Q5Rw==';
const FONT_TOOLS = ['--from', 'fonttools==4.69.1', '--with', 'brotli==1.2.1'];
const OUT = fileURLToPath(new URL('../../src/demos/go-live-forecast/fonts/', import.meta.url));
const LICENSE_OUT = fileURLToPath(new URL('../../public/demos/go-live-forecast/open-sans-OFL.txt', import.meta.url));

const CHARACTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 ,.:%+-−';
const WEIGHTS = [400, 600];

const workDir = mkdtempSync(join(tmpdir(), 'open-sans-'));
const packed = execFileSync('npm', ['pack', PACKAGE, '--ignore-scripts', '--silent', '--pack-destination', workDir], { encoding: 'utf8' });
const archive = join(workDir, packed.trim());
const hash = createHash('sha512').update(readFileSync(archive)).digest('base64');
if (hash !== PACKAGE_SHA512) throw new Error(`${PACKAGE} has an unexpected hash: ${hash}`);
execFileSync('tar', ['-xzf', archive, '-C', workDir]);
copyFileSync(join(workDir, 'package', 'LICENSE'), LICENSE_OUT);

for (const weight of WEIGHTS) {
  const target = join(OUT, `open-sans-${weight}.woff2`);
  execFileSync('uvx', [
    ...FONT_TOOLS, 'pyftsubset', join(workDir, 'package', 'files', `open-sans-latin-${weight}-normal.woff2`),
    `--output-file=${target}`,
    `--text=${CHARACTERS}`,
    '--flavor=woff2',
    '--layout-features=kern',
    '--no-hinting',
    '--name-IDs=0,1,2,4,6,14',
    '--drop-tables+=STAT,GDEF,gasp,prep',
  ]);
  console.log(`open-sans-${weight}.woff2: ${statSync(target).size} bytes`);
}
rmSync(workDir, { recursive: true });
