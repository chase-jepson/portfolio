import type { Profile } from './profile.ts';

export interface AppAlert {
  title: string;
  body: string;
}

export function alertAt({ reminders: { isEnabled, daily, streak }, streakDays }: Profile, time: string): AppAlert | null {
  if (!isEnabled) return null;
  const title = 'CDMX Spanish';
  if (streak.isOn && streak.time === time && streakDays > 0) return { title, body: `Don’t lose your ${streakDays}-day streak!` };
  if (daily.isOn && daily.time === time) return { title, body: 'Time to practice!' };
  return null;
}
