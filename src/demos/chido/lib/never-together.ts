import { answerKey } from './text.ts';

export type GroupKind = 'meaning' | 'fill';

interface Group {
  reason: string;
  kind: GroupKind;
  es: readonly string[];
}

export const NEVER_TOGETHER_GROUPS: readonly Group[] = [
  { reason: 'time', kind: 'meaning', es: ['Ahorita', 'ahorita', 'Al rato'] },
  { reason: 'greeting', kind: 'meaning', es: ['¿Cómo andas?', 'Quiúbole', '¿Qué transa?', '¿Qué onda?', 'Hola'] },
  { reason: 'opening', kind: 'fill', es: ['Hola', '¿Qué onda?', 'Mucho gusto', '¿Qué le damos?', 'Me llamo...'] },
  { reason: 'market', kind: 'meaning', es: ['Mercado', 'El tianguis', 'Tianguis'] },
  { reason: 'price', kind: 'meaning', es: ['¿Cuánto cobra?', '¿Cuánto me cobra a...?', '¿Cuánto cuesta?'] },
  { reason: 'expensive', kind: 'meaning', es: ['Está muy caro', 'Está muy caro, bájele'] },
  { reason: 'bargain', kind: 'fill', es: ['¿Cuánto es lo menos?', '¿Me hace precio?', 'Está muy caro', 'Está muy caro, bájele', '¿Cuánto cuesta?', '¿Aceptan tarjeta?'] },
  { reason: 'money', kind: 'meaning', es: ['lana', 'Pesos', 'Varos'] },
  { reason: 'liking', kind: 'meaning', es: ['Me cae bien', 'Me caes bien'] },
  { reason: 'cool', kind: 'meaning', es: ['chido', 'Chido', 'Padre', 'buena onda', 'Buena onda'] },
  { reason: 'agreement', kind: 'meaning', es: ['órale', 'sale', 'va'] },
  { reason: 'buddy', kind: 'meaning', es: ['güey', 'cuate'] },
  { reason: 'truth', kind: 'fill', es: ['neta', 'No manches'] },
  { reason: 'excuse', kind: 'meaning', es: ['Disculpe', 'mande'] },
  { reason: 'courtesy', kind: 'fill', es: ['Por favor', 'Gracias', 'De nada', 'Disculpe'] },
  { reason: 'work', kind: 'meaning', es: ['chamba', 'chambear'] },
  { reason: 'beer', kind: 'meaning', es: ['chela', 'Vamos a echar unas chelas'] },
  { reason: 'hangout', kind: 'meaning', es: ['cotorrear', 'Echar relajo'] },
  { reason: 'party', kind: 'fill', es: ['reventarse', 'El antro', 'Vamos a echar unas chelas', 'cotorrear', 'Echar relajo', 'Ligar'] },
  { reason: 'help', kind: 'meaning', es: ['¡Auxilio!', '¿Me puede ayudar?', 'tirar paro'] },
  { reason: 'language', kind: 'fill', es: ['No entiendo', '¿Habla inglés?', '¿Cómo se dice...?', 'Disculpe', 'mande', '¿Me puede ayudar?'] },
  { reason: 'weather', kind: 'fill', es: ['Está lloviendo a cántaros', 'Está nublado', 'La temporada de lluvias'] },
  { reason: 'plan', kind: 'fill', es: ['¿Qué plan hay?', '¿Te late?'] },
  { reason: 'pulque', kind: 'fill', es: ['La pulquería', 'El pulque'] },
  { reason: 'spicy', kind: 'fill', es: ['Pica mucho', 'Enchilarse'] },
  { reason: 'food', kind: 'fill', es: ['Tacos al pastor', 'Elote', 'Los antojitos', 'Los chilaquiles', 'Esquite', 'Una quesadilla', 'Comida corrida', 'Orden', 'chela'] },
  { reason: 'drink', kind: 'fill', es: ['Un café de olla', 'Un agua de horchata', 'chela'] },
  { reason: 'restaurant', kind: 'fill', es: ['¿Tienen mesa para dos?', 'La cuenta, por favor', '¿Aceptan tarjeta?', 'La carta / El menú', '¿Qué le damos?', 'chela'] },
  { reason: 'order', kind: 'fill', es: ['Con todo', 'Orden', 'Rojos o verdes', '¿Qué le damos?'] },
  { reason: 'metro', kind: 'fill', es: ['Estación', 'Línea', 'Transbordo'] },
  { reason: 'ride', kind: 'fill', es: ['La Ecobici', 'El scooter eléctrico', 'Pedí un Uber', 'La ciclovía'] },
  { reason: 'pavement', kind: 'fill', es: ['La banqueta', 'La ciclovía'] },
  { reason: 'direction', kind: 'fill', es: ['Derecho', 'A la vuelta', '¿Por dónde queda...?', 'Aquí está bien'] },
  { reason: 'airport', kind: 'fill', es: ['El AICM', 'El equipaje', 'La sala de espera'] },
  { reason: 'reactions', kind: 'fill', es: ['Padre', 'Chido', 'No manches', '¿Te late?', 'Neta', 'órale', 'bronca'] },
  { reason: 'casual', kind: 'fill', es: ['Neta', '¿Qué transa?', 'Quiúbole', '¿Cómo andas?', 'No manches', 'Me caes bien', 'órale', '¿Qué onda?', 'Hola'] },
  { reason: 'acknowledge', kind: 'fill', es: ['De nada', 'órale', 'Chido', 'Neta'] },
  { reason: 'praise', kind: 'fill', es: ['Me cae bien', 'Me caes bien', 'Chido', 'Padre', 'Buena onda'] },
  { reason: 'dating', kind: 'fill', es: ['Andar con alguien', 'Ligar', 'chambear'] },
  { reason: 'landmark', kind: 'fill', es: ['Semáforo', 'El AICM', 'Tianguis'] },
  { reason: 'destination', kind: 'fill', es: ['¿Cuánto me cobra a...?', '¿Por dónde queda...?'] },
  { reason: 'eatery', kind: 'fill', es: ['Fonda', 'La carta / El menú', 'Comida corrida'] },
  { reason: 'declining', kind: 'fill', es: ['Está muy caro', 'Gracias', 'neta'] },
  { reason: 'attention', kind: 'fill', es: ['Disculpe', 'Hola', 'Por favor'] },
  { reason: 'alarm', kind: 'fill', es: ['¡Auxilio!', 'Disculpe'] },
  { reason: 'request', kind: 'fill', es: ['¿Qué hora es?', '¿Me puede ayudar?', 'Disculpe', 'Neta'] },
  { reason: 'venue', kind: 'fill', es: ['La pulquería', 'El antro', 'chela'] },
  { reason: 'trouble', kind: 'fill', es: ['Hay mucho tráfico', 'bronca'] },
];

export const ADDRESS_WORDS: readonly string[] = ['güey', 'cuate'];
const ADDRESS_KEYS: ReadonlySet<string> = new Set(ADDRESS_WORDS.map(answerKey));

export function isAddressWord(es: string): boolean {
  return ADDRESS_KEYS.has(answerKey(es));
}

const GROUP_KEYS = NEVER_TOGETHER_GROUPS.map((g) => ({ kind: g.kind, keys: new Set(g.es.map(answerKey)) }));

export const NEVER_TOGETHER_KEYS: ReadonlySet<string> = new Set([...GROUP_KEYS.flatMap((g) => [...g.keys]), ...ADDRESS_KEYS]);

export function inSameGroup(esA: string, esB: string, isFillCard: boolean): boolean {
  const a = answerKey(esA);
  const b = answerKey(esB);
  return a !== b && GROUP_KEYS.some((g) => (isFillCard || g.kind === 'meaning') && g.keys.has(a) && g.keys.has(b));
}
