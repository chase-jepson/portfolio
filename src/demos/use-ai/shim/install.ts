import { createMock, type MockApp, type MockBackend, type MockRuntime, type ShimHooks } from './mock-app';
import type { Env } from './usage';

type WailsWindow = { go?: { main: { App: MockApp } }; runtime?: MockRuntime };

const liveEnv = (): Env => ({ now: () => Date.now(), rng: () => Math.random() });

export function installMock(
  win: WailsWindow,
  hooks?: ShimHooks,
  env: Env = liveEnv(),
): MockBackend {
  const backend = createMock(env, hooks);
  win.go = { main: { App: backend.App } };
  win.runtime = backend.runtime;
  return backend;
}
