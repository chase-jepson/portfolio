export type WindowDTO = { percent: number; resetsAt: string; tokensIn?: number; tokensOut?: number };

export type AccountDTO = {
  id: string;
  provider: 'claude' | 'codex';
  label: string;
  plan: string;
  ok: boolean;
  stale: boolean;
  error?: string;
  session?: WindowDTO;
  weekly?: WindowDTO;
  weeklyModel?: WindowDTO;
  weeklyModelName?: string;
  weeklyMix?: { family: string; tokens: number }[];
  spark?: number[];
  fetchedAt?: string;
  lastPing?: string;
  retryAt?: string;
  duplicate?: boolean;
};

export type ProviderStatusDTO = {
  provider: string;
  label: string;
  description: string;
  level: 'ok' | 'warning' | 'critical';
  stale: boolean;
  fetchedAt?: string;
};

export type Display = {
  session: boolean;
  weekly: boolean;
  modelWeekly: boolean;
  tokens: boolean;
  mix: boolean;
  sparkline: boolean;
  status: boolean;
};

export type Snapshot = {
  accounts: AccountDTO[];
  updatedAt: string;
  configPath: string;
  display: Display;
  theme: string;
  status: ProviderStatusDTO[];
  collapsed: string[];
};

export type Config = {
  accounts: { label: string; configDir: string }[];
  codexAccounts: { label: string; configDir: string }[];
  pollSeconds: number;
  alerts: {
    session: boolean;
    weekly: boolean;
    thresholds: number[];
    quietHours: { enabled: boolean; start: string; end: string };
  };
  pings: {
    enabled: boolean;
    times: string[];
    timezone: string;
    message: string;
    claudeBin: string;
    codex: { enabled: boolean; codexBin: string };
  };
  startHidden: boolean;
  display: Display;
  status: { enabled: boolean; pollSeconds: number };
  theme: string;
  collapsed: string[];
  alwaysOnTop?: boolean;
};
