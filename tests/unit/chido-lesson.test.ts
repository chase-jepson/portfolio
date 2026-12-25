import { expect, test } from 'vitest';
import slang from '../../src/demos/chido/data/topics/cdmx-slang.json';
import survival from '../../src/demos/chido/data/topics/survival-basics.json';
import { pickLessonItems, teachesAppName } from '../../src/demos/chido/lib/lesson';
import { mulberry32 } from '../../src/demos/chido/lib/rng';
import { SESSION_WORDS } from '../../src/demos/chido/lib/session';
import { loadTopic } from '../../src/demos/chido/lib/topics';
import type { DemoItem } from '../../src/demos/chido/lib/types';

const slangItems = slang as DemoItem[];
const survivalItems = survival as DemoItem[];
const SEEDS = Array.from({ length: 50 }, (_, i) => i + 1);
const idOf = (es: string) => slangItems.find((item) => item.es === es)!.id;

test('the first slang lesson always teaches both words of the app name', () => {
  for (const seed of SEEDS) {
    const picked = pickLessonItems(slangItems, new Set(), mulberry32(seed), true);
    expect(new Set(picked.map((item) => item.id)).size).toBe(SESSION_WORDS);
    expect(teachesAppName(picked)).toBe(true);
  }
});

test('a slang lesson that was left midway does not use up chido and güey', () => {
  const seen = new Set([idOf('chido'), idOf('güey'), idOf('neta')]);
  for (const seed of SEEDS) {
    const picked = pickLessonItems(slangItems, seen, mulberry32(seed), true);
    expect(picked).toHaveLength(SESSION_WORDS);
    expect(teachesAppName(picked)).toBe(true);
    expect(picked.map((item) => item.es)).not.toContain('neta');
  }
});

test('a later slang lesson uses words the visitor has not seen', () => {
  const seen = new Set([idOf('chido'), idOf('güey'), idOf('neta')]);
  for (const seed of SEEDS) {
    const picked = pickLessonItems(slangItems, seen, mulberry32(seed), false);
    expect(picked).toHaveLength(SESSION_WORDS);
    expect(picked.filter((item) => seen.has(item.id))).toEqual([]);
  }
});

test('a topic without those words still fills a lesson', () => {
  const picked = pickLessonItems(survivalItems, new Set(), mulberry32(1), true);
  expect(picked).toHaveLength(SESSION_WORDS);
  expect(teachesAppName(picked)).toBe(false);
});

test('loadTopic reads a topic and rejects an unknown one', async () => {
  expect(await loadTopic('cdmx-slang')).toEqual(slangItems);
  await expect(loadTopic('nope')).rejects.toThrow('Unknown topic: nope');
});
