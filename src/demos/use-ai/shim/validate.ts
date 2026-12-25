import type { Config } from './types';

const MIN_POLL_SECONDS = 30;
const MIN_THRESHOLD = 1;
const MAX_THRESHOLD = 100;
const CLOCK_TIME = /^([01]?\d|2[0-3]):[0-5]\d$/;

function isKnownTimezone(name: string): boolean {
  if (name === '') return true;
  if (/^[+-]/.test(name)) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: name });
    return true;
  } catch {
    return false;
  }
}

export function validateConfig(c: Config): string | null {
  if (!(c.pollSeconds >= MIN_POLL_SECONDS)) {
    return `pollSeconds must be >= 30 (got ${c.pollSeconds}) to stay polite to the API`;
  }
  if (c.alerts.thresholds.length === 0) return 'alerts.thresholds must not be empty';
  for (const t of c.alerts.thresholds) {
    if (t < MIN_THRESHOLD || t > MAX_THRESHOLD) return `alert threshold ${t} out of range 1-100`;
  }
  if (c.alerts.quietHours.enabled) {
    for (const t of [c.alerts.quietHours.start, c.alerts.quietHours.end]) {
      if (!CLOCK_TIME.test(t)) return `invalid quiet-hours time "${t}" (want HH:MM)`;
    }
  }
  for (const t of c.pings.times) {
    if (!CLOCK_TIME.test(t)) return `invalid ping time "${t}" (want HH:MM)`;
  }
  if (!isKnownTimezone(c.pings.timezone)) {
    return `invalid timezone "${c.pings.timezone}": unknown time zone ${c.pings.timezone}`;
  }
  return null;
}
