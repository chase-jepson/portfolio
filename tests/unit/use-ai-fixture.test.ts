import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RANGES, createSnapshot, createUsage, defaultConfig, refreshUsage } from '../../src/demos/use-ai/shim/fixture';
import type { Config } from '../../src/demos/use-ai/shim/types';
import { WINDOW_MS, type Env } from '../../src/demos/use-ai/shim/usage';

const NOW = Date.parse('2026-12-20T15:00:00Z');

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const envFor = (seed: number, now = NOW): Env => ({ now: () => now, rng: mulberry32(seed) });
const firstSnapshot = (config: Config, env: Env) => createSnapshot(createUsage(env), config, env.now());
const refreshedSnapshot = (seed: number, now = NOW, config = defaultConfig()) =>
  createSnapshot(refreshUsage(createUsage(envFor(1)), envFor(seed, now)), config, now);

const SNAPSHOT_KEYS = ['accounts', 'collapsed', 'configPath', 'display', 'status', 'theme', 'updatedAt'];
const ACCOUNT_KEYS = [
  'id', 'provider', 'label', 'plan', 'ok', 'stale', 'error', 'session', 'weekly', 'weeklyModel',
  'weeklyModelName', 'weeklyMix', 'spark', 'fetchedAt', 'lastPing', 'retryAt', 'duplicate',
];
const ACCOUNT_REQUIRED = ['id', 'provider', 'label', 'plan', 'ok', 'stale'];
const WINDOW_KEYS = ['percent', 'resetsAt', 'tokensIn', 'tokensOut'];
const CONFIG_KEYS = [
  'accounts', 'codexAccounts', 'pollSeconds', 'alerts', 'pings', 'startHidden', 'display', 'status',
  'theme', 'collapsed', 'alwaysOnTop',
];
const CONFIG_REQUIRED = [
  'accounts', 'codexAccounts', 'pollSeconds', 'alerts', 'pings', 'startHidden', 'display', 'status',
  'theme', 'collapsed',
];
const OTHER_KEYS = [
  'label', 'configDir', 'session', 'weekly', 'thresholds', 'quietHours', 'enabled', 'start', 'end',
  'times', 'timezone', 'message', 'claudeBin', 'codex', 'codexBin', 'pollSeconds', 'modelWeekly',
  'tokens', 'mix', 'sparkline', 'status', 'family', 'provider', 'description', 'level', 'stale', 'fetchedAt',
];

const cfg = defaultConfig();

