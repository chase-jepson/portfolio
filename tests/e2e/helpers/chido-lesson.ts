import type { Page } from '@playwright/test';
import type { DemoItem } from '../../../src/demos/chido/lib/types';
import { allItems, expect, screen, spokenTexts, topicItems, type Root } from './chido';

const MAX_STEPS = 20;
export const LESSON_WORDS = 4;

export const READ_MS = 450;

export type Miss = 'none' | 'first' | 'all' | { word: string };

export function finishedFill({ es, en, blank, answer }: DemoItem): string | null {
  return blank === null ? null : `${blank.replace('___', answer!)} ${es} = ${en}`;
}

export function longestItems(): DemoItem[] {
  const longest = (textOf: (item: DemoItem) => string | null) =>
    allItems.reduce((a, b) => ((textOf(b)?.length ?? 0) > (textOf(a)?.length ?? 0) ? b : a));
  return [...new Set([longest((i) => i.es), longest((i) => i.note), longest((i) => i.en), longest(finishedFill)])];
}

export function expectedOrder(words: string[], slug: string): string[] {
  const items = topicItems(slug).filter((item) => words.includes(item.es));
  const fills = items.filter((item) => item.blank !== null);
  return [
    ...words.map(() => 'flashcard'),
    ...words.map(() => 'multipleChoice'),
    ...words.map(() => 'listeningMatch'),
    ...words.map(() => 'speakCompare'),
    ...fills.map(() => 'fillBlank'),
  ];
}

async function promptText(root: Root, type: string): Promise<string> {
  const card = screen(root).locator('[data-exercise]');
  if (type === 'fillBlank') return card.locator('[data-sentence]').innerText();
  if (type === 'multipleChoice' || (await card.locator('[data-listen-fallback]').count()) > 0) {
    return card.locator('[data-es]').innerText();
  }
  let last = '';
  const before = lastHeard.get(root) ?? 0;
  await expect
    .poll(async () => {
      const spoken = await spokenTexts(root);
      last = spoken.at(-1)?.text ?? '';
      return spoken.length;
    })
    .toBeGreaterThan(before);
  lastHeard.set(root, (await spokenTexts(root)).length);
  return last;
}
const lastHeard = new WeakMap<object, number>();

export async function answerCard(
  root: Root,
  shouldMiss: (word: string) => boolean,
): Promise<{ word: string; isWrong: boolean }> {
  const type = (await screen(root).locator('[data-exercise]').getAttribute('data-exercise'))!;
  const prompt = (await promptText(root, type)).trim();
  const buttons = screen(root).locator('[data-options] button');
  const labels = (await buttons.allInnerTexts()).map((text) => text.trim());
  const answerOf = (item: DemoItem) => (type === 'fillBlank' ? item.es : item.en);
  const item = allItems.find(
    (i) => (type === 'fillBlank' ? i.blank : i.es) === prompt && labels.includes(answerOf(i)),
  );
  if (!item) throw new Error(`No lesson item matches "${prompt}" with options ${labels.join(' | ')}`);
  const isWrong = shouldMiss(item.es);
  const right = labels.indexOf(answerOf(item));
  const pick = isWrong ? (right + 1) % labels.length : right;
  await buttons.nth(pick).click();
  await expect(buttons.nth(pick)).toHaveAttribute('data-state', isWrong ? 'incorrect' : 'correct');
  await expect(buttons.nth(right)).toHaveAttribute('data-state', 'correct');
  return { word: item.es, isWrong };
}

export async function readFlashcard(root: Root): Promise<string> {
  const es = (await screen(root).locator('[data-exercise="flashcard"] [data-es]').innerText()).trim();
  await new Promise((resolve) => setTimeout(resolve, READ_MS));
  await root.getByRole('button', { name: 'Got it' }).click();
  return es;
}

export type Say = 'pretend' | 'microphone' | 'skip';

export async function sayWord(root: Root, say: Say = 'pretend'): Promise<string> {
  const card = screen(root).locator('[data-exercise="speakCompare"]');
  const es = (await card.locator('[data-es]').innerText()).trim();
  await new Promise((resolve) => setTimeout(resolve, READ_MS));
  await card.getByRole('button', { name: say === 'pretend' ? 'Pretend I said it' : 'Use my microphone' }).click();
  if (say !== 'skip') {
    await expect(screen(root).locator('[data-feedback]')).toContainText('¡Eso!');
    return es;
  }
  await expect(card.locator('[data-spoken]')).toHaveAttribute('data-spoken', 'fail');
  await new Promise((resolve) => setTimeout(resolve, READ_MS));
  await card.getByRole('button', { name: 'Skip' }).click();
  return es;
}

export interface Played {
  order: string[];
  words: string[];
  missed: string[];
}

interface PlayOptions {
  miss: Miss;
  say?: Say;
  shouldLeaveLast?: boolean;
  onCard?: (type: string) => Promise<void>;
  onAnswered?: (type: string) => Promise<void>;
}

export async function playCards(
  root: Root,
  { miss, say, shouldLeaveLast = false, onCard, onAnswered }: PlayOptions,
): Promise<Played> {
  const order: string[] = [];
  const words: string[] = [];
  const missed = new Set<string>();
  const progress = root.getByRole('progressbar');
  await expect(progress).toBeVisible();
  const total = Number(await progress.getAttribute('aria-valuemax'));
  expect(total).toBeLessThanOrEqual(MAX_STEPS);

  for (let step = 1; step <= total; step += 1) {
    await expect(progress).toHaveAttribute('aria-valuenow', String(step));
    const card = screen(root).locator('[data-exercise]');
    const type = (await card.getAttribute('data-exercise'))!;
    order.push(type);
    await onCard?.(type);
    if (type === 'flashcard') {
      words.push(await readFlashcard(root));
      continue;
    }
    if (type === 'speakCompare') {
      const word = await sayWord(root, say);
      if (say === 'skip') missed.add(word);
    } else {
      const { word, isWrong } = await answerCard(
        root,
        (es) => miss === 'all' || (missed.size === 0 && (miss === 'first' || (typeof miss === 'object' && miss.word === es))),
      );
      if (isWrong) missed.add(word);
    }
    await onAnswered?.(type);
    if (step === total && shouldLeaveLast) break;
    await root.getByRole('button', { name: 'Continue' }).click();
  }
  return { order, words, missed: [...missed] };
}

export async function playSession(root: Root, options: PlayOptions): Promise<Played> {
  const played = await playCards(root, options);
  await expect(screen(root).locator('[data-result]')).toBeVisible();
  await new Promise((resolve) => setTimeout(resolve, READ_MS));
  return played;
}

export async function readFlashcards(page: Page): Promise<string[]> {
  const words: string[] = [];
  for (let step = 1; step <= LESSON_WORDS; step += 1) {
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(step));
    words.push(await readFlashcard(page));
  }
  await expect(screen(page).locator('[data-exercise="multipleChoice"]')).toBeVisible();
  return words;
}
