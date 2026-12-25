export const PROFILE_KEY = 'chido-demo:profile:v1';

export const DEVICES = ['iphone', 'ipad', 'mac'] as const;
export const THEMES = ['chido', 'forest-dark', 'verde-light', 'system'] as const;
export const SPEED_RATE = { slow: 0.75, normal: 1, fast: 1.25 } as const;

export type DeviceKind = (typeof DEVICES)[number];
export type ThemeId = (typeof THEMES)[number];
export type SpeedId = keyof typeof SPEED_RATE;
export interface Reminder {
  isOn: boolean;
  time: string;
}
export interface Profile {
  device: DeviceKind;
  theme: ThemeId;
  speed: SpeedId;
  streakDays: number;
  lessonsDone: number;
  wordsLearned: readonly string[];
  xp: number;
  reminders: { isEnabled: boolean; daily: Reminder; streak: Reminder };
  finishedTwisters: readonly string[];
  bestTwisterMs: Readonly<Record<string, number>>;
  playedOn: number | null;
}

export const SAMPLE_PROFILE: Profile = {
  device: 'iphone',
  theme: 'chido',
  speed: 'normal',
  streakDays: 3,
  lessonsDone: 0,
  wordsLearned: [],
  xp: 0,
  reminders: { isEnabled: true, daily: { isOn: true, time: '09:00' }, streak: { isOn: true, time: '20:00' } },
  finishedTwisters: [],
  bestTwisterMs: {},
  playedOn: null,
};

export function withoutProgress({ device, theme, speed, reminders }: Profile): Profile {
  return { ...SAMPLE_PROFILE, device, theme, speed, reminders };
}

const MAX_COUNT = 1_000_000;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const oneOf = <T extends string>(list: readonly T[], v: unknown, fallback: T): T =>
  list.find((entry) => entry === v) ?? fallback;
const flag = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);
const count = <T>(v: unknown, fallback: T): number | T =>
  Number.isInteger(v) && (v as number) >= 0 && (v as number) <= MAX_COUNT ? (v as number) : fallback;
const ids = (v: unknown): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((id): id is string => typeof id === 'string' && id !== ''))] : [];
const isBestTime = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;

function parseReminder(value: unknown, fallback: Reminder): Reminder {
  if (!isRec(value)) return fallback;
  const { isOn, time } = value;
  return {
    isOn: flag(isOn, fallback.isOn),
    time: typeof time === 'string' && TIME.test(time) ? time : fallback.time,
  };
}

function parseReminders(value: unknown): Profile['reminders'] {
  const sample = SAMPLE_PROFILE.reminders;
  if (!isRec(value)) return sample;
  return {
    isEnabled: flag(value.isEnabled, sample.isEnabled),
    daily: parseReminder(value.daily, sample.daily),
    streak: parseReminder(value.streak, sample.streak),
  };
}

export function parseProfile(raw: string | null): Profile {
  let data: unknown;
  try {
    data = JSON.parse(raw ?? 'null');
  } catch {
    return SAMPLE_PROFILE;
  }
  if (!isRec(data)) return SAMPLE_PROFILE;
  const { wordsLearned, bestTwisterMs } = data;
  return {
    device: oneOf(DEVICES, data.device, SAMPLE_PROFILE.device),
    theme: oneOf(THEMES, data.theme, SAMPLE_PROFILE.theme),
    speed: oneOf(Object.keys(SPEED_RATE) as SpeedId[], data.speed, SAMPLE_PROFILE.speed),
    streakDays: count(data.streakDays, SAMPLE_PROFILE.streakDays),
    lessonsDone: count(data.lessonsDone, SAMPLE_PROFILE.lessonsDone),
    wordsLearned: ids(wordsLearned),
    xp: count(data.xp, SAMPLE_PROFILE.xp),
    reminders: parseReminders(data.reminders),
    finishedTwisters: ids(data.finishedTwisters),
    bestTwisterMs: isRec(bestTwisterMs)
      ? Object.fromEntries(Object.entries(bestTwisterMs).filter((entry): entry is [string, number] => isBestTime(entry[1])))
      : SAMPLE_PROFILE.bestTwisterMs,
    playedOn: count(data.playedOn, SAMPLE_PROFILE.playedOn),
  };
}

export function readProfile(storage: Storage | null, inMemory = SAMPLE_PROFILE): Profile {
  if (storage === null) return inMemory;
  try {
    return parseProfile(storage.getItem(PROFILE_KEY));
  } catch {
    return inMemory;
  }
}

export function saveProfile(storage: Storage | null, profile: Profile): boolean {
  if (storage === null) return false;
  try {
    storage.setItem(PROFILE_KEY, JSON.stringify(profile));
    return true;
  } catch {
    return false;
  }
}
