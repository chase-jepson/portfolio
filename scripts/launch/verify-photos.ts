import { createRequire } from 'node:module';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { otherBuiltChanges, otherChanges, parseChanges } from './changes.ts';
import { aboutPictureProblems } from './about-pictures.ts';
import { liveSteps } from './live-check.ts';
import { checkPrivateData } from './private-data.ts';
import { cleanCommit, git, manifestOf, readReceipt, writeReceipt, type Manifest } from './receipt.ts';
import { servePages, serveWorker, type Server } from './serve.ts';
import { runStep, sideBySide, type Result, type Step } from './steps.ts';

process.env.REQUIRE_PRIVATE_DATA = '1';
const LOGS = '.launch/logs';
const SCREENS = ['phone', 'laptop', 'desktop'];
const { values } = parseArgs({ options: { port: { type: 'string', default: '4491' }, 'worker-port': { type: 'string', default: '4591' } } });
const [port, workerPort] = [Number(values.port), Number(values['worker-port'])];

const commit = cleanCommit();
const full = readReceipt('full');
const start = performance.now();
const results: Result[] = [];
const servers: Server[] = [];
const add = async (more: Promise<Result[]>) => {
  results.push(...(await more));
  return results.every(({ isOk }) => isOk);
};
const one = (step: Step) => add(runStep(step, LOGS).then((result) => [result]));
const stopOn = (problems: readonly string[], what: string) => {
  if (problems.length > 0) throw new Error(`${what}:\n     ${problems.join('\n     ')}\n     Run pnpm verify:site again for these.`);
};

const readBuilt = (file: string) => readFileSync(join('dist', file), 'utf8');
const sharp = createRequire(realpathSync('node_modules/astro/package.json'))('sharp') as Parameters<typeof aboutPictureProblems>[1];

const browserTests = (screen: string): Step[] => {
  const base = ['pnpm', 'exec', 'playwright', 'test', '--config=playwright.config.ts', `--project=${screen}`, '--workers=3'] as const;
  const env = { E2E_PORT: String(port), E2E_SERVED: '1' };
  return [
    { name: `about-${screen}`, env, run: [...base, `--output=${LOGS}/results-about-${screen}`, 'about.spec', 'about-toys'] },
    { name: `site-tests-of-about-${screen}`, env, run: [...base, `--output=${LOGS}/results-site-${screen}`, 'layout.spec', 'lazy-images', 'seo.spec', 'typeface', '--grep=/about/|About|every character'] },
    ...(screen === 'desktop' ? [{ name: 'private-names', env, run: [...base, `--output=${LOGS}/results-names`, 'landrace-confidentiality'] as Step['run'] }] : []),
  ];
};

async function run(): Promise<void> {
  if (!(await one({ name: 'private-data', run: checkPrivateData }))) return;
  const inRepo = () => stopOn(otherChanges(parseChanges(git('diff', '--name-status', '--no-renames', full.commit, commit))), 'More than photos and moments changed since the full check');
  if (!(await one({ name: 'only-photos-changed', run: inRepo }))) return;
  if (!(await one({ name: 'build', run: ['pnpm', 'build'] }))) return;
  const files: Manifest = manifestOf('dist');
  const inBuild = () => stopOn(otherBuiltChanges(full.files, files, readBuilt), 'Other pages are not the same as in the full check');
  if (!(await one({ name: 'other-pages-same', run: inBuild }))) return;

  servers.push(await servePages(port, LOGS));
  servers.push(await serveWorker(workerPort, LOGS));
  const pictures = async () => stopOn(await aboutPictureProblems({ dist: 'dist', files: Object.keys(files).filter((file) => !(file in full.files)) }, sharp), 'The pictures of the About page');
  await add(
    sideBySide(
      [
        { name: 'types', run: ['pnpm', 'check'] },
        { name: 'unit', env: { LAUNCH: '1' }, run: ['pnpm', 'test:unit'] },
        { name: 'budgets', run: ['pnpm', 'budgets'] },
        { name: 'links-in-build', run: ['pnpm', 'links'] },
        { name: 'pictures', run: pictures },
        ...liveSteps({ origin: `http://localhost:${workerPort}`, dist: 'dist', files }, false).map((step) => ({ ...step, name: `worker-${step.name}` })),
      ],
      LOGS,
    ),
  );
  await add(sideBySide(SCREENS.flatMap(browserTests), LOGS));
  if (!(await one({ name: 'lighthouse', env: { LHCI_PAGES: '/about/ /' }, run: ['pnpm', 'lhci'] }))) return;
  if (JSON.stringify(manifestOf('dist')) !== JSON.stringify(files)) throw new Error('dist changed during the check');
  console.log(`Receipt: ${writeReceipt({ kind: 'photos', commit, base: full.commit, at: new Date().toISOString(), steps: results, files })}`);
}

try {
  if (!existsSync('src/components/about/moments.json')) throw new Error('Run this from the top folder of the repo');
  await run();
} finally {
  await Promise.all(servers.map((server) => server.stop()));
}
const isOk = results.length > 3 && results.every((result) => result.isOk);
console.log(`Photo check of ${commit.slice(0, 8)}, on top of the full check of ${full.commit.slice(0, 8)}: ${isOk ? 'passed' : 'FAILED'} in ${Math.round((performance.now() - start) / 1000)} s`);
process.exitCode = isOk ? 0 : 1;
