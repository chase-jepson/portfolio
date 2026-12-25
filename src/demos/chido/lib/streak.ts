import type { Profile } from './profile.ts';

const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;

const localDay = (now: Date): number => Math.floor((now.getTime() - now.getTimezoneOffset() * MS_PER_MINUTE) / MS_PER_DAY);

export function withPractice(profile: Profile, now: Date): Profile {
  const { playedOn, streakDays } = profile;
  const today = localDay(now);
  if (playedOn === today) return profile;
  return { ...profile, playedOn: today, streakDays: playedOn === today - 1 ? streakDays + 1 : 1 };
}

export function countPractice(before: Profile, after: Profile, now: Date): Profile {
  return after.xp > before.xp || after.lessonsDone > before.lessonsDone ? withPractice(after, now) : after;
}

export function withStreakToday(profile: Profile, now: Date): Profile {
  const { playedOn } = profile;
  const daysAgo = localDay(now) - (playedOn ?? localDay(now));
  return daysAgo === 0 || daysAgo === 1 ? profile : { ...profile, streakDays: 0 };
}
