import type { PlaceId } from '../story';

export interface Memory {
  id: PlaceId;
  line?: string;
}

export interface Place {
  name: string;
  region?: string;
  years?: string;
  lon: number;
  lat: number;
  side: 'left' | 'right' | 'above' | 'below';
  memories: readonly [Memory, ...Memory[]];
}

export interface Group {
  title?: string;
  places: readonly Place[];
}

export interface Chapter {
  id: 'lived' | 'mexico' | 'italy';
  title: string;
  lede: string;
  groups: readonly Group[];
}

const tigard = { lon: -122.771, lat: 45.431, side: 'below' } as const;
const cdmx = { lon: -99.133, lat: 19.432, side: 'left' } as const;
const at = (id: PlaceId, line?: string): Place['memories'] => [{ id, line }];

export const CHAPTERS: readonly Chapter[] = [
  {
    id: 'lived',
    title: 'Where I’ve lived',
    lede: 'Oregon, California, Mexico. Years approximate.',
    groups: [
      {
        places: [
          { name: 'Tigard', region: 'Oregon', ...tigard, memories: at('tigard', 'Born and raised here.') },
          { name: 'Corvallis', region: 'Oregon', years: '2010–2015', lon: -123.262, lat: 44.565, side: 'right', memories: at('corvallis', 'I went to Oregon State University here.') },
          { name: 'Back home', region: 'Tigard, Oregon', years: '2015–2016', ...tigard, memories: at('back-home', 'After college, while I worked at Williston.') },
          { name: 'Hollywood', region: 'Los Angeles', years: '2016–2017', lon: -118.327, lat: 34.098, side: 'right', memories: at('hollywood', 'Then I moved to Hollywood, and worked remotely.') },
          { name: 'Long Beach', region: 'California', years: '2017–2020', lon: -118.194, lat: 33.77, side: 'right', memories: at('long-beach', 'Then south, to Long Beach.') },
          { name: 'Costa Mesa', region: 'California', years: '2020–2021', lon: -117.918, lat: 33.641, side: 'below', memories: at('costa-mesa', 'Then Costa Mesa, a little further down the coast.') },
          { name: 'Portland', region: 'Oregon', years: '2021–2023', lon: -122.679, lat: 45.515, side: 'above', memories: at('portland', 'In August 2021 I moved back to Portland, and started climbing.') },
          { name: 'Mexico City', region: 'Mexico', years: 'since 2023', ...cdmx, memories: at('mexico-city', 'Where I live now.') },
        ],
      },
    ],
  },
  {
    id: 'mexico',
    title: 'Mexico',
    lede: 'My home now.',
    groups: [
      {
        places: [
          { name: 'Mexico City', ...cdmx, memories: at('cdmx-visits', 'First, two work trips, a month each.') },
          { name: 'Mérida', region: 'Yucatán', lon: -89.623, lat: 20.967, side: 'left', memories: at('merida') },
          { name: 'Oaxaca', region: 'Oaxaca', lon: -96.726, lat: 17.073, side: 'right', memories: at('oaxaca') },
          { name: 'Puebla', region: 'Puebla', lon: -98.206, lat: 19.041, side: 'below', memories: at('puebla') },
          { name: 'Puerto Escondido', region: 'Oaxaca', lon: -97.077, lat: 15.872, side: 'right', memories: at('puerto-escondido') },
          { name: 'San Miguel de Allende', region: 'Guanajuato', lon: -100.744, lat: 20.914, side: 'right', memories: at('san-miguel-de-allende') },
          { name: 'Taxco', region: 'Guerrero', lon: -99.605, lat: 18.556, side: 'right', memories: at('taxco') },
          { name: 'Teotihuacán', region: 'State of Mexico', lon: -98.844, lat: 19.692, side: 'right', memories: at('teotihuacan') },
          { name: 'Tepoztlán', region: 'Morelos', lon: -99.099, lat: 18.985, side: 'left', memories: at('tepoztlan') },
          { name: 'Tequisquiapan', region: 'Querétaro', lon: -99.891, lat: 20.521, side: 'right', memories: at('tequisquiapan') },
          { name: 'Valle de Bravo', region: 'State of Mexico', lon: -100.131, lat: 19.195, side: 'left', memories: at('valle-de-bravo') },
        ],
      },
    ],
  },
  {
    id: 'italy',
    title: 'Italy',
    lede: 'Before college, and during.',
    groups: [
      {
        places: [
          {
            name: 'Rome',
            lon: 12.496,
            lat: 41.902,
            side: 'right',
            memories: [
              { id: 'rome', line: 'With my family.' },
              { id: 'rome-semester', line: 'Then a semester abroad.' },
            ],
          },
        ],
      },
      {
        title: 'With my family',
        places: [
          { name: 'Amalfi Coast', region: 'Campania', lon: 14.602, lat: 40.634, side: 'below', memories: at('amalfi') },
          { name: 'Cinque Terre', region: 'Liguria', lon: 9.708, lat: 44.128, side: 'above', memories: at('cinque-terre') },
          { name: 'Lake Como', region: 'Lombardy', lon: 9.257, lat: 45.99, side: 'right', memories: at('lake-como') },
          { name: 'Venice', region: 'Veneto', lon: 12.335, lat: 45.438, side: 'below', memories: at('venice') },
        ],
      },
      {
        title: 'Semester in Rome',
        places: [
          { name: 'Naples', region: 'Campania', lon: 14.268, lat: 40.852, side: 'left', memories: at('naples') },
          { name: 'Pisa', region: 'Tuscany', lon: 10.401, lat: 43.716, side: 'right', memories: at('pisa') },
        ],
      },
    ],
  },
];

export const placesOf = ({ groups }: Pick<Chapter, 'groups'>): readonly Place[] => groups.flatMap(({ places }) => places);
export const idOf = ({ memories }: Place): PlaceId => memories[0].id;
