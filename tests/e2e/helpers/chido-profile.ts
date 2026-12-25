import type { Locator, Page } from '@playwright/test';
import { SAMPLE_PROFILE, type Profile } from '../../../src/demos/chido/lib/profile';
import { screen, type Root } from './chido';

export const DAILY_TEXT = 'Time to practice!';
export const STREAK_TEXT = 'Don’t lose your 3-day streak!';

export const alertBanner = (root: Root): Locator => root.locator('[data-alert]');
export const skipButton = (root: Root): Locator => root.getByRole('button', { name: /^Skip to/ });
export const toggle = (root: Root, name: string): Locator => screen(root).getByRole('switch', { name });
export const timeField = (root: Root, name: string): Locator => screen(root).getByLabel(`${name} time`);
export const choice = (root: Root, name: string): Locator => screen(root).getByRole('radio', { name });

export const withReminders = (over: Partial<Profile['reminders']>): Pick<Profile, 'reminders'> => ({
  reminders: { ...SAMPLE_PROFILE.reminders, ...over },
});

export function statTexts(root: Root): Promise<string[]> {
  return screen(root).locator('[data-stat]').allInnerTexts();
}

export function savedDay(page: Page, daysAgo = 0): Promise<number> {
  return page.evaluate((days) => {
    const now = new Date();
    return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() - days) / 86_400_000;
  }, daysAgo);
}
