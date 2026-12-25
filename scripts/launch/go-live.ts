import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { git, manifestOf, readReceipt, type Manifest, type Receipt } from './receipt.ts';

export interface Facts {
  commit: string;
  isClean: boolean;
  photos: Receipt;
  full: Receipt;
  files: Manifest;
  secrets: readonly string[];
}

const NEEDED_SECRETS = ['RESUME_TO'];

export function reasonsToWait({ commit, isClean, photos, full, files, secrets }: Facts): string[] {
  const differing = [...new Set([...Object.keys(files), ...Object.keys(photos.files)])].filter((file) => files[file] !== photos.files[file]);
  return [
    ...(isClean ? [] : ['some files are not committed']),
    ...(photos.commit === commit ? [] : [`the photo check passed on ${photos.commit.slice(0, 8)}, and this is ${commit.slice(0, 8)}`]),
    ...(photos.base === full.commit ? [] : ['the photo check does not stand on the last full check']),
    ...[full, photos].flatMap(({ kind, steps }) => (steps.length > 0 && steps.every(({ isOk }) => isOk) ? [] : [`the ${kind} check did not pass`])),
    ...(differing.length > 0 ? [`dist is not the site that was checked: ${differing.slice(0, 5).join(', ')}`] : []),
    ...NEEDED_SECRETS.filter((name) => !secrets.includes(name)).map((name) => `the Worker has no ${name}, so the form can't send`),
  ];
}

const wrangler = (...args: string[]) =>
  execFileSync('./node_modules/.bin/wrangler', args, { encoding: 'utf8', env: { ...process.env, WRANGLER_HIDE_BANNER: 'true', WRANGLER_SEND_METRICS: 'false' } });

function main(): void {
  const { live = false } = parseArgs({ options: { live: { type: 'boolean' } } }).values;
  const listed = JSON.parse(wrangler('secret', 'list', '--format', 'json')) as { name: string }[];
  const commit = git('rev-parse', 'HEAD');
  const waits = reasonsToWait({
    commit,
    isClean: git('status', '--porcelain') === '',
    photos: readReceipt('photos'),
    full: readReceipt('full'),
    files: manifestOf('dist'),
    secrets: listed.map(({ name }) => name),
  });
  if (waits.length > 0) throw new Error(`Not yet:\n${waits.map((reason) => `  - ${reason}`).join('\n')}`);
  const versions = [...wrangler('deployments', 'list').matchAll(/\(100%\) ([0-9a-f-]{36})/g)].map(([, id]) => id);
  console.log(`To go back: ./node_modules/.bin/wrangler rollback ${versions.at(-1) ?? '<version>'}`);
  console.log(wrangler('deploy', '--message', `site ${commit.slice(0, 8)}`, ...(live ? [] : ['--dry-run'])));
  console.log(live ? 'Sent. Now: pnpm live:check' : 'Practice run only. Nothing went out. With Chase’s yes: pnpm golive --live');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
