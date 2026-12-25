import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { arc, fit, inFrame, isInView, pick, project, step, swipe, toScreen, toWorld } from '../../src/components/about/map/camera';
import { CHAPTERS, idOf, placesOf } from '../../src/components/about/map/places';
import { firstSlide, slidesOf } from '../../src/components/about/map/slides';
import { VIEWS } from '../../src/components/about/map/views';
import { story, type PhotoSlot, type PlaceId } from '../../src/components/about/story';

const [lived, mexico, italy] = CHAPTERS as unknown as [(typeof CHAPTERS)[0], (typeof CHAPTERS)[0], (typeof CHAPTERS)[0]];
const names = (chapter: typeof lived) => placesOf(chapter).map(({ name }) => name);
const SIZES = [{ width: 280, height: 360 }, { width: 350, height: 360 }, { width: 470, height: 420 }, { width: 527, height: 420 }];

describe('the chapters', () => {
  test('three of them, homes first', () => {
    expect(CHAPTERS.map(({ title }) => title)).toEqual(['Where I’ve lived', 'Mexico', 'Italy']);
  });

  test('homes run in order, with their years: years only, no months', () => {
    expect(placesOf(lived).map(({ name, years }) => [name, years ?? null])).toEqual([
      ['Tigard', null],
      ['Corvallis', '2010–2015'],
      ['Back home', '2015–2016'],
      ['Hollywood', '2016–2017'],
      ['Long Beach', '2017–2020'],
      ['Costa Mesa', '2020–2021'],
      ['Portland', '2021–2023'],
      ['Mexico City', 'since 2023'],
    ]);
    for (const chapter of [mexico, italy]) for (const { years, name } of placesOf(chapter)) expect(years, name).toBeUndefined();
  });

  test('Mexico starts with Mexico City, and the rest go by name, with Taxco and San Miguel de Allende', () => {
    const [first, ...rest] = names(mexico);
    expect(first).toBe('Mexico City');
    expect(rest).toEqual(rest.toSorted((a, b) => a.localeCompare(b, 'es')));
    expect(rest).toEqual(expect.arrayContaining(['Taxco', 'San Miguel de Allende']));
    expect(rest).toHaveLength(10);
  });

  test('Rome is one place with two memories, and the other trips are grouped by visit', () => {
    expect(italy.groups.map(({ title, places }) => [title, places.map(({ name }) => name)])).toEqual([
      [undefined, ['Rome']],
      ['With my family', ['Amalfi Coast', 'Cinque Terre', 'Lake Como', 'Venice']],
      ['Semester in Rome', ['Naples', 'Pisa']],
    ]);
    const rome = italy.groups[0]!.places[0]!;
    expect(rome.memories.map(({ id }) => id)).toEqual(['rome', 'rome-semester']);
    for (const { line } of rome.memories) expect(line).toBeTruthy();
  });

  test('every story slot belongs to one place', () => {
    const ids = CHAPTERS.flatMap(placesOf).flatMap(({ memories }) => memories.map(({ id }) => id));
    expect(ids.toSorted()).toEqual(Object.keys(story.places).toSorted());
  });

  test('New York and Amsterdam are not on the map', () => {
    expect(CHAPTERS.flatMap(names).join()).not.toMatch(/new york|amsterdam/i);
  });
});

describe('the slideshow', () => {
  const photo = (src: string): PhotoSlot => ({ status: 'final', ask: 'a photo', ratio: '4 / 3', src, alt: src });
  const empty: PhotoSlot = { status: 'empty', ask: 'a photo', ratio: '4 / 3' };
  const withPhotos = (photos: Partial<Record<PlaceId, PhotoSlot[]>>) => ({
    places: Object.fromEntries(
      Object.entries(story.places).map(([id, place]) => [id, { ...place, photos: photos[id as PlaceId] ?? [empty] }]),
    ) as unknown as typeof story.places,
  });

  test('with no photos, each place has one slide without one, and the chapter opens on its first place', () => {
    const slides = slidesOf(mexico, withPhotos({}));
    expect(slides.map(({ place }) => place.name)).toEqual(names(mexico));
    expect(slides.every(({ photo: shown }) => shown === undefined)).toBe(true);
    expect(firstSlide(slides)).toBe(0);
  });

  test('a chapter opens on its first photo, and every photo of a place gets its own slide', () => {
    const slides = slidesOf(mexico, withPhotos({ oaxaca: [photo('a'), photo('b')], taxco: [photo('c')] }));
    expect(slides).toHaveLength(names(mexico).length + 1);
    expect(slides[firstSlide(slides)]).toMatchObject({ place: { name: 'Oaxaca' }, photo: { src: 'a' } });
  });

  test('Rome shows the photos of both visits', () => {
    const slides = slidesOf(italy, withPhotos({ rome: [photo('family')], 'rome-semester': [photo('semester')] }));
    expect(slides.filter(({ place }) => place.name === 'Rome').map(({ photo: shown }) => shown?.src)).toEqual(['family', 'semester']);
  });

  test('it goes around: after the last comes the first', () => {
    expect([step(0, 1, 3), step(2, 1, 3), step(0, -1, 3)]).toEqual([1, 0, 2]);
  });

  test('a finger that goes sideways changes the slide; a tap or a scroll does not', () => {
    expect([swipe(-80, 10), swipe(80, -10), swipe(-12, 2), swipe(-60, 90), swipe(-50, 45)]).toEqual([1, -1, 0, 0, 0]);
  });
});

