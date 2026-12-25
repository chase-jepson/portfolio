import { MAX_PER_PLACE, SINGLE } from './add-photo.mjs';

const LABELS: Readonly<Record<string, string>> = {
  'Hello, 7:00': 'hello',
  'Climbing, V4': 'climbing',
  Mycology: 'mycology',
  Tigard: 'tigard',
  Corvallis: 'corvallis',
  'Back home': 'back-home',
  Hollywood: 'hollywood',
  'Long Beach': 'long-beach',
  'Costa Mesa': 'costa-mesa',
  Portland: 'portland',
  'Mexico City, now': 'mexico-city',
  'Mexico City, the two work trips': 'cdmx-visits',
  Mérida: 'merida',
  Oaxaca: 'oaxaca',
  Puebla: 'puebla',
  'Puerto Escondido': 'puerto-escondido',
  'San Miguel de Allende': 'san-miguel-de-allende',
  Taxco: 'taxco',
  Teotihuacán: 'teotihuacan',
  Tepoztlán: 'tepoztlan',
  Tequisquiapan: 'tequisquiapan',
  'Valle de Bravo': 'valle-de-bravo',
  'Rome, with your family': 'rome',
  'Rome, the semester': 'rome-semester',
  'Amalfi Coast': 'amalfi',
  'Cinque Terre': 'cinque-terre',
  'Lake Como': 'lake-como',
  Venice: 'venice',
  Naples: 'naples',
  Pisa: 'pisa',
};
export const LABELED_SLOTS = Object.values(LABELS);

export interface Row {
  slot: string;
  label: string;
  files: readonly string[];
  isPhotoSkipped: boolean;
  moment: string;
  isMomentSkipped: boolean;
}

const SKIP = /^["“']?skip["”']?\.?$/i;
const plain = (text: string) => text.normalize('NFC').replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
const slotOf = new Map(Object.entries(LABELS).map(([label, slot]) => [plain(label), slot]));

const cellsOf = (line: string) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((cell) => cell.replaceAll('\\|', '|').trim());

export interface ParsedList {
  rows: readonly Row[];
  problems: readonly string[];
}

export function parseList(text: string): ParsedList {
  const lines = text.split(/\r?\n/).filter((line) => line.trim().startsWith('|')).map(cellsOf);
  const found = lines.flatMap(([label = '', ...cells]) => {
    const slot = slotOf.get(plain(label));
    return slot ? [{ slot, label: label.replace(/\*/g, ''), cells }] : [];
  });
  const isHead = ([label = '', ...rest]: string[]) => /^(?:place|where)$/i.test(label) || /^:?-+:?$/.test(label) || rest.length === 0;
  const unknown = lines.filter((cells) => !isHead(cells) && !slotOf.has(plain(cells[0] ?? '')));
  const rows = found.map(({ slot, label, cells }): Row => {
    const isSingle = SINGLE.includes(slot);
    const [photo = '', moment = ''] = isSingle ? cells.slice(1) : cells.slice(2);
    const isPhotoSkipped = SKIP.test(photo);
    const files = isPhotoSkipped ? [] : photo.split(/[,;]|<br\s*\/?>/i).map((file) => file.replace(/`/g, '').trim()).filter(Boolean);
    return { slot, label, files, isPhotoSkipped, moment: SKIP.test(moment) ? '' : moment, isMomentSkipped: SKIP.test(moment) };
  });

  const count = (slot: string) => rows.filter((row) => row.slot === slot).length;
  const problems = [
    ...unknown.map(([label]) => `"${label}" is not a place on the page`),
    ...Object.entries(LABELS).filter(([, slot]) => count(slot) === 0).map(([label]) => `${label}: its row is gone from the list`),
    ...Object.entries(LABELS).filter(([, slot]) => count(slot) > 1).map(([label]) => `${label}: it has more than one row`),
    ...rows.flatMap(({ slot, label, files, isPhotoSkipped, moment, isMomentSkipped }) => {
      const most = SINGLE.includes(slot) ? 1 : MAX_PER_PLACE;
      return [
        ...(files.length === 0 && !isPhotoSkipped ? [`${label}: the photo is empty. Name a file, or write "skip"`] : []),
        ...(files.length > most ? [`${label}: ${files.length} photos, and there is room for ${most}`] : []),
        ...(!SINGLE.includes(slot) && !moment && !isMomentSkipped ? [`${label}: the moment is empty. Write one sentence, or "skip"`] : []),
      ];
    }),
  ];
  return { rows, problems };
}

export const slipsIn = (moment: string): string[] =>
  [
    [/\s{2,}/, 'two spaces in a row'],
    [/^[a-záéíóúñ]/, 'starts with a small letter'],
    [/[^.!?…"”)]$/, 'has no period at the end'],
    [/\b(\p{L}+) \1\b/iu, 'the same word twice'],
    [/\s[,.!?]/, 'a space before a comma or a period'],
    [/\bi\b(?!\.)/, 'a small "i"'],
  ].flatMap(([pattern, what]) => (moment && (pattern as RegExp).test(moment) ? [what as string] : []));
