import type { AccountDTO, Config, Display, ProviderStatusDTO, Snapshot, WindowDTO } from './types';
import {
  draw, limitOf, percentOf, raiseSession, tokensFor, spendALittle,
  type Env, type Range, type Usage, type WindowName,
} from './usage';

export const RANGES: Record<
  'claude:Personal' | 'claude:Work' | 'codex:Side projects',
  { session: Range; weekly: Range }
> = {
  'claude:Personal': { session: [35, 75], weekly: [25, 55] },
  'claude:Work': { session: [10, 40], weekly: [60, 88] },
  'codex:Side projects': { session: [20, 60], weekly: [10, 40] },
};

const MIN = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;
const OUTPUT_SHARE = 0.08;

type Seed = {
  id: keyof typeof RANGES;
  provider: 'claude' | 'codex';
  label: string;
  plan: string;
  sessionResetMs: number;
  weeklyResetMs: number;
  sessionLimit: number;
  earlierDays: number[];
  tokens?: {
    mix: { family: string; share: number }[];
    weeklyModel?: { name: string; family: string; limit: number };
  };
};

const SEEDS: Seed[] = [
  {
    id: 'claude:Personal', provider: 'claude', label: 'Personal', plan: 'Max (5x)',
    sessionResetMs: 2 * HOUR + 14 * MIN, weeklyResetMs: 3 * DAY + 5 * HOUR,
    sessionLimit: 10_000_000,
    earlierDays: [2_500_000, 3_500_000, 2_800_000, 4_200_000, 3_800_000, 3_000_000],
    tokens: {
      mix: [{ family: 'opus', share: 0.5 }, { family: 'sonnet', share: 0.286 }, { family: 'fable', share: 0.214 }],
      weeklyModel: { name: 'Fable', family: 'fable', limit: 10_000_000 },
    },
  },
  {
    id: 'claude:Work', provider: 'claude', label: 'Work', plan: 'Pro',
    sessionResetMs: 4 * HOUR + 2 * MIN, weeklyResetMs: 1 * DAY + 19 * HOUR,
    sessionLimit: 2_000_000,
    earlierDays: [600_000, 700_000, 1_200_000, 1_700_000, 1_440_000, 1_560_000],
    tokens: {
      mix: [{ family: 'sonnet', share: 0.81 }, { family: 'opus', share: 0.19 }],
    },
  },
  {
    id: 'codex:Side projects', provider: 'codex', label: 'Side projects', plan: 'Plus',
    sessionResetMs: 1 * HOUR + 31 * MIN, weeklyResetMs: 5 * DAY + 2 * HOUR,
    sessionLimit: 1_000_000,
    earlierDays: [],
  },
];

const DISPLAY: Display = {
  session: true, weekly: true, modelWeekly: true, tokens: true, mix: true, sparkline: true, status: true,
};

export function defaultConfig(): Config {
  return {
    accounts: [
      { label: 'Personal', configDir: '~/.claude' },
      { label: 'Work', configDir: '~/.claude-work' },
    ],
    codexAccounts: [{ label: 'Side projects', configDir: '~/.codex' }],
    pollSeconds: 600,
    alerts: {
      session: true,
      weekly: true,
      thresholds: [75, 90],
      quietHours: { enabled: false, start: '23:00', end: '08:00' },
    },
    pings: {
      enabled: true,
      times: ['03:00', '09:00', '14:00', '19:00'],
      timezone: 'America/Mexico_City',
      message: 'Hey',
      claudeBin: 'claude',
      codex: { enabled: true, codexBin: 'codex' },
    },
    startHidden: false,
    display: { ...DISPLAY },
    status: { enabled: true, pollSeconds: 60 },
    theme: 'claude-dark',
    collapsed: [],
  };
}

const iso = (ms: number) => new Date(ms).toISOString();

