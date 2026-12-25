import saved from './moments.json';
import photos from './photos.json';

export type Status = 'sample' | 'empty' | 'final' | 'left-out';

export interface TextSlot {
  status: Status;
  ask: string;
  text: string;
}

export interface PhotoSlot {
  status: Status;
  ask: string;
  ratio: '4 / 3' | '3 / 4' | '1 / 1' | '3 / 2';
  src?: string;
  alt?: string;
  quality?: number;
}

export interface PlaceStory {
  moment: TextSlot;
  photos: readonly PhotoSlot[];
}

interface AddedPhoto {
  src: string;
  alt: string;
  quality?: number;
}
const { moments, skipMoment, skipPhoto }: {
  readonly moments: Readonly<Record<string, string | undefined>>;
  readonly skipMoment: readonly string[];
  readonly skipPhoto: readonly string[];
} = saved;
const added: Readonly<Record<string, readonly AddedPhoto[] | undefined>> = photos;

const mine = (ask: string, text: string): TextSlot => ({ status: 'final', ask, text });
const photosFor = (slot: string, ask: string): readonly PhotoSlot[] =>
  added[slot]?.map((photo) => ({ status: 'final', ask, ratio: '4 / 3', ...photo })) ?? [
    { status: skipPhoto.includes(slot) ? 'left-out' : 'empty', ask, ratio: '4 / 3' },
  ];

const PLACES = {
  tigard: ['my favorite moment growing up in Tigard', 'Tigard, or home'],
  corvallis: ['my favorite moment at Oregon State', 'campus, or college friends'],
  'back-home': ['my favorite moment back home after college', 'home, after college'],
  hollywood: ['my favorite moment in Hollywood', 'Hollywood, or LA'],
  'long-beach': ['my favorite moment in Long Beach', 'Long Beach'],
  'costa-mesa': ['my favorite moment in Costa Mesa', 'Costa Mesa, or the coast near it'],
  portland: ['my favorite moment in Portland, after I moved back', 'Portland'],
  'mexico-city': ['my favorite moment in Mexico City', 'my neighborhood, or the city'],
  'cdmx-visits': ['my favorite moment of the two work trips here', 'the work trips, with coworkers'],
  merida: ['my favorite moment in Mérida', 'Mérida'],
  oaxaca: ['my favorite moment in Oaxaca', 'Oaxaca'],
  puebla: ['my favorite moment in Puebla', 'Puebla'],
  'puerto-escondido': ['my favorite moment in Puerto Escondido', 'the beach'],
  'san-miguel-de-allende': ['my favorite moment in San Miguel de Allende', 'San Miguel de Allende'],
  taxco: ['my favorite moment in Taxco', 'Taxco'],
  teotihuacan: ['my favorite moment at Teotihuacán', 'the pyramids'],
  tepoztlan: ['my favorite moment in Tepoztlán', 'Tepoztlán'],
  tequisquiapan: ['my favorite moment in Tequisquiapan', 'Tequisquiapan'],
  'valle-de-bravo': ['my favorite moment in Valle de Bravo', 'the lake, or the town'],
  rome: ['my favorite moment in Rome with my family', 'Rome, with family'],
  'rome-semester': ['my favorite moment of the semester in Rome', 'Rome, during the semester'],
  amalfi: ['my favorite moment on the Amalfi Coast', 'the Amalfi Coast'],
  'cinque-terre': ['my favorite moment in Cinque Terre', 'the villages, or the coast'],
  'lake-como': ['my favorite moment at Lake Como', 'the lake'],
  venice: ['my favorite moment in Venice', 'the canals'],
  naples: ['my favorite moment in Naples', 'Naples'],
  pisa: ['my favorite moment in Pisa', 'Pisa'],
} as const;

export type PlaceId = keyof typeof PLACES;

const memory = (id: PlaceId): PlaceStory => {
  const [ask, photoAsk] = PLACES[id];
  const text = moments[id]?.trim() ?? '';
  const status = text ? 'final' : skipMoment.includes(id) ? 'left-out' : 'empty';
  return { moment: { status, ask, text }, photos: photosFor(id, photoAsk) };
};

export const story = {
  hello: {
    photo: photosFor('hello', 'my morning: the street outside, or the coffee')[0]!,
  },
  climbing: {
    pastV3: mine('what got me past V3', 'Trial and error: finding the style I was good at, building that skill, and getting stronger.'),
    gymPhoto: photosFor('climbing', 'me climbing in my current gym')[0]!,
  },
  billiards: {
    line: mine('one line about billiards: where I play, or why I like it', 'I play with friends at a local pool hall.'),
  },
  mycology: {
    photo: photosFor('mycology', 'my mushrooms, or a block growing')[0]!,
  },
  places: Object.fromEntries((Object.keys(PLACES) as PlaceId[]).map((id) => [id, memory(id)])) as Record<PlaceId, PlaceStory>,
};

export interface OpenSlot {
  path: string;
  status: Exclude<Status, 'final' | 'left-out'>;
  ask: string;
}

export function openSlots(value: unknown = story, path = 'story'): OpenSlot[] {
  if (value === null || typeof value !== 'object') return [];
  if ('status' in value && 'ask' in value) {
    const { status, ask } = value as TextSlot;
    return status === 'final' || status === 'left-out' ? [] : [{ path, status, ask }];
  }
  return Object.entries(value).flatMap(([key, child]) => openSlots(child, Array.isArray(value) ? `${path}[${key}]` : `${path}.${key}`));
}
