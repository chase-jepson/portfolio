import { h } from 'preact';
import { renderToString } from 'preact-render-to-string';
import { describe, expect, test, vi } from 'vitest';
import {
  PROFILE_KEY,
  SAMPLE_PROFILE,
  parseProfile,
  readProfile,
  saveProfile,
  type Profile,
} from '../../src/demos/chido/lib/profile.ts';
import { useProfile, type SavedProfile } from '../../src/demos/chido/ui/app/useProfile.ts';
import { memoryStorage } from './helpers/memory-storage.ts';

type Json = Record<string, unknown>;
const saved: Profile = {
  device: 'mac',
  theme: 'forest-dark',
  speed: 'fast',
  streakDays: 9,
  lessonsDone: 4,
  wordsLearned: ['a', 'b'],
  xp: 120,
  reminders: { isEnabled: false, daily: { isOn: false, time: '07:30' }, streak: { isOn: true, time: '21:15' } },
  finishedTwisters: ['tres-tristes'],
  bestTwisterMs: { 'tres-tristes': 4200 },
  playedOn: 20_522,
};
const parse = (value: unknown) => parseProfile(JSON.stringify(value));
const withField = (over: Json) => parse({ ...saved, ...over });
const withReminders = (over: Json) => parse({ ...saved, reminders: { ...saved.reminders, ...over } }).reminders;

test('the sample starts with a 3-day streak and the app’s two reminder times', () => {
  expect(SAMPLE_PROFILE.streakDays).toBe(3);
  expect(SAMPLE_PROFILE.reminders).toEqual({
    isEnabled: true,
    daily: { isOn: true, time: '09:00' },
    streak: { isOn: true, time: '20:00' },
  });
  expect(SAMPLE_PROFILE).toMatchObject({ device: 'iphone', theme: 'chido', speed: 'normal', lessonsDone: 0, xp: 0 });
});

test('a full save comes back unchanged', () => {
  expect(parse(saved)).toEqual(saved);
});

test.each<[string, string | null]>([
  ['nothing saved', null],
  ['empty text', ''],
  ['text cut short', JSON.stringify(saved).slice(0, -1)],
  ['a number', '5'],
  ['a list', '[]'],
  ['null', 'null'],
])('%s gives the sample', (_name, raw) => {
  expect(parseProfile(raw)).toEqual(SAMPLE_PROFILE);
});

describe('one bad field falls back, and the good ones stay', () => {
  test.each<[keyof Profile, unknown]>([
    ['device', 'watch'],
    ['device', 'toString'],
    ['device', ['mac']],
    ['theme', 'neon'],
    ['theme', undefined],
    ['speed', 1.25],
    ['streakDays', -1],
    ['streakDays', 1.5],
    ['streakDays', '9'],
    ['streakDays', 1e300],
    ['lessonsDone', null],
    ['wordsLearned', 'a'],
    ['finishedTwisters', 'pablito'],
    ['finishedTwisters', { pablito: true }],
    ['xp', Number.NaN],
    ['reminders', 'on'],
    ['bestTwisterMs', [1]],
    ['playedOn', '20522'],
    ['playedOn', 20_522.5],
    ['playedOn', undefined],
  ])('%s: %j', (field, bad) => {
    expect(withField({ [field]: bad })).toEqual({ ...saved, [field]: SAMPLE_PROFILE[field] });
  });

  test('a list of words keeps its good entries once', () => {
    expect(withField({ wordsLearned: ['a', 5, null, 'a', 'b', ''] }).wordsLearned).toEqual(['a', 'b']);
  });

  test('a list of best times keeps its good entries', () => {
    const bestTwisterMs = { good: 4200, zero: 0, negative: -1, text: '4200', none: null };
    expect(withField({ bestTwisterMs }).bestTwisterMs).toEqual({ good: 4200 });
  });

  test('a saved "__proto__" best time reaches no prototype', () => {
    const raw = JSON.stringify(saved).replace('"tres-tristes"', '"__proto__"');
    const { bestTwisterMs } = parseProfile(raw);
    expect(Object.getPrototypeOf(bestTwisterMs)).toBe(Object.prototype);
    expect((bestTwisterMs as Json).toFixed).toBeUndefined();
  });
});

describe('reminders', () => {
  test.each(['24:00', '09:60', '9:00', '', '09:00 ', 'nine', 900, null, undefined])('the time %j falls back', (time) => {
    expect(withReminders({ daily: { isOn: false, time } })).toEqual({
      ...saved.reminders,
      daily: { isOn: false, time: '09:00' },
    });
    expect(withReminders({ streak: { isOn: true, time } }).streak.time).toBe('20:00');
  });

  test.each(['00:00', '23:59', '09:05'])('the time %s stays', (time) => {
    expect(withReminders({ daily: { isOn: true, time } }).daily.time).toBe(time);
  });

  test('a switch that is not true or false falls back, and its time stays', () => {
    expect(withReminders({ daily: { isOn: 'yes', time: '07:30' } }).daily).toEqual({ isOn: true, time: '07:30' });
    expect(withReminders({ isEnabled: 1 }).isEnabled).toBe(true);
  });

  test('a missing reminder falls back alone', () => {
    expect(withReminders({ daily: null })).toEqual({ ...saved.reminders, daily: SAMPLE_PROFILE.reminders.daily });
  });
});

describe('storage', () => {
  test('a change uses the latest saved progress, even when the tab opened before practice', () => {
    const storage = memoryStorage();
    vi.stubGlobal('window', { localStorage: storage });
    try {
      let tab!: SavedProfile;
      function Tab() {
        tab = useProfile();
        return null;
      }
      renderToString(h(Tab, {}));
      tab.open();
      saveProfile(storage, { ...SAMPLE_PROFILE, xp: 30, lessonsDone: 1 });
      tab.update((p) => ({ ...p, xp: p.xp + 10 }));
      expect(readProfile(storage)).toMatchObject({ xp: 40, lessonsDone: 1, streakDays: 1 });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test('a saved profile can be read back', () => {
    const storage = memoryStorage();
    expect(saveProfile(storage, saved)).toBe(true);
    expect(storage.getItem(PROFILE_KEY)).not.toBeNull();
    expect(readProfile(storage)).toEqual(saved);
  });

  test('blocked storage gives the sample, and a failed save says so', () => {
    expect(readProfile(null)).toEqual(SAMPLE_PROFILE);
    expect(readProfile(null, saved)).toEqual(saved);
    expect(saveProfile(null, saved)).toBe(false);
    expect(saveProfile(memoryStorage({ throwOnSet: 'QuotaExceededError' }), saved)).toBe(false);
  });

  test('storage that throws on reading gives the sample', () => {
    const broken = { ...memoryStorage(), getItem: () => { throw new Error('blocked'); } } as unknown as Storage;
    expect(readProfile(broken)).toEqual(SAMPLE_PROFILE);
    expect(readProfile(broken, saved)).toEqual(saved);
  });
});
