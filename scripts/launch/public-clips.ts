import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CLIPS = 'src/demos/weedy/gifs/';
const LEAF = 'weedy';
const WORDS = 'src/demos/weedy/reactions.ts';

interface Picture {
  metadata(): Promise<{ width: number; height: number; pageHeight?: number }>;
  resize(width: number, height: number, options: { fit: 'contain'; background: string }): Picture;
  toFormat(format: string): Picture;
  toBuffer(): Promise<Buffer>;
}
const astro = realpathSync(fileURLToPath(new URL('../../node_modules/astro/package.json', import.meta.url)));
const sharp = createRequire(astro)('sharp') as (file: string, options?: { animated: boolean }) => Picture;

const isOthersClip = (file: string) => file.startsWith(CLIPS) && basename(file, extname(file)) !== LEAF;

function describeLeaf(root: string): void {
  const file = join(root, WORDS);
  const text = readFileSync(file, 'utf8');
  const leaf = new RegExp(`file: '${LEAF}',\\s+alt: ('[^'\\n]+'),`).exec(text)?.[1];
  const alts = /^( +alt: )'[^'\n]+',$/gm;
  const entries = text.match(/^ +file: '/gm)?.length;
  if (!leaf || text.match(alts)?.length !== entries) throw new Error(`${WORDS} looks different now: the texts of the clips can't be changed`);
  writeFileSync(file, text.replace(alts, (_, start: string) => `${start}${leaf},`));
}

export async function replaceClips(root: string, files: readonly string[]): Promise<string[]> {
  const clips = files.filter(isOthersClip);
  for (const [index, file] of clips.entries()) {
    const format = extname(file).slice(1);
    const leaf = join(root, dirname(file), `${LEAF}.${format}`);
    if (!existsSync(leaf)) throw new Error(`No leaf to put in the place of ${file}`);
    const { width, height, pageHeight } = await sharp(join(root, file), { animated: true }).metadata();
    const background = `hsl(${(index * 360) / clips.length}, 60%, 90%)`;
    const standIn = sharp(leaf, { animated: true }).resize(width, pageHeight ?? height, { fit: 'contain', background });
    writeFileSync(join(root, file), await standIn.toFormat(format).toBuffer());
  }
  if (clips.length > 0 && files.includes(WORDS)) describeLeaf(root);
  return clips;
}