describe('use-ai fixture shape', () => {
  it('snapshot top-level keys equal the Go Snapshot tags', () => {
    expect(Object.keys(firstSnapshot(cfg, envFor(1))).sort()).toEqual(SNAPSHOT_KEYS);
  });

  it('account and window keys are a subset of the Go DTO tags', () => {
    for (const a of firstSnapshot(cfg, envFor(1)).accounts) {
      for (const k of Object.keys(a)) expect(ACCOUNT_KEYS).toContain(k);
      for (const k of ACCOUNT_REQUIRED) expect(a).toHaveProperty(k);
      for (const w of [a.session, a.weekly, a.weeklyModel]) {
        if (w) for (const k of Object.keys(w)) expect(WINDOW_KEYS).toContain(k);
      }
    }
  });

  it('config keys equal the Go Config tags', () => {
    const keys = Object.keys(defaultConfig());
    for (const k of keys) expect(CONFIG_KEYS).toContain(k);
    for (const k of CONFIG_REQUIRED) expect(keys).toContain(k);
  });

  it('has three accounts in order', () => {
    const { accounts } = firstSnapshot(cfg, envFor(1));
    expect(accounts.map((a) => a.id)).toEqual(['claude:Personal', 'claude:Work', 'codex:Side projects']);
    expect(accounts.map((a) => a.plan)).toEqual(['Max (5x)', 'Pro', 'Plus']);
    expect(accounts.map((a) => a.provider)).toEqual(['claude', 'claude', 'codex']);
  });

  it('Claude accounts have tokens, a mix and a 7-day spark; Codex has none, even after Refresh', () => {
    for (const snap of [firstSnapshot(cfg, envFor(1)), refreshedSnapshot(2)]) {
      for (const a of snap.accounts) {
        if (a.provider === 'claude') {
          expect(a.session?.tokensIn).toBeGreaterThan(0);
          expect(a.weekly?.tokensOut).toBeGreaterThan(0);
          expect(a.weeklyMix?.length).toBeGreaterThan(0);
          expect(a.spark).toHaveLength(7);
        } else {
          for (const w of [a.session, a.weekly]) {
            expect(w?.tokensIn).toBeUndefined();
            expect(w?.tokensOut).toBeUndefined();
          }
          expect(a.weeklyMix).toBeUndefined();
          expect(a.spark).toBeUndefined();
        }
      }
    }
  });

  it('every mix adds up to the weekly tokens, and a per-model row matches its share of the mix', () => {
    for (const a of firstSnapshot(cfg, envFor(1)).accounts) {
      if (!a.weeklyMix) continue;
      const weekly = a.weekly!.tokensIn! + a.weekly!.tokensOut!;
      expect(a.weeklyMix.reduce((sum, m) => sum + m.tokens, 0), a.id).toBe(weekly);
      if (!a.weeklyModel) continue;
      const share = a.weeklyMix.find((m) => m.family === a.weeklyModelName!.toLowerCase());
      expect(share, a.id).toBeDefined();
      expect(a.weeklyModel.tokensIn! + a.weeklyModel.tokensOut!, a.id).toBe(share!.tokens);
    }
  });

  it('mix families are lowercase, as the app writes them', () => {
    for (const a of firstSnapshot(cfg, envFor(1)).accounts) {
      for (const m of a.weeklyMix ?? []) expect(m.family).toBe(m.family.toLowerCase());
    }
  });

  it('Claude Personal has a per-model weekly row named like the app names it', () => {
    for (const snap of [firstSnapshot(cfg, envFor(1)), refreshedSnapshot(2)]) {
      const [personal, work, codex] = snap.accounts;
      expect(personal!.weeklyModelName).toBe('Fable');
      expect(personal!.weeklyModel!.percent).toBeGreaterThanOrEqual(0);
      expect(personal!.weeklyModel!.percent).toBeLessThanOrEqual(100);
      expect(personal!.weeklyModel!.resetsAt).toBe(personal!.weekly!.resetsAt);
      expect(work!.weeklyModel).toBeUndefined();
      expect(codex!.weeklyModel).toBeUndefined();
    }
  });

  it("defaults copy the app's Defaults()", () => {
    const c = defaultConfig();
    expect(c.pollSeconds).toBe(600);
    expect(c.alerts.quietHours).toEqual({ enabled: false, start: '23:00', end: '08:00' });
    expect(c.pings.codex.enabled).toBe(true);
    expect(c.status.pollSeconds).toBe(60);
  });
});

