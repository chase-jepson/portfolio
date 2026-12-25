import index from '../data/index.json';
import type { DemoIndex, DemoItem } from './types.ts';

export const { topics, fallback }: DemoIndex = index;

const loaders = import.meta.glob<DemoItem[]>('../data/topics/*.json', { import: 'default' });

export async function loadTopic(slug: string): Promise<DemoItem[]> {
  const load = loaders[`../data/topics/${slug}.json`];
  if (load === undefined) throw new Error(`Unknown topic: ${slug}`);
  return load();
}
