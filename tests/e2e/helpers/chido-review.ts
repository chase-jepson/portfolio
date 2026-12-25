import type { Page } from '@playwright/test';
import type { DemoItem } from '../../../src/demos/chido/lib/types';
import { openTab, screen, topicItems, topicSlugs, type Root } from './chido';

export async function saveDueWords(page: Page, items: DemoItem[], { areBonus = false } = {}) {
  const day = 86_400_000;
  const at = (daysAgo: number) => new Date(Date.now() - daysAgo * day).toISOString();
  const cards = items.map((item) => {
    const card = {
      cardId: item.id,
      stability: 0.4,
      difficulty: 7,
      state: 2,
      scheduleStatus: 'review',
      dueAt: at(1),
      lastReviewAt: at(2),
      reps: 1,
      lapses: 0,
      scheduledDays: 1,
      learningStep: 0,
    };
    const topic = topicSlugs.find((slug) => topicItems(slug).some(({ id }) => id === item.id));
    return [item.id, areBonus ? { item, topic, card, bonus: true } : { item, topic, card }];
  });
  await page.addInitScript(
    (saved) => localStorage.setItem('chido-demo:v1', saved),
    JSON.stringify({ version: 1, cards: Object.fromEntries(cards) }),
  );
}

export async function startReview(root: Root) {
  await openTab(root, 'Review');
  await root.getByRole('button', { name: 'Review due words' }).click();
}

export function queueWords(root: Root): Promise<string[]> {
  return screen(root).locator('[data-queue] li [lang="es-MX"]').allInnerTexts();
}
