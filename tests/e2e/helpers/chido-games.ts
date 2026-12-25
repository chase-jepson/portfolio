import type { Page } from '@playwright/test';
import { ALPHABET, hangmanWords } from '../../../src/demos/chido/lib/hangman';
import { foldAccents } from '../../../src/demos/chido/lib/text';
import { expect, openDemo, openTab, screen, topicItems, type Device } from './chido';

export const round = (page: Page) => screen(page).locator('[data-hangman]');
export const hangmanResult = (page: Page) => screen(page).locator('[data-hangman-result]');
export const letterKey = (page: Page, letter: string) => screen(page).locator(`[data-letter="${letter}"]`);
export const bitesLeft = (page: Page) => round(page).locator('.taco-left');
export const taco = (page: Page) => round(page).locator('svg.taco');
export const button = (page: Page, name: string | RegExp) => screen(page).getByRole('button', { name });

export async function fixDraws(page: Page) {
  await page.addInitScript(() => {
    Math.random = () => 0;
  });
}
export const wordsOf = (topic: string): string[] => hangmanWords(topicItems(topic)).map(({ es }) => es.toLowerCase());
export const keysOf = (word: string): string[] => [...new Set(foldAccents(word))];
export const wrongKeysOf = (word: string): string[] => ALPHABET.filter((letter) => letter !== 'ñ' && !keysOf(word).includes(letter));

export async function openGames(page: Page) {
  await openDemo(page);
  await openTab(page, 'Games');
}
export async function openHangman(page: Page, topic: string) {
  await openGames(page);
  await screen(page).locator('[data-game="hangman"]').click();
  await screen(page).locator(`[data-category="${topic}"]`).click();
  await expect(round(page)).toHaveAttribute('data-hangman', 'playing');
}
export async function openTwister(page: Page, id: string) {
  await openGames(page);
  await screen(page).locator('[data-game="twisters"]').click();
  await screen(page).locator(`[data-twister="${id}"]`).click();
}

export const shownWord = (page: Page): Promise<string> =>
  round(page).evaluate((element) => [...element.querySelectorAll('.hm-letters span')].map((cell) => cell.textContent || '_').join(''));

export const step = (page: Page) => screen(page).locator('[data-step]');
export async function rate(page: Page, name: 'Nailed it' | 'Getting there' | 'Try again' = 'Nailed it') {
  const progress = screen(page).getByRole('progressbar');
  const card = Number(await progress.getAttribute('aria-valuenow'));
  const isLast = card === Number(await progress.getAttribute('aria-valuemax'));
  await button(page, name).click();
  if (isLast) await expect(screen(page).locator('[data-twister-end]')).toBeVisible();
  else await expect(progress).toHaveAttribute('aria-valuenow', String(card + 1));
}

export async function pickDevice(page: Page, device: Device) {
  await page.locator(`.device-switch [data-for="${device}"]`).click();
  await expect(page.locator('html')).toHaveAttribute('data-device', device);
}

export function cramped(page: Page, minTap: number): Promise<string[]> {
  return screen(page).evaluate((tab, min) => {
    const visible = [...tab.querySelectorAll('*')].filter((element) => element.checkVisibility() && !element.closest('svg, .unseen, style'));
    const small = visible
      .filter((element) => [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim() !== ''))
      .filter((element) => Number.parseFloat(getComputedStyle(element).fontSize) < 13)
      .map((element) => `small text "${element.textContent}"`);
    const tight = visible
      .filter((element) => element.matches('button, a'))
      .filter((element) => Math.min(element.getBoundingClientRect().width, element.getBoundingClientRect().height) < min)
      .map((element) => `small button "${element.textContent}"`);
    return [...small, ...tight];
  }, minTap);
}

export function covered(page: Page, selector: string): Promise<string[]> {
  return screen(page).evaluate((tab, wanted) => {
    const { top, bottom } = tab.getBoundingClientRect();
    const { scrollPaddingTop, scrollPaddingBottom } = getComputedStyle(tab);
    const [from, to] = [top + Number.parseFloat(scrollPaddingTop), bottom - Number.parseFloat(scrollPaddingBottom)];
    return [...tab.querySelectorAll(wanted)]
      .filter((element) => element.checkVisibility())
      .filter((element) => element.getBoundingClientRect().top < from - 1 || element.getBoundingClientRect().bottom > to + 1)
      .map((element) => element.textContent || element.className);
  }, selector);
}
