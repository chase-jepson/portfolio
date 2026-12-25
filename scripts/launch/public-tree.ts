import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { replaceClips } from './public-clips.ts';
import { isNoteFile, withoutComments } from './public-comments.ts';
import { privatePaths, readTerms, scanCommit, scanFiles, type Finding, type Terms } from './public-scan.ts';

const [ACCOUNT, HOST] = ['33939801+chase-jepson', 'users.noreply.github.com'];
export const IDENTITY = { name: 'Chase Jepson', email: `${ACCOUNT}@${HOST}` };
const MESSAGE = 'feat: chasejepson.com';
export const ONLY_MINE: readonly string[] = [
  'tests/fixtures/private-data-required',
  'scripts/landrace/build-name-blocklist.ts',
  'tests/unit/landrace/build-name-blocklist.test.ts',
];

export interface PublicTree {
  files: number;
  cleaned: string[];
  replaced: string[];
  commit: string;
}

const listTree = (folder: string): string[] =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => !entry.isDirectory())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)))
    .filter((file) => !file.startsWith('.git/'))
    .toSorted();

export class PrivateFound extends Error {
  readonly findings: readonly Finding[];
  constructor(findings: readonly Finding[]) {
    super(`The public copy would show ${findings.length} private thing(s):\n${findings.map(({ file, line, why }) => `  ${file}${line ? `:${line}` : ''}  ${why}`).join('\n')}`);
    this.findings = findings;
  }
}

export async function makePublicTree({ repo, commit, out, terms }: { repo: string; commit: string; out: string; terms: Terms }): Promise<PublicTree> {
  if (existsSync(out)) throw new Error(`${out} exists already. Name a new folder.`);
  mkdirSync(out, { recursive: true });
  const archive = execFileSync('git', ['-C', repo, 'archive', '--format=tar', commit], { maxBuffer: 1024 * 1024 * 1024 });
  execFileSync('tar', ['-x', '-C', out], { input: archive });

  const isLeftOut = (file: string) => ONLY_MINE.includes(file) || isNoteFile(file);
  listTree(out).filter(isLeftOut).forEach((file) => rmSync(join(out, file)));
  const files = listTree(out);
  if (privatePaths(files).length > 0) throw new PrivateFound(await scanFiles(out, files, terms));

  const replaced = await replaceClips(out, files);
  const cleaned: string[] = [];
  for (const file of files) {
    const path = join(out, file);
    const before = readFileSync(path, 'utf8');
    const after = await withoutComments(file, before);
    if (after === before) continue;
    writeFileSync(path, after);
    cleaned.push(file);
  }

  const findings = await scanFiles(out, files, terms);
  if (findings.length > 0) throw new PrivateFound(findings);

  const git = (...args: string[]) =>
    execFileSync('git', ['-C', out, '-c', `user.name=${IDENTITY.name}`, '-c', `user.email=${IDENTITY.email}`, '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...args], {
      encoding: 'utf8',
      env: { PATH: process.env.PATH, HOME: out, GIT_CONFIG_NOSYSTEM: '1' },
    }).trim();
  git('init', '--quiet', '--initial-branch=main');
  git('add', '--all', '--force');
  git('commit', '--quiet', '-m', MESSAGE);
  const inCommit = scanCommit(out, IDENTITY, terms);
  if (inCommit.length > 0) {
    rmSync(join(out, '.git'), { recursive: true, force: true });
    throw new PrivateFound(inCommit);
  }
  return { files: files.length, cleaned, replaced, commit: git('rev-parse', 'HEAD') };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const { values, positionals } = parseArgs({ allowPositionals: true, options: { terms: { type: 'string' } } });
    const [commit, out] = positionals;
    if (!commit || !out || !values.terms) throw new Error('pnpm public:tree <commit> <new folder> --terms <private list>');
    const made = await makePublicTree({ repo: process.cwd(), commit, out, terms: readTerms(values.terms) });
    console.log(`${out}: ${made.files} files in one commit, ${made.commit.slice(0, 8)}, by ${IDENTITY.email}.`);
    console.log(`Comments left out of ${made.cleaned.length} files, and ${made.replaced.length} files of clips by others. The scan found nothing private.`);
    console.log('Nothing was pushed.');
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
