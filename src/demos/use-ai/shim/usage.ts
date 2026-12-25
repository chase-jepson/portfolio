export type Env = { now: () => number; rng: () => number };
export type WindowName = 'session' | 'weekly';
export type Range = [number, number];

type Meter = { tokens: number; resetsAt: number };
export type Usage = { session: Meter; weekly: Meter; earlierDays: number[] };

export const WINDOW_MS = { session: 18_000_000, weekly: 604_800_000 } as const;

const SESSIONS_PER_WEEK = 4;
const REFRESH_STEP: Range = [4, 8];
const NEAR_FULL_PERCENT = 95;
const FULLEST_PERCENT = 99;

export const limitOf = (name: WindowName, sessionLimit: number) =>
  name === 'session' ? sessionLimit : sessionLimit * SESSIONS_PER_WEEK;

export const percentOf = (tokens: number, limit: number) => Math.round((tokens * 100) / limit);

export const tokensFor = (percent: number, limit: number) => Math.round((percent / 100) * limit);

export const draw = (rng: () => number, [low, high]: Range) => low + Math.floor(rng() * (high - low + 1));

function nextReset(resetsAt: number, now: number, windowMs: number): number {
  return resetsAt + (Math.floor((now - resetsAt) / windowMs) + 1) * windowMs;
}

const isElapsed = ({ resetsAt }: Meter, now: number) => resetsAt <= now;

function startsOver(meter: Meter, limit: number, now: number): boolean {
  return isElapsed(meter, now) || percentOf(meter.tokens, limit) >= NEAR_FULL_PERCENT;
}

const newWindow = (old: Meter, tokens: number, windowMs: number, now: number): Meter => ({
  tokens,
  resetsAt: isElapsed(old, now) ? nextReset(old.resetsAt, now, windowMs) : now + windowMs,
});

export function spendALittle(usage: Usage, sessionLimit: number, { now, rng }: Env): Usage {
  const at = now();
  const { session, weekly, earlierDays } = usage;
  const step = tokensFor(draw(rng, REFRESH_STEP), sessionLimit);
  const isNewSession = startsOver(session, sessionLimit, at);
  const room = tokensFor(FULLEST_PERCENT, sessionLimit) - session.tokens;
  const used = isNewSession ? step : Math.min(step, room);
  const nextSession = isNewSession
    ? newWindow(session, used, WINDOW_MS.session, at)
    : { ...session, tokens: session.tokens + used };
  return {
    session: nextSession,
    weekly: startsOver(weekly, limitOf('weekly', sessionLimit), at)
      ? newWindow(weekly, nextSession.tokens, WINDOW_MS.weekly, at)
      : { ...weekly, tokens: weekly.tokens + used },
    earlierDays: isNewSession ? [...earlierDays.slice(1), session.tokens] : earlierDays,
  };
}

export function raiseSession(usage: Usage, percent: number, sessionLimit: number): Usage {
  const { session, weekly } = usage;
  const tokens = Math.max(session.tokens, tokensFor(percent, sessionLimit));
  return {
    ...usage,
    session: { ...session, tokens },
    weekly: { ...weekly, tokens: Math.max(weekly.tokens, tokens) },
  };
}
