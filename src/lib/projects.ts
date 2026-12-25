import { getCollection, type CollectionEntry } from 'astro:content';
import { byPlace } from './work';

export type ProjectEntry = CollectionEntry<'projects'>;

const SECTION_TITLES = ['Why it matters', 'How it works'];
const H2 = /<h2[^>]*>(.*?)<\/h2>/gs;

export type Kind = ProjectEntry['data']['kind'];

export async function getOrdered(kind: Kind): Promise<ProjectEntry[]> {
  const entries = await getCollection('projects', ({ data }) => data.kind === kind);
  return entries.toSorted(byPlace);
}

export async function getAllEntries(): Promise<ProjectEntry[]> {
  return (await Promise.all([getOrdered('project'), getOrdered('work')])).flat();
}

export function displayNumber(index: number): string {
  return String(index + 1).padStart(2, '0');
}

export async function getNumbered(kind: Kind) {
  return (await getOrdered(kind)).map(({ id, data }, index) => ({ id, number: displayNumber(index), data }));
}

export function neighbors<T>(list: T[], index: number): { prev: T; next: T } {
  return {
    prev: list[(index - 1 + list.length) % list.length],
    next: list[(index + 1) % list.length],
  };
}

export function splitSections(html: string): { why: string; how: string } {
  const titles = [...html.matchAll(H2)].map((match) => match[1].trim());
  const [before, , why, , how] = html.split(H2).map((part) => part.trim());
  const isValid = before === '' && titles.join('|') === SECTION_TITLES.join('|');
  if (!isValid) {
    throw new Error(
      'project body must have exactly two H2 sections: Why it matters, How it works',
    );
  }
  return { why, how };
}
