import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { createMock } from '../../src/demos/use-ai/shim/mock-app';
import type { Env } from '../../src/demos/use-ai/shim/usage';

const MAIN_JS = readFileSync('public/demos/use-ai/vendor/main.js', 'utf8');
const env: Env = { now: () => Date.parse('2026-12-20T15:00:00Z'), rng: () => 0.5 };
const APP_METHODS = [
  'GetUsage', 'Refresh', 'GetConfig', 'SaveConfig', 'ToggleAlwaysOnTop', 'SetCollapsed',
  'GetLaunchAtLogin', 'SetLaunchAtLogin', 'OpenSettings', 'HideWindow', 'Quit',
];

const names = (re: RegExp) => [...new Set([...MAIN_JS.matchAll(re)].map((m) => m[1]!))];

function loadMainJs() {
  const reads: string[] = [];
  const domListeners: string[] = [];
  const timers: unknown[] = [];
  const element: object = new Proxy(function () {}, { get: () => element, apply: () => element });
  const win = {
    get go() { reads.push('go'); return undefined; },
    get runtime() { reads.push('runtime'); return undefined; },
  };
  const doc = {
    addEventListener: (type: string) => domListeners.push(type),
    getElementById: () => element,
  };
  const setTimer = (fn: unknown) => timers.push(fn);
  runInNewContext(MAIN_JS, { window: win, document: doc, setTimeout: setTimer, setInterval: setTimer, clearInterval() {} });
  return { reads, domListeners };
}

describe('use-ai bindings', () => {
  it('every binding main.js uses is defined', () => {
    const mock = createMock(env);
    for (const name of names(/window\.go\.main\.App\.(\w+)/g)) expect(Object.keys(mock.App), name).toContain(name);
    for (const name of names(/window\.runtime\.(\w+)/g)) expect(Object.keys(mock.runtime), name).toContain(name);
  });

  it('all 11 App methods exist', () => {
    expect(Object.keys(createMock(env).App).sort()).toEqual([...APP_METHODS].sort());
  });

  it('main.js touches no binding at top level', () => {
    const { reads, domListeners } = loadMainJs();
    expect(reads).toEqual([]);
    expect(domListeners).toEqual(['DOMContentLoaded']);
  });

  it('the sandbox does see a binding read when DOMContentLoaded fires (control)', () => {
    const reads: string[] = [];
    let onReady: (() => void) | undefined;
    const element: object = new Proxy(function () {}, { get: () => element, apply: () => element });
    runInNewContext(MAIN_JS, {
      window: { get go() { reads.push('go'); return undefined; }, runtime: undefined },
      document: {
        addEventListener: (_t: string, fn: () => void) => { onReady = fn; },
        getElementById: () => element,
      },
      setTimeout() {}, setInterval() {}, clearInterval() {},
    });
    expect(reads).toEqual([]);
    onReady!();
    expect(reads).toContain('go');
  });
});
