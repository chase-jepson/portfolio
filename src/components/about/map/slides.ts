import { story, type PhotoSlot } from '../story';
import { placesOf, type Chapter, type Place } from './places';

export interface Slide {
  place: Place;
  photo?: PhotoSlot;
}

export function slidesOf(chapter: Pick<Chapter, 'groups'>, stories: Pick<typeof story, 'places'> = story): readonly Slide[] {
  return placesOf(chapter).flatMap((place): Slide[] => {
    const photos = place.memories.flatMap(({ id }) => stories.places[id].photos).filter(({ status }) => status === 'final');
    return photos.length > 0 ? photos.map((photo) => ({ place, photo })) : [{ place }];
  });
}

export const firstSlide = (slides: readonly Slide[]) => Math.max(0, slides.findIndex(({ photo }) => photo));
