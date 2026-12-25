import { expect, type FrameLocator, type Page } from '@playwright/test';

export type ThemeName = 'claude-dark' | 'aurora-dark' | 'harbor-light';

export function useAiDriver(root: Page | FrameLocator) {
  const button = (name: string) => root.getByRole('button', { name, exact: true });
  const cards = () => root.locator('.card');
  const settingsPanel = () => root.locator('#settings');
  const settingsButton = () => button('Settings');

  const openSettings = async () => {
    await settingsButton().click();
    await expect(settingsPanel()).toBeVisible();
  };
  const save = () => root.locator('#settings-save').click();
  const cancel = () => root.locator('#settings-cancel').click();

  return {
    cards,
    settingsPanel,
    settingsButton,
    openSettings,
    save,
    cancel,
    button,
    simulateButton: () => button('Simulate 90%'),
    simulate90: () => button('Simulate 90%').click(),
    alert: () => root.locator('#demo-alert'),
    status: () => root.locator('#demo-status'),
    note: () => root.locator('#demo-note'),
    announcement: () => root.locator('#demo-announce'),
    hiddenHint: () => root.locator('#hidden-hint'),
    refresh: () => button('Refresh').click(),
    cardBackground: () => cards().first().evaluate((card) => getComputedStyle(card).backgroundColor),
    async setTheme(name: ThemeName) {
      await openSettings();
      await root.locator('#set-theme').selectOption(name);
      await save();
      await expect(settingsPanel()).toBeHidden();
    },
  };
}
