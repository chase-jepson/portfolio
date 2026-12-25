import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const VENDORED = ['index.html', 'main.js', 'style.css'];

export function resolveCommit(repo, ref) {
  return execFileSync('git', ['-C', repo, 'rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

export function syncVendor({ commit, outDir, pinnedPath, readAtCommit }) {
  const contents = VENDORED.map((name) => [name, readAtCommit(name)]);
  const files = Object.fromEntries(contents.map(([name, buf]) => [name, sha256(buf)]));
  const pinned = { commit, files };
  const json = `${JSON.stringify(pinned, Object.keys(pinned).sort().concat(VENDORED), 2)}\n`;

  mkdirSync(outDir, { recursive: true });
  mkdirSync(dirname(pinnedPath), { recursive: true });
  for (const [name, buf] of contents) writeFileSync(join(outDir, name), buf);
  writeFileSync(pinnedPath, json);
  return pinned;
}

function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const pinnedPath = join(root, 'src/demos/use-ai/PINNED.json');
  const outDir = join(root, 'public/demos/use-ai/vendor');
  const repo = process.env.USE_AI_REPO ?? join(homedir(), 'Projects/use-ai');

  let commit = process.argv[2];
  if (!commit) {
    if (!existsSync(pinnedPath)) {
      console.error('No commit given and PINNED.json does not exist. Run: node scripts/sync-use-ai.mjs <commit>');
      process.exit(1);
    }
    commit = JSON.parse(readFileSync(pinnedPath, 'utf8')).commit;
  }

  try {
    commit = resolveCommit(repo, commit);
  } catch (err) {
    console.error(`Not a commit in ${repo}: ${commit}`);
    process.exit(1);
  }

  const readAtCommit = (name) =>
    execFileSync('git', ['-C', repo, 'show', `${commit}:frontend/${name}`], {
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

  try {
    const pinned = syncVendor({ commit, outDir, pinnedPath, readAtCommit });
    console.log(`Vendored ${VENDORED.length} files at ${pinned.commit}`);
  } catch (err) {
    console.error(`Sync failed (nothing written): ${err instanceof Error ? err.message : err}`);
    process.exit(1);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