function mixOf(weekTokens: number, families: { family: string; share: number }[]) {
  const parts = families.slice(0, -1).map(({ family, share }) => ({ family, tokens: Math.round(weekTokens * share) }));
  const rest = weekTokens - parts.reduce((sum, { tokens }) => sum + tokens, 0);
  return [...parts, { family: families.at(-1)!.family, tokens: rest }];
}

function splitTokens(tokens: number, sessionLimit: number) {
  const unit = sessionLimit / 100;
  const tokensOut = Math.ceil((tokens * OUTPUT_SHARE) / unit) * unit;
  return { tokensIn: tokens - tokensOut, tokensOut };
}

const windowFor = (tokens: number, limit: number, resetsAt: number): WindowDTO => ({
  percent: percentOf(tokens, limit),
  resetsAt: iso(resetsAt),
});

function tokenRows({ tokens, sessionLimit }: Seed, { session, weekly, earlierDays }: Usage): Partial<AccountDTO> {
  if (!tokens) return {};
  const { mix, weeklyModel } = tokens;
  const weeklyMix = mixOf(weekly.tokens, mix);
  const ofModel = weeklyMix.find(({ family }) => family === weeklyModel?.family);
  return {
    ...(weeklyModel && ofModel && {
      weeklyModel: {
        ...windowFor(ofModel.tokens, weeklyModel.limit, weekly.resetsAt),
        ...splitTokens(ofModel.tokens, sessionLimit),
      },
      weeklyModelName: weeklyModel.name,
    }),
    weeklyMix,
    spark: [...earlierDays, session.tokens],
  };
}

function accountFor(seed: Seed, usage: Usage, now: number): AccountDTO {
  const { id, provider, label, plan, sessionLimit } = seed;
  const windowOf = (name: WindowName): WindowDTO => {
    const { tokens, resetsAt } = usage[name];
    const win = windowFor(tokens, limitOf(name, sessionLimit), resetsAt);
    return seed.tokens ? { ...win, ...splitTokens(tokens, sessionLimit) } : win;
  };
  return {
    id,
    provider,
    label,
    plan,
    ok: true,
    stale: false,
    session: windowOf('session'),
    weekly: windowOf('weekly'),
    ...tokenRows(seed, usage),
    fetchedAt: iso(now),
  };
}

function statusFor(now: number): ProviderStatusDTO[] {
  return [
    { provider: 'claude', label: 'Claude', description: 'All systems operational', level: 'ok', stale: false, fetchedAt: iso(now) },
    { provider: 'codex', label: 'Codex', description: 'All systems operational', level: 'ok', stale: false, fetchedAt: iso(now) },
  ];
}

export function createUsage({ now, rng }: Env): Usage[] {
  const at = now();
  return SEEDS.map(({ id, sessionLimit, sessionResetMs, weeklyResetMs, earlierDays }) => {
    const startOf = (name: WindowName) => tokensFor(draw(rng, RANGES[id][name]), limitOf(name, sessionLimit));
    return {
      session: { tokens: startOf('session'), resetsAt: at + sessionResetMs },
      weekly: { tokens: startOf('weekly'), resetsAt: at + weeklyResetMs },
      earlierDays,
    };
  });
}

export const refreshUsage = (usage: Usage[], env: Env): Usage[] =>
  SEEDS.map(({ sessionLimit }, i) => spendALittle(usage[i]!, sessionLimit, env));

export const raiseSessionOf = (usage: Usage[], id: string, percent: number): Usage[] =>
  SEEDS.map((seed, i) => (seed.id === id ? raiseSession(usage[i]!, percent, seed.sessionLimit) : usage[i]!));

export function createSnapshot(usage: Usage[], cfg: Config, now: number): Snapshot {
  return {
    accounts: SEEDS.map((seed, i) => accountFor(seed, usage[i]!, now)),
    updatedAt: iso(now),
    configPath: '~/Library/Application Support/use-ai/config.json',
    display: { ...cfg.display },
    theme: cfg.theme,
    status: statusFor(now),
    collapsed: [...cfg.collapsed],
  };
}
