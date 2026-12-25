import type { PaneId } from './types';

export const ROTATE_AT_PCT = 85;
export const WARN_AT_PCT = 75;
export const CRITICAL_AT_PCT = 90;
export const FRESH_CTX_PCT = 4;
export const ROTATED_BANNER_MS = 10_000;
export const MAX_LINES = 6;
export const ACK_AFTER_ROTATED_MS = 1500;
export const DELIVERED_AFTER_MS = 1000;
export const CONFIRMED_AFTER_MS = 3000;
export const PAUSE_AFTER_QUEUED_MS = 800;
export const PAUSE_MS = 800;
export const BUSY_AFTER_MESSAGE_MS = 3000;
export const SESSION_AGE_MS: Record<PaneId, number> = {
  a: 48 * 60_000,
  b: 12 * 60_000,
  c: 26 * 60_000,
  d: 17 * 60_000,
};
export const TICK_MS = 100;
export const MESSAGE_ROWS = 2;
