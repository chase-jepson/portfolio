import { spawn } from 'node:child_process';
import { createWriteStream, mkdirSync } from 'node:fs';
import { join } from 'node:path';

export interface Step {
  name: string;
  run: readonly [string, ...string[]] | (() => Promise<void> | void);
  env?: Record<string, string>;
}

export interface Result {
  name: string;
  isOk: boolean;
  seconds: number;
  problem?: string;
}

function runProgram([program, ...args]: readonly [string, ...string[]], env: Record<string, string>, log: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const out = createWriteStream(log);
    const child = spawn(program, args, { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.pipe(out, { end: false });
    child.stderr.pipe(out, { end: false });
    const settle = (problem?: Error) => out.end(() => (problem ? reject(problem) : resolve()));
    out.on('error', reject);
    child.on('error', settle);
    child.on('close', (code) => settle(code === 0 ? undefined : new Error(`exit ${code}, see ${log}`)));
  });
}

export async function runStep({ name, run, env = {} }: Step, logDir: string): Promise<Result> {
  mkdirSync(logDir, { recursive: true });
  const start = performance.now();
  const finish = (isOk: boolean, problem?: string): Result => {
    const result = { name, isOk, seconds: Math.round((performance.now() - start) / 100) / 10, ...(problem ? { problem } : {}) };
    console.log(`${isOk ? 'ok  ' : 'FAIL'} ${name} (${result.seconds} s)${problem ? `\n     ${problem}` : ''}`);
    return result;
  };
  try {
    await (typeof run === 'function' ? run() : runProgram(run, env, join(logDir, `${name}.log`)));
    return finish(true);
  } catch (error) {
    return finish(false, error instanceof Error ? error.message : String(error));
  }
}

export const sideBySide = (steps: readonly Step[], logDir: string): Promise<Result[]> =>
  Promise.all(steps.map((step) => runStep(step, logDir)));
