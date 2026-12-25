import { spawn } from 'node:child_process';
import { closeSync, mkdirSync, openSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';

const READY_MS = 60_000;
const POLL_MS = 200;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const canListen = (port: number, host: string) =>
  new Promise<boolean>((resolve) => {
    const probe = createServer().once('error', () => resolve(false)).once('listening', () => probe.close(() => resolve(true)));
    probe.listen(port, host);
  });

export const isFree = async (port: number): Promise<boolean> => (await canListen(port, '127.0.0.1')) && (await canListen(port, '::1'));

export interface Server {
  origin: string;
  stop(): Promise<void>;
}

async function serve(name: string, port: number, command: readonly [string, ...string[]], logDir: string): Promise<Server> {
  if (!(await isFree(port))) throw new Error(`Port ${port} is taken`);
  mkdirSync(logDir, { recursive: true });
  const log = openSync(join(logDir, `${name}.log`), 'w');
  const [program, ...args] = command;
  const child = spawn(program, args, { detached: true, stdio: ['ignore', log, log], env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' } });
  closeSync(log);
  const stop = async () => {
    try {
      process.kill(-child.pid!, 'SIGKILL');
    } catch {
    }
    for (let waited = 0; !(await isFree(port)); waited += POLL_MS) {
      if (waited > 10_000) throw new Error(`Port ${port} is still taken by ${name}`);
      await wait(POLL_MS);
    }
  };
  const origin = `http://localhost:${port}`;
  for (let waited = 0; waited < READY_MS; waited += POLL_MS) {
    const isUp = await fetch(origin).then(({ ok }) => ok, () => false);
    if (child.exitCode !== null) break;
    if (isUp) return { origin, stop };
    await wait(POLL_MS);
  }
  await stop();
  throw new Error(`${name} did not start, see ${join(logDir, `${name}.log`)}`);
}

export const servePages = (port: number, logDir: string) =>
  serve('pages', port, ['./node_modules/.bin/astro', 'preview', '--ignore-lock', '--port', String(port)], logDir);

export const serveWorker = (port: number, logDir: string) =>
  serve('worker', port, ['./node_modules/.bin/wrangler', 'dev', '--port', String(port), '--env-file', '.dev.vars.example'], logDir);
