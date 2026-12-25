import { afterEach, describe, expect, test, vi } from 'vitest';
import { SAMPLE_PROFILE, withoutProgress, type Profile } from '../../src/demos/chido/lib/profile.ts';
import { levelOf, shownStats } from '../../src/demos/chido/lib/stats.ts';
import { countPractice, withPractice, withStreakToday } from '../../src/demos/chido/lib/streak.ts';

const day = (iso: string, time = '12:00') => new Date(`${iso}T${time}:00`);
const dayNumber = (iso: string) => Date.parse(iso) / 86_400_000;
const played: Profile = { ...SAMPLE_PROFILE, playedOn: dayNumber('2026-03-10'), streakDays: 4, lessonsDone: 2, wordsLearned: ['a'], xp: 60 };

afterEach(() => vi.unstubAllEnvs());

describe('withPractice', () => {
  test('the first practice ends the sample and starts the visitor’s own streak', () => {
    expect(withPractice(SAMPLE_PROFILE, day('2026-03-10'))).toEqual({ ...SAMPLE_PROFILE, playedOn: dayNumber('2026-03-10'), streakDays: 1 });
  });

  test('a second practice on the same day changes nothing', () => {
    expect(withPractice(played, day('2026-03-10', '23:59'))).toEqual(played);
  });

  test('practice on the next day adds one, even a minute after midnight', () => {
    expect(withPractice(played, day('2026-03-11', '00:01'))).toMatchObject({ playedOn: dayNumber('2026-03-11'), streakDays: 5 });
  });

  test('the next day counts over the end of a month and a year', () => {
    const over = (from: string, to: string) => withPractice({ ...played, playedOn: dayNumber(from) }, day(to)).streakDays;
    expect(over('2026-02-28', '2026-03-01')).toBe(5);
    expect(over('2026-12-31', '2027-01-01')).toBe(5);
  });

  test('the next day counts when the clocks went back, so 24 hours ago is still today', () => {
    vi.stubEnv('TZ', 'America/New_York');
    const lateOnALongDay = new Date('2026-11-01T23:30:00-05:00');
    expect(lateOnALongDay.getHours()).toBe(23);
    expect(withPractice({ ...played, playedOn: dayNumber('2026-10-31') }, lateOnALongDay)).toMatchObject({ playedOn: dayNumber('2026-11-01'), streakDays: 5 });
  });

  test('after a day without practice, the streak starts again at one', () => {
    expect(withPractice(played, day('2026-03-12'))).toMatchObject({ playedOn: dayNumber('2026-03-12'), streakDays: 1 });
  });
});

describe('countPractice', () => {
  const now = day('2026-03-10');
  const after = (over: Partial<Profile>) => countPractice(SAMPLE_PROFILE, { ...SAMPLE_PROFILE, ...over }, now);

  test('anything that adds XP is practice', () => {
    expect(after({ xp: 3 })).toEqual({ ...SAMPLE_PROFILE, xp: 3, playedOn: dayNumber('2026-03-10'), streakDays: 1 });
  });

  test('so is a lesson that is not passed, which brings no XP', () => {
    expect(after({ lessonsDone: 1 })).toMatchObject({ playedOn: dayNumber('2026-03-10'), streakDays: 1 });
  });

  test('a changed setting is not, and neither is a reset', () => {
    expect(after({ theme: 'system' })).toEqual({ ...SAMPLE_PROFILE, theme: 'system' });
    expect(countPractice(played, withoutProgress(played), now)).toEqual(SAMPLE_PROFILE);
  });
});

describe('withStreakToday', () => {
  test.each(['2026-03-10', '2026-03-11'])('the streak is alive on %s', (today) => {
    expect(withStreakToday(played, day(today))).toEqual(played);
  });

  test('after a whole day without practice, it is zero', () => {
    expect(withStreakToday(played, day('2026-03-12'))).toEqual({ ...played, streakDays: 0 });
  });

  test('the sample never runs out', () => {
    expect(withStreakToday(SAMPLE_PROFILE, day('2030-01-01'))).toEqual(SAMPLE_PROFILE);
  });
});

describe('shownStats', () => {
  test('before any practice, the numbers are a sample that fits together: a lesson a day for three days', () => {
    expect(shownStats(SAMPLE_PROFILE)).toEqual({ isSample: true, streakDays: 3, lessonsDone: 3, wordsLearned: 12, xp: 90 });
  });

  test('after it, they are the visitor’s own', () => {
    expect(shownStats(played)).toEqual({ isSample: false, streakDays: 4, lessonsDone: 2, wordsLearned: 1, xp: 60 });
  });
});

test('withoutProgress goes back to the sample, and keeps the settings', () => {
  const settings = {
    device: 'mac',
    theme: 'forest-dark',
    speed: 'slow',
    reminders: { ...SAMPLE_PROFILE.reminders, isEnabled: false },
  } as const;
  expect(withoutProgress({ ...played, ...settings, bestTwisterMs: { a: 900 } })).toEqual({ ...SAMPLE_PROFILE, ...settings });
});

describe('levelOf', () => {
  test.each([
    [0, 1],
    [906, 1],
    [907, 2],
    [13_610, 15],
    [99_999, 15],
    [14 * 907 - 1, 14],
    [14 * 907, 15],
  ])('%i XP is level %i', (xp, level) => {
    expect(levelOf(xp).level).toBe(level);
  });

  test.each([
    [1, 'Turista'],
    [3, 'Turista'],
    [4, 'Nómada'],
    [7, 'Defeño'],
    [10, 'Local'],
    [13, 'Chilango de Hueso'],
    [15, 'Chilango de Hueso'],
  ])('level %i is called %s', (level, name) => {
    expect(levelOf((level - 1) * 907).name).toBe(name);
  });

  test('says how far the next level is', () => {
    expect(levelOf(90)).toMatchObject({ xpInLevel: 90, xpToNext: 817 });
    expect(levelOf(907)).toMatchObject({ xpInLevel: 0, xpToNext: 907 });
  });

  test('the last level has no next one', () => {
    expect(levelOf(14 * 907 + 5).xpToNext).toBeNull();
  });
});