describe('use-ai fixture values', () => {
  it('every resetsAt is RFC3339 and in the future', () => {
    const rfc = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
    for (const a of firstSnapshot(cfg, envFor(1)).accounts) {
      for (const [w, max] of [[a.session!, WINDOW_MS.session], [a.weekly!, WINDOW_MS.weekly]] as const) {
        expect(w.resetsAt).toMatch(rfc);
        const t = Date.parse(w.resetsAt);
        expect(t).toBeGreaterThan(NOW);
        expect(t).toBeLessThanOrEqual(NOW + max);
      }
    }
  });

  it('initial resets match the brief', () => {
    const min = 60_000;
    const [p, w, c] = firstSnapshot(cfg, envFor(1)).accounts;
    const off = (x: string) => Date.parse(x) - NOW;
    expect([off(p!.session!.resetsAt), off(w!.session!.resetsAt), off(c!.session!.resetsAt)]).toEqual([
      (2 * 60 + 14) * min, (4 * 60 + 2) * min, (60 + 31) * min,
    ]);
    expect([off(p!.weekly!.resetsAt), off(w!.weekly!.resetsAt), off(c!.weekly!.resetsAt)]).toEqual([
      (3 * 24 + 5) * 60 * min, (24 + 19) * 60 * min, (5 * 24 + 2) * 60 * min,
    ]);
  });

  it('percents start as integers inside RANGES, for 200 page loads', () => {
    const env = envFor(7);
    for (let i = 0; i < 200; i++) {
      for (const a of firstSnapshot(cfg, env).accounts) {
        const r = RANGES[a.id as keyof typeof RANGES];
        for (const [w, [lo, hi]] of [[a.session!, r.session], [a.weekly!, r.weekly]] as const) {
          expect(Number.isInteger(w.percent)).toBe(true);
          expect(w.percent).toBeGreaterThanOrEqual(lo);
          expect(w.percent).toBeLessThanOrEqual(hi);
        }
        if (a.provider === 'codex') continue;
        expect(a.spark).toHaveLength(7);
        for (const v of a.spark!) {
          expect(Number.isInteger(v)).toBe(true);
          expect(v).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  it('a new page never shows a session that used more than its week or its day', () => {
    const env = envFor(8);
    const total = (w: { tokensIn?: number; tokensOut?: number }) => w.tokensIn! + w.tokensOut!;
    for (let i = 0; i < 200; i++) {
      for (const a of firstSnapshot(cfg, env).accounts.filter((x) => x.provider === 'claude')) {
        expect(total(a.session!), a.id).toBeLessThanOrEqual(total(a.weekly!));
        expect(total(a.session!), a.id).toBeLessThanOrEqual(a.spark!.at(-1)!);
      }
    }
  });

  it('Work weekly can start in amber (75 or more)', () => {
    const env = envFor(3);
    const starts = Array.from({ length: 50 }, () => firstSnapshot(cfg, env).accounts[1]!.weekly!.percent);
    expect(Math.max(...starts)).toBeGreaterThanOrEqual(75);
  });

  it('a Refresh is deterministic for a seed', () => {
    expect(refreshedSnapshot(42)).toEqual(refreshedSnapshot(42));
  });

  it('a Refresh rolls an elapsed session forward, and keeps the weekly reset time', () => {
    const base = firstSnapshot(cfg, envFor(1));
    const later = NOW + 6 * 3_600_000;
    const next = refreshedSnapshot(2, later);
    next.accounts.forEach((a, i) => {
      const s = Date.parse(a.session!.resetsAt);
      expect(s).toBeGreaterThan(later);
      expect(s).toBeLessThanOrEqual(later + WINDOW_MS.session);
      expect(a.session!.percent).toBeLessThanOrEqual(8);
      expect(a.weekly!.resetsAt).toBe(base.accounts[i]!.weekly!.resetsAt);
    });
    expect(next.updatedAt).toBe(new Date(later).toISOString());
  });

  it('a Refresh rolls a window that elapsed several periods ago onto the original grid', () => {
    const base = firstSnapshot(cfg, envFor(1));
    const later = NOW + 3 * 86_400_000;
    refreshedSnapshot(2, later).accounts.forEach((a, i) => {
      const s = Date.parse(a.session!.resetsAt);
      const old = Date.parse(base.accounts[i]!.session!.resetsAt);
      expect(s).toBeGreaterThan(later);
      expect(s).toBeLessThanOrEqual(later + WINDOW_MS.session);
      expect((s - old) % WINDOW_MS.session).toBe(0);
    });
  });

  it('a Refresh moves a window that resets exactly at now to the next period', () => {
    const at = Date.parse(firstSnapshot(cfg, envFor(1)).accounts[0]!.session!.resetsAt);
    expect(Date.parse(refreshedSnapshot(2, at).accounts[0]!.session!.resetsAt)).toBe(at + WINDOW_MS.session);
  });

  it('snapshot contains nothing real', () => {
    const text = JSON.stringify(firstSnapshot(cfg, envFor(1)));
    expect(text).not.toContain('@');
    expect(text).not.toContain('/Users/');
    expect(text).not.toContain('sk-');
  });

  it('a snapshot carries theme, display and collapsed from the config', () => {
    const next = refreshedSnapshot(5, NOW, {
      ...cfg,
      theme: 'light',
      display: { ...cfg.display, sparkline: false },
      collapsed: ['claude:'],
    });
    expect(next.theme).toBe('light');
    expect(next.display.sparkline).toBe(false);
    expect(next.collapsed).toEqual(['claude:']);
  });
});

describe('use-ai Go tags', () => {
  const repo = process.env.USE_AI_REPO ?? join(homedir(), 'Projects/use-ai');
  const root = join(import.meta.dirname, '../..');
  const commit = existsSync(join(root, 'src/demos/use-ai/PINNED.json'))
    ? (JSON.parse(readFileSync(join(root, 'src/demos/use-ai/PINNED.json'), 'utf8')) as { commit: string }).commit
    : '';

  it.skipIf(!existsSync(join(repo, '.git')) || !commit)('Go tags still match', () => {
    const tags = new Set<string>();
    for (const f of ['app.go', 'app_status.go', 'internal/config/config.go']) {
      const src = execFileSync('git', ['-C', repo, 'show', `${commit}:${f}`], { encoding: 'utf8' });
      for (const m of src.matchAll(/json:"([^",-][^",]*)/g)) tags.add(m[1]!);
    }
    const hardCoded = new Set([
      ...SNAPSHOT_KEYS, ...ACCOUNT_KEYS, ...WINDOW_KEYS, ...CONFIG_KEYS, ...OTHER_KEYS,
    ]);
    for (const k of hardCoded) expect(tags, `missing Go tag: ${k}`).toContain(k);
  });
});