describe('the whole map in one frame', () => {
  const pinsOf = (chapter: typeof lived, size: { width: number; height: number }) =>
    placesOf(chapter).map((place) => {
      const view = VIEWS[chapter.id].find(({ places }) => places.includes(idOf(place)))!;
      return { place, box: inFrame(view.box, size), at: toScreen(fit(view.bounds, inFrame(view.fit, size)), project(place.lon, place.lat)) };
    });

  test('every place sits in one view, and inside its edges, at every size', () => {
    for (const chapter of CHAPTERS) {
      expect(VIEWS[chapter.id].flatMap(({ places }) => places).toSorted()).toEqual(placesOf(chapter).map(idOf).toSorted());
      for (const size of SIZES) {
        for (const { place, box, at } of pinsOf(chapter, size)) {
          expect(at.x > box.x + 6 && at.x < box.x + box.width - 6, `${place.name} at ${size.width}: ${at.x}`).toBe(true);
          expect(at.y > box.y + 6 && at.y < box.y + box.height - 6, `${place.name} at ${size.width}: ${at.y}`).toBe(true);
        }
      }
    }
  });

  test('a pin of the main map is never behind a close-up', () => {
    for (const chapter of CHAPTERS) {
      const [main, ...closeUps] = VIEWS[chapter.id];
      for (const size of SIZES) {
        for (const { place, at } of pinsOf(chapter, size).filter(({ place }) => main.places.includes(idOf(place)))) {
          for (const { box: share } of closeUps) {
            const box = inFrame(share, size);
            expect(at.x > box.x && at.x < box.x + box.width && at.y > box.y && at.y < box.y + box.height, place.name).toBe(false);
          }
        }
      }
    }
  });

  test('two places never share a dot, unless they are the same spot', () => {
    for (const chapter of CHAPTERS) {
      const pins = pinsOf(chapter, SIZES[0]!);
      pins.forEach((a, i) =>
        pins.slice(i + 1).forEach((b) => {
          if (a.place.lon === b.place.lon && a.place.lat === b.place.lat) return;
          expect(Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y), `${a.place.name} and ${b.place.name}`).toBeGreaterThan(8);
        }),
      );
    }
  });

  test('the camera goes to the screen and back', () => {
    const camera = fit([-104, 15, -87, 22], { x: 10, y: 20, width: 300, height: 200 });
    const point = project(-99.133, 19.432);
    const back = toWorld(camera, toScreen(camera, point));
    expect(back.x).toBeCloseTo(point.x, 9);
    expect(back.y).toBeCloseTo(point.y, 9);
  });
});

describe('a tap on the map', () => {
  const pins = [{ x: 10, y: 10 }, { x: 40, y: 10 }, { x: 10, y: 10 }];

  test('opens the nearest pin inside its reach, and nothing outside it', () => {
    expect(pick(pins, { x: 36, y: 12 }, 32, 0)).toBe(1);
    expect(pick(pins, { x: 200, y: 200 }, 32, 0)).toBeNull();
  });

  test('places on one pin take turns', () => {
    expect(pick(pins, { x: 10, y: 10 }, 32, 1)).toBe(0);
    expect(pick(pins, { x: 10, y: 10 }, 32, 0)).toBe(2);
    expect(pick(pins, { x: 10, y: 10 }, 32, 2)).toBe(0);
  });
});

test('something is in view when half of it shows, or when it fills the room there is', () => {
  const inView = (top: number, bottom: number) => isInView(top, bottom, 60, 800);
  expect([inView(100, 400), inView(-90, 210), inView(-91, 209), inView(650, 950), inView(700, 1000)]).toEqual([true, true, false, true, false]);
  expect([inView(-400, 0), inView(900, 1200), inView(-500, 1500)]).toEqual([false, false, true]);
});

test('an arc bows to one side, so the way out and the way back never overlap', () => {
  const [a, b] = [{ x: 0, y: 0 }, { x: 1, y: 0 }];
  expect(arc(a, b)[1].y).toBeLessThan(0);
  expect(arc(b, a)[1].y).toBeGreaterThan(0);
});

test('the dot maps cover every place', () => {
  const { levels } = JSON.parse(readFileSync('src/components/about/map/dots.json', 'utf8')) as {
    levels: { x0: number; y0: number; cell: number; columns: number; rows: string }[];
  };
  for (const { name, lon, lat } of CHAPTERS.flatMap(placesOf)) {
    const { x, y } = project(lon, lat);
    const covers = levels.some(({ x0, y0, cell, columns, rows }) => x >= x0 && x <= x0 + columns * cell && y >= y0 && y <= y0 + rows.split('|').length * cell);
    expect(covers, name).toBe(true);
  }
});
