import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { VENDORED, resolveCommit, syncVendor, type Pinned } from '../../scripts/sync-use-ai.mjs';

const sha = (b: Buffer | string) => createHash('sha256').update(b).digest('hex');
const root = join(import.meta.dirname, '../..');
const vendorDir = join(root, 'public/demos/use-ai/vendor');
const pinned = JSON.parse(readFileSync(join(root, 'src/demos/use-ai/PINNED.json'), 'utf8')) as Pinned;
const repo = process.env.USE_AI_REPO ?? join(homedir(), 'Projects/use-ai');

describe('use-ai vendor', () => {
  it('syncVendor writes the three files and records their sha256', () => {
    const dir = mkdtempSync(join(tmpdir(), 'use-ai-'));
    const outDir = join(dir, 'vendor');
    const pinnedPath = join(dir, 'sub', 'PINNED.json');
    const bytes = (n: string) => Buffer.from(`bytes of ${n}\r\n\u00e9`);
    syncVendor({ commit: 'abc123', outDir, pinnedPath, readAtCommit: bytes });
    for (const n of VENDORED) expect(readFileSync(join(outDir, n))).toEqual(bytes(n));
    const expected = { commit: 'abc123', files: Object.fromEntries(VENDORED.map((n) => [n, sha(bytes(n))])) };
    const raw = readFileSync(pinnedPath, 'utf8');
    expect(JSON.parse(raw)).toEqual(expected);
    expect(raw.endsWith('\n')).toBe(true);
  });

  it('syncVendor writes nothing when the commit is missing', () => {
    const dir = mkdtempSync(join(tmpdir(), 'use-ai-'));
    const outDir = join(dir, 'vendor');
    const pinnedPath = join(dir, 'PINNED.json');
    const readAtCommit = (n: string) => {
      if (n === 'main.js') throw new Error('bad commit');
      return Buffer.from('x');
    };
    expect(() => syncVendor({ commit: 'nope', outDir, pinnedPath, readAtCommit })).toThrow('bad commit');
    expect(existsSync(outDir)).toBe(false);
    expect(existsSync(pinnedPath)).toBe(false);
  });

  it('vendored files match PINNED.json', () => {
    for (const n of VENDORED) expect(sha(readFileSync(join(vendorDir, n)))).toBe(pinned.files[n]);
  });

  it.skipIf(!existsSync(join(repo, '.git')))('vendored files equal git show at the pinned commit', () => {
    for (const n of VENDORED) {
      const src = execFileSync('git', ['-C', repo, 'show', `${pinned.commit}:frontend/${n}`], { maxBuffer: 64 * 1024 * 1024 });
      expect(readFileSync(join(vendorDir, n)).equals(src)).toBe(true);
    }
  });
});

describe('resolveCommit', () => {
  const git = (cwd: string, ...args: string[]) =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd, encoding: 'utf8' }).trim();

  it('turns a branch name into the full commit hash, so the pin cannot drift', () => {
    const repo = mkdtempSync(join(tmpdir(), 'use-ai-resolve-'));
    git(repo, 'init', '-q', '-b', 'main');
    git(repo, 'commit', '-q', '--allow-empty', '-m', 'one');
    const full = git(repo, 'rev-parse', 'HEAD');
    expect(resolveCommit(repo, 'main')).toBe(full);
    expect(resolveCommit(repo, full.slice(0, 7))).toBe(full);
  });

  it('rejects a name that is not a commit', () => {
    const repo = mkdtempSync(join(tmpdir(), 'use-ai-resolve-'));
    git(repo, 'init', '-q', '-b', 'main');
    git(repo, 'commit', '-q', '--allow-empty', '-m', 'one');
    expect(() => resolveCommit(repo, 'nope')).toThrow();
  });
});
