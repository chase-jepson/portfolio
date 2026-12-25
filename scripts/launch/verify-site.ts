import { parseArgs } from 'node:util';
import { liveSteps } from './live-check.ts';
import { checkPrivateData } from './private-data.ts';
import { cleanCommit, manifestOf, writeReceipt } from './receipt.ts';
import { servePages, serveWorker, type Server } from './serve.ts';
import { runStep, sideBySide, type Result, type Step } from './steps.ts';

process.env.REQUIRE_PRIVATE_DATA = '1';
const LOGS = '.launch/logs';
const SCREENS = ['phone', 'laptop', 'desktop'];
const { values } = parseArgs({ options: { port: { type: 'string', default: '4491' }, 'worker-port': { type: 'string', default: '4591' } } });
const [port, workerPort] = [Number(values.port), Number(values['worker-port'])];
const env = { E2E_PORT: String(port), E2E_SERVED: '1' };

const commit = cleanCommit();
const start = performance.now();
const results: Result[] = [];
const servers: Server[] = [];
const add = async (more: Promise<Result[]>) => {
  results.push(...(await more));
  return results.every(({ isOk }) => isOk);
};

async function run(): Promise<void> {
  if (!(await add(runStep({ name: 'private-data', run: checkPrivateData }, LOGS).then((result) => [result])))) return;
  if (!(await add(runStep({ name: 'build', run: ['pnpm', 'build'] }, LOGS).then((result) => [result])))) return;
  const files = manifestOf('dist');
  servers.push(await servePages(port, LOGS));
  servers.push(await serveWorker(workerPort, LOGS));
  const short: Step[] = [
    { name: 'types', run: ['pnpm', 'check'] },
    { name: 'unit', run: ['pnpm', 'test:unit'] },
    { name: 'budgets', run: ['pnpm', 'budgets'] },
    { name: 'links-in-build', run: ['pnpm', 'links'] },
    ...liveSteps({ origin: `http://localhost:${workerPort}`, dist: 'dist', files }, false).map((step) => ({ ...step, name: `worker-${step.name}` })),
  ];
  await add(sideBySide(short, LOGS));
  await add(sideBySide(SCREENS.map((screen) => ({ name: `browser-${screen}`, env, run: ['pnpm', 'exec', 'playwright', 'test', `--project=${screen}`, '--workers=3', `--output=${LOGS}/results-${screen}`] })), LOGS));
  if (!(await add(runStep({ name: 'lighthouse', run: ['pnpm', 'lhci'] }, LOGS).then((result) => [result])))) return;
  if (JSON.stringify(manifestOf('dist')) !== JSON.stringify(files)) throw new Error('dist changed during the check');
  console.log(`Receipt: ${writeReceipt({ kind: 'full', commit, at: new Date().toISOString(), steps: results, files })}`);
}

try {
  await run();
} finally {
  await Promise.all(servers.map((server) => server.stop()));
}
const isOk = results.length > 1 && results.every((result) => result.isOk);
console.log(`Full check of ${commit.slice(0, 8)}: ${isOk ? 'passed' : 'FAILED'} in ${Math.round((performance.now() - start) / 1000)} s`);
process.exitCode = isOk ? 0 : 1;
