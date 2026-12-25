import type { PlaceId } from '../story';
import type { Bounds, Rect } from './camera';
import type { Chapter } from './places';

export interface View {
  title?: string;
  box: Rect;
  fit: Rect;
  bounds: Bounds;
  places: readonly PlaceId[];
}

const rect = (x: number, y: number, width: number, height: number): Rect => ({ x, y, width, height });
const FULL = rect(0, 0, 1, 1);
const closeUp = (title: string, box: Rect, bounds: Bounds, places: readonly PlaceId[]): View => ({ title, box, fit: box, bounds, places });

export const VIEWS: Readonly<Record<Chapter['id'], readonly [View, ...View[]]>> = {
  lived: [
    { box: FULL, fit: rect(0.46, 0.03, 0.5, 0.92), bounds: [-125, 17, -96, 47.5], places: ['mexico-city'] },
    closeUp('Oregon', rect(0.025, 0.03, 0.43, 0.455), [-123.9, 44.35, -122.1, 45.8], ['tigard', 'corvallis', 'back-home', 'portland']),
    closeUp('Los Angeles', rect(0.025, 0.515, 0.43, 0.455), [-118.75, 33.42, -117.55, 34.3], ['hollywood', 'long-beach', 'costa-mesa']),
  ],
  mexico: [
    { box: FULL, fit: rect(0.03, 0.64, 0.94, 0.33), bounds: [-104, 15.2, -87, 21.6], places: ['merida', 'oaxaca', 'puerto-escondido'] },
    closeUp('Around Mexico City', rect(0.025, 0.03, 0.95, 0.57), [-101.9, 18.35, -97.3, 21.4], [
      'cdmx-visits',
      'puebla',
      'san-miguel-de-allende',
      'taxco',
      'teotihuacan',
      'tepoztlan',
      'tequisquiapan',
      'valle-de-bravo',
    ]),
  ],
  italy: [
    { box: FULL, fit: rect(0.04, 0.05, 0.92, 0.88), bounds: [8, 40, 16, 46.6], places: ['rome', 'amalfi', 'cinque-terre', 'lake-como', 'venice', 'naples', 'pisa'] },
  ],
};
