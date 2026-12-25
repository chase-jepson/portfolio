import { checkAlerts, firedKey, type DemoAlert, type Fired } from './alerts';
import { createSnapshot, createUsage, defaultConfig, raiseSessionOf, refreshUsage } from './fixture';
import { findResets, type WindowReset } from './resets';
import type { Config, Snapshot } from './types';
import type { Env, Usage } from './usage';
import { validateConfig } from './validate';

export type ShimHooks = {
  onWindowSize?(w: number, h: number): void;
  onHide?(): void;
  onShow?(): void;
  onPinChange?(pinned: boolean): void;
  onQuit?(): void;
  onAlert?(a: DemoAlert): void;
  onReset?(resets: WindowReset[]): void;
};

export type MockApp = {
  GetUsage(): Promise<Snapshot>;
  Refresh(): Promise<void>;
  GetConfig(): Promise<Config>;
  SaveConfig(cfg: Config): Promise<void>;
  ToggleAlwaysOnTop(): Promise<boolean>;
  SetCollapsed(id: string, collapsed: boolean): Promise<void>;
  GetLaunchAtLogin(): Promise<boolean>;
  SetLaunchAtLogin(on: boolean): Promise<void>;
  OpenSettings(): Promise<void>;
  HideWindow(): Promise<void>;
  Quit(): Promise<void>;
};

type Listener = (...args: unknown[]) => void;

export type MockRuntime = {
  EventsOn(name: string, cb: Listener): () => void;
  EventsOff(name: string): void;
  EventsEmit(name: string, ...args: unknown[]): void;
  WindowSetSize(w: number, h: number): void;
  WindowShow(): void;
  WindowHide(): void;
  Quit(): void;
};

export type MockBackend = {
  App: MockApp;
  runtime: MockRuntime;
  simulateCrossing(threshold: number): DemoAlert[];
  showWindow(): void;
};

const RESET_GRACE_MS = 500;
const MIN_TIMER_MS = 1000;
const MAX_TIMER_MS = 2 ** 31 - 1;
export const SIMULATED_ACCOUNT = 'claude:Work';
const SIMULATED_RUN_UP = 1;

function withConfig(snap: Snapshot, cfg: Config): Snapshot {
  return structuredClone({ ...snap, display: cfg.display, theme: cfg.theme, collapsed: cfg.collapsed });
}

export function createMock(env: Env, hooks: ShimHooks = {}): MockBackend {
  let config = defaultConfig();
  let usage = createUsage(env);
  let snapshot = createSnapshot(usage, config, env.now());
  let fired: Fired = checkAlerts(snapshot, config, new Set(), env.now()).fired;
  let launchAtLogin = false;
  let pinned = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Map<string, Set<Listener>>();

  const emit = (name: string, ...args: unknown[]) => {
    for (const cb of [...(listeners.get(name) ?? [])]) {
      try {
        cb(...args.map((a) => structuredClone(a)));
      } catch (err) {
        console.error(`use-ai mock: "${name}" listener threw`, err);
      }
    }
  };

  const reschedule = () => {
    clearTimeout(timer);
    timer = undefined;
    if (!listeners.get('usage')?.size) return;
    const soonest = Math.min(
      ...snapshot.accounts.flatMap((a) => [a.session, a.weekly].map((w) => Date.parse(w?.resetsAt ?? ''))).filter(Number.isFinite),
    );
    if (!Number.isFinite(soonest)) return;
    const wait = soonest - env.now() + RESET_GRACE_MS;
    timer = setTimeout(refresh, Math.min(MAX_TIMER_MS, Math.max(MIN_TIMER_MS, wait)));
  };

  const publish = (next: Snapshot): DemoAlert[] => {
    const { alerts, fired: nextFired } = checkAlerts(next, config, fired, env.now());
    snapshot = next;
    fired = nextFired;
    reschedule();
    emit('usage', snapshot);
    for (const a of alerts) {
      try {
        hooks.onAlert?.(a);
      } catch (err) {
        console.error('use-ai mock: onAlert threw', err);
      }
    }
    return alerts;
  };

  const publishUsage = (next: Usage[]): DemoAlert[] => {
    const now = env.now();
    const nextSnapshot = createSnapshot(next, config, now);
    const resets = findResets(snapshot, nextSnapshot, now);
    usage = next;
    const alerts = publish(nextSnapshot);
    if (resets.length > 0) hooks.onReset?.(resets);
    return alerts;
  };

  const refresh = () => {
    publishUsage(refreshUsage(usage, env));
  };

  const runtime: MockRuntime = {
    EventsOn(name, cb) {
      const set = listeners.get(name) ?? new Set<Listener>();
      set.add(cb);
      listeners.set(name, set);
      if (name === 'usage') reschedule();
      return () => {
        set.delete(cb);
        if (name === 'usage') reschedule();
      };
    },
    EventsOff(name) {
      listeners.delete(name);
      if (name === 'usage') reschedule();
    },
    EventsEmit: emit,
    WindowSetSize: (w, h) => hooks.onWindowSize?.(w, h),
    WindowShow: () => hooks.onShow?.(),
    WindowHide: () => hooks.onHide?.(),
    Quit: () => hooks.onQuit?.(),
  };

  const App: MockApp = {
    GetUsage: async () => structuredClone(snapshot),
    Refresh: async () => refresh(),
    GetConfig: async () => structuredClone(config),
    async SaveConfig(incoming) {
      const cfg: Config = {
        ...structuredClone(incoming),
        accounts: config.accounts,
        codexAccounts: config.codexAccounts,
        collapsed: config.collapsed,
        alwaysOnTop: config.alwaysOnTop,
        pings: {
          ...incoming.pings,
          claudeBin: config.pings.claudeBin,
          codex: { ...incoming.pings.codex, codexBin: config.pings.codex.codexBin },
        },
      };
      const problem = validateConfig(cfg);
      if (problem !== null) throw problem;
      config = structuredClone(cfg);
      publish(withConfig(snapshot, config));
    },
    async ToggleAlwaysOnTop() {
      pinned = !pinned;
      hooks.onPinChange?.(pinned);
      return pinned;
    },
    async SetCollapsed(id, collapsed) {
      const rest = config.collapsed.filter((c) => c !== id);
      config = { ...config, collapsed: collapsed ? [...rest, id] : rest };
      publish(withConfig(snapshot, config));
    },
    GetLaunchAtLogin: async () => launchAtLogin,
    async SetLaunchAtLogin(on) {
      launchAtLogin = on;
    },
    async OpenSettings() {
      emit('open-settings');
    },
    async HideWindow() {
      hooks.onHide?.();
    },
    async Quit() {
      hooks.onQuit?.();
    },
  };

  const simulateCrossing = (threshold: number): DemoAlert[] => {
    const raisedTo = (percent: number) => raiseSessionOf(usage, SIMULATED_ACCOUNT, percent);
    const runUp = createSnapshot(raisedTo(threshold - SIMULATED_RUN_UP), config, env.now());
    const { resetsAt } = runUp.accounts.find((a) => a.id === SIMULATED_ACCOUNT)!.session!;
    const simulated = firedKey(SIMULATED_ACCOUNT, 'session', threshold, resetsAt);
    const seen = checkAlerts(runUp, config, fired, env.now()).fired;
    fired = new Set([...seen].filter((key) => key !== simulated));
    return publishUsage(raisedTo(threshold));
  };

  return { App, runtime, simulateCrossing, showWindow: () => hooks.onShow?.() };
}
