import type { SavedCard, SavedState } from './storage.ts';

export const REVIEW_SESSION_CAP = 4;

const MS_PER_DAY = 86_400_000;
const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

function byDueThenSpanish(a: SavedCard, b: SavedCard): number {
  return a.card.dueAt.getTime() - b.card.dueAt.getTime() || a.item.es.localeCompare(b.item.es, 'es');
}

export function splitQueue(state: SavedState, now: Date): { due: SavedCard[]; later: SavedCard[] } {
  const all = Object.values(state.cards);
  return {
    due: all.filter((c) => c.card.dueAt.getTime() <= now.getTime()).sort(byDueThenSpanish),
    later: all.filter((c) => c.card.dueAt.getTime() > now.getTime()).sort(byDueThenSpanish),
  };
}

function startOfLocalDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function formatDue(dueAt: Date, now: Date): string {
  if (Number.isNaN(dueAt.getTime()) || Number.isNaN(now.getTime())) return '';
  if (dueAt.getTime() <= now.getTime()) return 'now';
  const days = Math.round((startOfLocalDay(dueAt) - startOfLocalDay(now)) / MS_PER_DAY);
  return relative.format(days, 'day');
}
