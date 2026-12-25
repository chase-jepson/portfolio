import type { Profile } from './profile.ts';

export type ReminderKind = 'daily' | 'streak';
export interface NextReminder {
  time: string;
  kind: ReminderKind;
}

export function nextReminder(profile: Profile, clock: string): NextReminder | null {
  const { reminders, streakDays } = profile;
  const { isEnabled, daily, streak } = reminders;
  const day: NextReminder[] = [];
  if (isEnabled && streak.isOn && streakDays > 0) day.push({ kind: 'streak', time: streak.time });
  if (isEnabled && daily.isOn) day.push({ kind: 'daily', time: daily.time });
  day.sort((a, b) => a.time.localeCompare(b.time));
  return day.find(({ time }) => time > clock) ?? day[0] ?? null;
}

export function clockLabel(time: string): string {
  const [hours, minutes] = time.split(':');
  return `${Number(hours) % 12 || 12}:${minutes} ${Number(hours) < 12 ? 'AM' : 'PM'}`;
}
