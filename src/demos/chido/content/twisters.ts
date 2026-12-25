import type { Twister, TwisterLevel } from '../lib/twisters.ts';

export interface SourceTwister {
  id: string;
  spanishText: string;
  phoneticBreakdown: string;
  englishMeaning: string;
  componentWords: string;
}

const SHIPPED: readonly { id: string; sourceId: string }[] = [
  { id: 'tres-tristes', sourceId: '11111111-1111-1111-1111-000000000001' },
  { id: 'pablito', sourceId: '11111111-1111-1111-1111-000000000003' },
  { id: 'poco-coco', sourceId: '11111111-1111-1111-1111-000000000004' },
  { id: 'pancha-plancha', sourceId: '11111111-1111-1111-1111-000000000010' },
  { id: 'parangaricutirimicuaro', sourceId: '11111111-1111-1111-1111-000000000020' },
];

type TextField = 'es' | 'en' | 'phonetic' | 'words';

export const TWISTER_FIXES: readonly { id: string; field: TextField; from: string; to: string; reason: string }[] = [
  {
    id: 'pablito',
    field: 'es',
    from: 'que clavito clavó Pablito',
    to: '¿qué clavito clavó Pablito?',
    reason: 'the second half is a question',
  },
  { id: 'pablito', field: 'en', from: 'did Pablo drive', to: 'did Pablo drive?', reason: 'the second half is a question' },
  { id: 'pablito', field: 'phonetic', from: 'KLAH-boh', to: 'klah-BOH', reason: 'clavó: the accent marks the last syllable' },
  { id: 'pablito', field: 'words', from: 'clavo', to: 'clavó', reason: 'the phrase has the verb, and "clavo" is the nail' },
  { id: 'pancha-plancha', field: 'en', from: 'does Pancha iron', to: 'does Pancha iron?', reason: 'the second half is a question' },
  {
    id: 'parangaricutirimicuaro',
    field: 'phonetic',
    from: 'mee-KWAH-roh',
    to: 'MEE-kwah-roh',
    reason: 'the accent marks "mí"',
  },
  {
    id: 'parangaricutirimicuaro',
    field: 'en',
    from: '(a real Mexican town in Michoacán)',
    to: '(a play on Parangaricutiro, a town in Michoacán)',
    reason: 'the town has the shorter name; the tongue twister made it longer',
  },
];

function fixed(id: string, field: TextField, text: string): string {
  return TWISTER_FIXES.filter((fix) => fix.id === id && fix.field === field).reduce((current, { from, to }) => {
    const next = current.split(to).map((part) => part.replaceAll(from, to)).join(to);
    if (!next.includes(to)) throw new Error(`twister fix is stale for ${id}: the app’s ${field} no longer has "${from}"`);
    return next;
  }, text.normalize('NFC'));
}

function fixedWords(id: string, words: readonly string[]): string[] {
  const fixes = TWISTER_FIXES.filter((fix) => fix.id === id && fix.field === 'words');
  const next = words.map((word) => word.normalize('NFC')).map((word) => fixes.find(({ from }) => from === word)?.to ?? word);
  const stale = fixes.find(({ to }) => !next.includes(to));
  if (stale) throw new Error(`twister fix is stale for ${id}: the app’s words no longer have "${stale.from}"`);
  return next;
}

function levelAt(index: number, total: number): TwisterLevel {
  const third = Math.max(Math.floor(total / 3), 1);
  if (index < third) return 'Beginner';
  return index < third * 2 ? 'Intermediate' : 'Advanced';
}

export function buildTwisters(source: readonly SourceTwister[]): Twister[] {
  return SHIPPED.map(({ id, sourceId }) => {
    const index = source.findIndex((twister) => twister.id === sourceId);
    if (index < 0) throw new Error(`the app no longer has the twister ${id}`);
    const { spanishText, englishMeaning, phoneticBreakdown, componentWords } = source[index];
    return {
      id,
      es: fixed(id, 'es', spanishText),
      en: fixed(id, 'en', englishMeaning),
      phonetic: fixed(id, 'phonetic', phoneticBreakdown),
      words: fixedWords(id, JSON.parse(componentWords) as string[]),
      level: levelAt(index, source.length),
    };
  });
}

const TEXTS = ['id', 'spanishText', 'phoneticBreakdown', 'englishMeaning', 'componentWords'] as const;

export function parseTwisters(json: unknown): SourceTwister[] {
  const { categories } = json as { categories?: { slug?: string; items?: Record<string, unknown>[] }[] };
  const items = categories?.find(({ slug }) => slug === 'tongue-twisters')?.items;
  if (!Array.isArray(items)) throw new Error('pronunciation.json: no category tongue-twisters');
  return items.map((item, i) => {
    for (const field of TEXTS) {
      if (typeof item[field] !== 'string') throw new Error(`pronunciation.json: items[${i}].${field}: expected a string`);
    }
    return item as unknown as SourceTwister;
  });
}
