import { describe, expect, test } from 'vitest';
import { alertAt } from '../../src/demos/chido/lib/alerts.ts';
import { SAMPLE_PROFILE, type Profile } from '../../src/demos/chido/lib/profile.ts';
import { clockLabel, nextReminder } from '../../src/demos/chido/lib/reminders.ts';

type Reminders = Profile['reminders'];
const DAILY = { title: 'CDMX Spanish', body: 'Time to practice!' };
const STREAK = { title: 'CDMX Spanish', body: 'Don’t lose your 3-day streak!' };
const MORNING = '08:52';

const withReminders = (over: Partial<Reminders>, rest: Partial<Profile> = {}): Profile => ({
  ...SAMPLE_PROFILE,
  ...rest,
  reminders: { ...SAMPLE_PROFILE.reminders, ...over },
});

describe('alertAt', () => {
  test('each reminder arrives at its time, with the app’s words', () => {
    expect(alertAt(SAMPLE_PROFILE, '09:00')).toEqual(DAILY);
    expect(alertAt(SAMPLE_PROFILE, '20:00')).toEqual(STREAK);
  });

  test.each(['08:59', '09:01', '00:00', ''])('nothing arrives at "%s"', (time) => {
    expect(alertAt(SAMPLE_PROFILE, time)).toBeNull();
  });

  test('the streak alert says the real number of days', () => {
    expect(alertAt({ ...SAMPLE_PROFILE, streakDays: 1 }, '20:00')?.body).toBe('Don’t lose your 1-day streak!');
  });

  test('a changed time moves the alert', () => {
    const profile = withReminders({ daily: { isOn: true, time: '07:15' } });
    expect(alertAt(profile, '07:15')).toEqual(DAILY);
    expect(alertAt(profile, '09:00')).toBeNull();
  });

  test('a reminder that is off stays silent, and the other one still comes', () => {
    const noDaily = withReminders({ daily: { isOn: false, time: '09:00' } });
    expect(alertAt(noDaily, '09:00')).toBeNull();
    expect(alertAt(noDaily, '20:00')).toEqual(STREAK);
    const noStreak = withReminders({ streak: { isOn: false, time: '20:00' } });
    expect(alertAt(noStreak, '20:00')).toBeNull();
    expect(alertAt(noStreak, '09:00')).toEqual(DAILY);
  });

  test('the master switch silences both', () => {
    const profile = withReminders({ isEnabled: false });
    expect(alertAt(profile, '09:00')).toBeNull();
    expect(alertAt(profile, '20:00')).toBeNull();
  });

  test('without a streak, there is no streak alert', () => {
    expect(alertAt({ ...SAMPLE_PROFILE, streakDays: 0 }, '20:00')).toBeNull();
  });

  test('two reminders at the same time: the streak alert shows, or the daily one when there is no streak', () => {
    const same = { streak: { isOn: true, time: '09:00' } };
    expect(alertAt(withReminders(same), '09:00')).toEqual(STREAK);
    expect(alertAt(withReminders(same, { streakDays: 0 }), '09:00')).toEqual(DAILY);
  });
});

describe('nextReminder', () => {
  test('is the next one after the device’s clock, then the first one of the next day', () => {
    expect(nextReminder(SAMPLE_PROFILE, MORNING)).toEqual({ time: '09:00', kind: 'daily' });
    expect(nextReminder(SAMPLE_PROFILE, '09:00')).toEqual({ time: '20:00', kind: 'streak' });
    expect(nextReminder(SAMPLE_PROFILE, '20:00')).toEqual({ time: '09:00', kind: 'daily' });
  });

  test('a changed time changes the order', () => {
    const lateDaily = withReminders({ daily: { isOn: true, time: '21:30' } });
    expect(nextReminder(lateDaily, MORNING)).toEqual({ time: '20:00', kind: 'streak' });
    const earlyDaily = withReminders({ daily: { isOn: true, time: '07:00' } });
    expect(nextReminder(earlyDaily, MORNING)).toEqual({ time: '20:00', kind: 'streak' });
    expect(nextReminder(earlyDaily, '20:00')).toEqual({ time: '07:00', kind: 'daily' });
  });

  test('skips what is off', () => {
    expect(nextReminder(withReminders({ daily: { isOn: false, time: '09:00' } }), MORNING)?.kind).toBe('streak');
    const onlyDaily = withReminders({ streak: { isOn: false, time: '20:00' } });
    expect(nextReminder(onlyDaily, '09:00')).toEqual({ time: '09:00', kind: 'daily' });
    expect(nextReminder({ ...SAMPLE_PROFILE, streakDays: 0 }, '09:00')).toEqual({ time: '09:00', kind: 'daily' });
  });

  test('is null when nothing will come', () => {
    expect(nextReminder(withReminders({ isEnabled: false }), MORNING)).toBeNull();
    const off = { daily: { isOn: false, time: '09:00' }, streak: { isOn: false, time: '20:00' } };
    expect(nextReminder(withReminders(off), MORNING)).toBeNull();
    const streakOnly = { daily: { isOn: false, time: '09:00' } };
    expect(nextReminder(withReminders(streakOnly, { streakDays: 0 }), MORNING)).toBeNull();
  });

  test('always names a time at which an alert arrives', () => {
    const same = withReminders({ streak: { isOn: true, time: '09:00' } });
    for (const profile of [SAMPLE_PROFILE, same, { ...same, streakDays: 0 }]) {
      for (const clock of ['00:00', MORNING, '09:00', '20:00', '23:59']) {
        expect(alertAt(profile, nextReminder(profile, clock)!.time)).not.toBeNull();
      }
    }
  });
});

test.each([
  ['00:00', '12:00 AM'],
  ['09:00', '9:00 AM'],
  ['11:59', '11:59 AM'],
  ['12:05', '12:05 PM'],
  ['20:00', '8:00 PM'],
])('%s reads as %s', (time, label) => {
  expect(clockLabel(time)).toBe(label);
});
