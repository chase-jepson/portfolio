import type { Rng } from './rng.ts';
import { SESSION_WORDS, pickSessionItems } from './session.ts';
import type { DemoItem } from './types.ts';

const NAME_WORDS: readonly string[] = ['chido', 'güey'];

export const isNameWord = (item: DemoItem): boolean => NAME_WORDS.includes(item.es);

export function pickLessonItems(
  topicItems: readonly DemoItem[],
  seen: ReadonlySet<string>,
  rng: Rng,
  teachName: boolean,
): DemoItem[] {
  const name = teachName ? topicItems.filter(isNameWord) : [];
  const rest = topicItems.filter((item) => !name.includes(item));
  return [...name, ...pickSessionItems(rest, SESSION_WORDS - name.length, rng, seen)];
}

export function teachesAppName(items: readonly DemoItem[]): boolean {
  return items.filter(isNameWord).length === NAME_WORDS.length;
}
