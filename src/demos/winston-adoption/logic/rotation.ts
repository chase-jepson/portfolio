import { OPENING_CAMPAIGN_SECONDS, SLIDE_SECONDS, type Slide } from '../data/slides';

export interface Store {
  sellsOnline: boolean | null;
}

export function rotationFor(slides: readonly Slide[], store: Store): Slide[] {
  const kept = slides.filter((slide) => slide.audience !== 'sells-online' || store.sellsOnline === true);
  const replaced = new Set(kept.flatMap((slide) => (slide.replaces ? [slide.replaces] : [])));
  return kept.filter((slide) => !replaced.has(slide.id));
}

export function leftOutFor(slides: readonly Slide[], store: Store): Slide[] {
  const shown = new Set(rotationFor(slides, store).map(({ id }) => id));
  return slides.filter(({ id }) => !shown.has(id));
}

export function secondsFor(rotation: readonly Slide[], index: number): number {
  return index === 0 && rotation[0]?.kind === 'campaign' ? OPENING_CAMPAIGN_SECONDS : SLIDE_SECONDS;
}

export const nextIndex = (index: number, count: number): number => (count === 0 ? 0 : (index + 1) % count);
