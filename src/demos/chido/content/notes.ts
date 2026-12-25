import type { SourceRegister } from './source-types.ts';

export interface NoteDrop {
  id: string;
  reason: string;
}
export interface NoteReplacement {
  id: string;
  from: string;
  to: string;
  reason: string;
}

export const NOTE_DROPS: readonly NoteDrop[] = [
  { id: 'A2040000-0000-0000-0000-000000000001', reason: 'La pulquería: names real bars' },
  { id: '43b08314-6851-5da4-9bb4-35c1ed4b2337', reason: '¿Qué hora es?: note is about another phrase' },
  { id: '8b4b0824-f14a-5b90-9afd-3a5fc5a7e8b5', reason: '¿Habla inglés?: only a fragment is left after clean-up' },
  { id: '72e69e57-fe38-5344-ba13-c8be6696889c', reason: 'El scooter eléctrico: says rentals operate, which may be out of date' },
];

export const NOTE_REPLACEMENTS: readonly NoteReplacement[] = [
  {
    id: '33333333-3333-3333-3333-000000000015',
    from: "todo el fin'",
    to: "todo el fin de semana'",
    reason: 'chambear: cut-off example; the English gloss says "all weekend"',
  },
  {
    id: '33333333-3333-3333-3333-000000000024',
    from: "'Lo mande a volar'",
    to: "'Lo mandé a volar'",
    reason: 'mandar a volar: missing accent (past tense)',
  },
  {
    id: 'e2b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5f',
    from: "'¿Qué mala onda!'",
    to: "'¡Qué mala onda!'",
    reason: 'Buena onda: wrong opening mark',
  },
  {
    id: '20137a0c-a582-5f9c-9f2b-d198daeba083',
    from: 'June through October. ',
    to: '',
    reason: 'La temporada de lluvias: months disagree with the other topic',
  },
  {
    id: 'ea57c994-38e2-572a-bd7d-0045e90f75c5',
    from: 'rainy season (June-Oct)',
    to: 'rainy season',
    reason: 'Está lloviendo a cántaros: months removed',
  },
  {
    id: '33333333-3333-3333-3333-000000000009',
    from: ' Comes from street vendors warning of water.',
    to: '',
    reason: 'aguas: origin story',
  },
  {
    id: '92b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c58',
    from: " 'Carta' is slightly more common in Mexico for the full menu.",
    to: '',
    reason: 'La carta / El menú: frequency claim',
  },
  {
    id: '42b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c53',
    from: ' Pink-and-white taxis are generally safer than random ones.',
    to: '',
    reason: 'Taxímetro: safety claim',
  },
  {
    id: '82b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c57',
    from: 'The best lunch deal in Mexico. A full meal for 60-90 pesos at market fondas. ',
    to: '',
    reason: 'Comida corrida: ranking and price',
  },
  {
    id: '82b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c57',
    from: ' Incredible value.',
    to: '',
    reason: 'Comida corrida: value claim',
  },
  {
    id: '32b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c52',
    from: ' Learning colors for lines is faster than memorizing numbers.',
    to: '',
    reason: 'Línea: speed claim',
  },
  {
    id: '81a1b2c3-d4e5-4f6a-7b8c-9d0e1f2a3b47',
    from: ' Way cheaper than supermarkets.',
    to: '',
    reason: 'Mercado: price claim',
  },
  {
    id: '33333333-3333-3333-3333-000000000025',
    from: 'From Nahuatl (coatl = twin). ',
    to: '',
    reason: 'cuate: origin story',
  },
  {
    id: '62b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c55',
    from: " From the Nahuatl word 'tianquiztli.'",
    to: '',
    reason: 'Tianguis: origin story',
  },
  {
    id: 'c2b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
    from: " From the verb 'latir' (to beat, like a heart).",
    to: '',
    reason: '¿Te late?: origin story',
  },
  {
    id: 'A2040000-0000-0000-0000-000000000002',
    from: ' Sacred drink of the Aztecs.',
    to: '',
    reason: 'El pulque: history claim',
  },
  {
    id: '8794c1ba-8649-5f2a-b197-b3df5aa9489a',
    from: ' CDMX nightlife is concentrated in Roma, Condesa, Polanco.',
    to: '',
    reason: 'El antro: ranking claim',
  },
  {
    id: 'b2e7d8df-a4ac-5f52-a706-8b6b7122eb67',
    from: ' Common to wait 30+ minutes for luggage at AICM.',
    to: '',
    reason: 'El equipaje: speed claim',
  },
  {
    id: '83c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d67',
    from: ' Regulars get bigger portions.',
    to: '',
    reason: 'Fonda: unverified claim',
  },
  {
    id: 'A2020000-0000-0000-0000-000000000001',
    from: "Mexicans have a WAY higher spice tolerance than most gringos. Their 'no pica'",
    to: "A local's 'no pica'",
    reason: 'Pica mucho: comparison claim',
  },
  {
    id: '46d6db99-9c8c-5e3c-9d5a-27b5c00b3506',
    from: 'Mexican way to ask about relationship status. ',
    to: '',
    reason: 'Andar con alguien: broad claim about how Mexicans ask',
  },
  {
    id: 'A2030000-0000-0000-0000-000000000002',
    from: 'the first price is never the real price',
    to: 'the first price is often not the real price',
    reason: 'Está muy caro, bájele: "never" is too absolute',
  },
  {
    id: '33333333-3333-3333-3333-000000000021',
    from: 'A funnier person or situation.',
    to: 'Describes a funny person or situation.',
    reason: 'chistoso: "funnier" reads like a typo; the word means funny',
  },
  {
    id: '81a1b2c3-d4e5-4f6a-7b8c-9d0e1f2a3b47',
    from: ' Each colonia has one.',
    to: '',
    reason: 'Mercado: the city has far more neighborhoods than markets',
  },
  {
    id: '9b1952dd-1f29-5e06-8e26-fd1bb73488d9',
    from: ' Every neighborhood has one on a specific day.',
    to: '',
    reason: 'El tianguis: too absolute',
  },
  {
    id: '62b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c55',
    from: ' Each colonia has its tianguis day.',
    to: '',
    reason: 'Tianguis: too absolute',
  },
  {
    id: '83c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d67',
    from: 'Small food stalls inside markets run by families. They specialize',
    to: 'Fondas specialize',
    reason: 'Fonda: they are not only in markets, and the gloss already says family-run',
  },
  {
    id: 'a1b1c2d3-e4f5-4a6b-7c8d-9e0f1a2b3c4d',
    from: 'Grilled corn slathered',
    to: 'Slathered',
    reason: 'Elote: many are boiled, not grilled, and the gloss already says corn on the cob',
  },
  {
    id: '33333333-3333-3333-3333-000000000007',
    from: ' (Polanco, Lomas, Santa Fe)',
    to: '',
    reason: 'fresa: names real neighborhoods',
  },
  {
    id: '33333333-3333-3333-3333-000000000017',
    from: 'socialising',
    to: 'socializing',
    reason: 'cotorrear: American spelling',
  },
  {
    id: '33333333-3333-3333-3333-000000000018',
    from: 'favour',
    to: 'favor',
    reason: 'tirar paro: American spelling',
  },
];

export const DROPPED_SENTENCE_PATTERNS: readonly { pattern: RegExp; reason: string }[] = [
  { pattern: /^Also covered in /, reason: 'points to app lessons the demo does not have' },
];

const SENTENCE_BREAK = /(?<=[.!?]['’"”]?)\s+/;

function stripSentences(note: string): string | null {
  const sentences = note.split(SENTENCE_BREAK);
  const kept = sentences.filter((s) => !DROPPED_SENTENCE_PATTERNS.some((r) => r.pattern.test(s)));
  if (kept.length === sentences.length) return note;
  const joined = kept.join(' ').trim();
  return joined === '' ? null : joined;
}

export function cleanNote(id: string, note: string | null): string | null {
  if (note === null || NOTE_DROPS.some((d) => d.id === id)) return null;
  let text = note;
  for (const r of NOTE_REPLACEMENTS.filter((x) => x.id === id)) {
    if (!text.includes(r.from)) throw new Error(`note fix is stale for ${id}: source no longer has "${r.from}"`);
    text = text.replace(r.from, r.to);
  }
  return stripSentences(text);
}

export const PHONETIC_REPLACEMENTS: readonly NoteReplacement[] = [
  {
    id: '31a1b2c3-d4e5-4f6a-7b8c-9d0e1f2a3b42',
    from: 'es-TA-sion',
    to: 'es-ta-SION',
    reason: 'Estación: stress is on the last syllable',
  },
  {
    id: '4acef99e-9e24-5471-825f-2dac79d4e54d',
    from: 'de-REC-ho',
    to: 'de-RE-cho',
    reason: 'Derecho: "REC" would read as k',
  },
  {
    id: '71e05786-d3d1-57b7-94a0-d1e18484eec1',
    from: 'EL AIKM',
    to: 'EL ah-ee-seh-EH-meh',
    reason: 'El AICM: spell out the letters',
  },
  {
    id: '42b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c53',
    from: 'tak-si-MET-ro',
    to: 'tak-SI-me-tro',
    reason: 'Taxímetro: wrong stress',
  },
  {
    id: '853ead2f-9b56-5919-8812-b471d3a22725',
    from: 'sik-LO-bia',
    to: 'si-klo-BI-a',
    reason: 'La ciclovía: wrong stress; "cl" stays in one syllable',
  },
  {
    id: '33c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d62',
    from: 'tran-SBOR-do',
    to: 'trans-BOR-do',
    reason: 'Transbordo: syllable break',
  },
  {
    id: '43c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d63',
    from: 'AK-wi ES-ta BIEN',
    to: 'a-KI es-TA BIEN',
    reason: 'Aquí está bien: wrong sounds, and stress on the accented í and á',
  },
  {
    id: '1e88d84f-000a-5dfe-86c4-c03d3f20abf6',
    from: 'AEE MUC-ho tra-FI-ko',
    to: 'AI MU-cho TRA-fi-ko',
    reason: 'Hay mucho tráfico: typo, "MUC" reads as k, and stress on the accented á',
  },
  {
    id: 'c1a1b2c3-d4e5-4f6a-7b8c-9d0e1f2a3b4a',
    from: 'KWE PLAN AEE',
    to: 'KEH PLAN AI',
    reason: '¿Qué plan hay?: the u in "qué" is silent; typo',
  },
  {
    id: 'A2020000-0000-0000-0000-000000000001',
    from: 'MUC-ho',
    to: 'MU-cho',
    reason: 'Pica mucho: "MUC" reads as k',
  },
  {
    id: 'f6a7b8c9-d0e1-4f2a-3b4c-5d6e7f809102',
    from: 'MUC-ho GWSTO',
    to: 'MU-cho GUS-to',
    reason: 'Mucho gusto: missing vowel',
  },
  {
    id: '46d6db99-9c8c-5e3c-9d5a-27b5c00b3506',
    from: 'AL-gien',
    to: 'AL-guien',
    reason: 'Andar con alguien: "gien" reads as h',
  },
  {
    id: 'A2040000-0000-0000-0000-000000000001',
    from: 'pul-KE-ria',
    to: 'pul-ke-RI-a',
    reason: 'La pulquería: wrong stress',
  },
  {
    id: 'b4b4c5d6-e7f8-4a9b-0c1d-2e3f4a5b6c7e',
    from: 'kiu-BO-le',
    to: 'KYU-bo-le',
    reason: 'Quiúbole: stress is on the accented ú',
  },
  {
    id: 'c3c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d69',
    from: 'ec-HAR',
    to: 'e-CHAR',
    reason: 'Vamos a echar unas chelas: "ec-HAR" is wrong',
  },
  {
    id: '680e4976-5a6a-56cd-9e43-b78140c04e42',
    from: 'ec-HAR',
    to: 'e-CHAR',
    reason: 'Echar relajo: "ec-HAR" is wrong',
  },
  {
    id: '92b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c58',
    from: 'EL ME-nu',
    to: 'EL me-NU',
    reason: 'La carta / El menú: wrong stress on menú',
  },
  {
    id: 'A2030000-0000-0000-0000-000000000002',
    from: 'ES-ta MUEE KA-ro ba-HE-le',
    to: 'es-TA MUI KA-ro BA-he-le',
    reason: 'Está muy caro, bájele: stress on the accented á, twice; "MUEE" typo',
  },
  {
    id: '1ff16fab-0fbc-5540-af36-95ff208d7f81',
    from: 'ES-ta MUEE KA-ro',
    to: 'es-TA MUI KA-ro',
    reason: 'Está muy caro: stress on the accented á; "MUEE" typo',
  },
  {
    id: '33333333-3333-3333-3333-000000000003',
    from: 'wey',
    to: 'WAY',
    reason: 'güey: show the stressed sound in capitals, like the other entries',
  },
  {
    id: '23bff93a-f891-5ca0-bc56-dab00998f60a',
    from: 'UN KA-fe DE O-ya',
    to: 'UN ka-FE DE O-ya',
    reason: 'Un café de olla: stress on the accented é',
  },
  {
    id: '393e62ae-8c85-55dd-8a98-06727a9ae641',
    from: 'PE-di UN u-BER',
    to: 'pe-DI UN U-ber',
    reason: 'Pedí un Uber: stress on the accented í; Uber keeps its own',
  },
  {
    id: '53c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d64',
    from: 'se-ma-FO-ro',
    to: 'se-MA-fo-ro',
    reason: 'Semáforo: stress on the accented á',
  },
  {
    id: '63c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d65',
    from: 'KWE LE',
    to: 'KEH LE',
    reason: '¿Qué le damos?: the u in "qué" is silent',
  },
  {
    id: '72e69e57-fe38-5344-ba13-c8be6696889c',
    from: 'EL skoo-TER e-lek-TRI-ko',
    to: 'EL SKOO-ter e-LEK-tri-ko',
    reason: 'El scooter eléctrico: stress on the accented é; scooter keeps its own',
  },
  {
    id: 'b1a1b2c3-d4e5-4f6a-7b8c-9d0e1f2a3b49',
    from: 'KWE TRAN-sa',
    to: 'KEH TRAN-sa',
    reason: '¿Qué transa?: the u in "qué" is silent',
  },
  {
    id: '5a1272a1-d41d-5db4-97fe-28bab574e7c4',
    from: 'ES-tas EN',
    to: 'es-TAS EN',
    reason: 'Estás en tu casa: stress on the accented á',
  },
  {
    id: '43b08314-6851-5da4-9bb4-35c1ed4b2337',
    from: 'KWE O-ra',
    to: 'KEH O-ra',
    reason: '¿Qué hora es?: the u in "qué" is silent',
  },
  {
    id: 'ea57c994-38e2-572a-bd7d-0045e90f75c5',
    from: 'ES-ta yo-BIEN-do A kan-TA-ros',
    to: 'es-TA yo-BIEN-do A KAN-ta-ros',
    reason: 'Está lloviendo a cántaros: stress on the accented á, twice',
  },
  {
    id: 'eef21dcc-a72a-5b4e-87e7-64b4f24334bd',
    from: 'ES-ta nub-LA-do',
    to: 'es-TA nu-BLA-do',
    reason: 'Está nublado: stress on the accented á; the b belongs to "bla"',
  },
  {
    id: '8b4b0824-f14a-5b90-9afd-3a5fc5a7e8b5',
    from: 'AB-la IN-gles',
    to: 'A-bla in-GLES',
    reason: '¿Habla inglés?: stress on the accented é; "bl" stays in one syllable',
  },
  {
    id: '91a1b2c3-d4e5-4f6a-7b8c-9d0e1f2a3b48',
    from: 'TIE-nen',
    to: 'TYEH-nen',
    reason: '¿Tienen mesa para dos?: "TIE" reads like the English word',
  },
  {
    id: '9d53b7cd-3194-5774-b2cc-1a38c2e78a8b',
    from: 'KOB-ra',
    to: 'KO-bra',
    reason: '¿Cuánto cobra?: "br" stays in one syllable',
  },
  {
    id: '41a1b2c3-d4e5-4f6a-7b8c-9d0e1f2a3b43',
    from: 'KOB-ra',
    to: 'KO-bra',
    reason: '¿Cuánto me cobra a...?: "br" stays in one syllable',
  },
  {
    id: '82b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c57',
    from: 'kor-RI-da',
    to: 'ko-RRI-da',
    reason: 'Comida corrida: "rr" stays in one syllable',
  },
  {
    id: '1a4da082-7f46-51ae-a933-e7b20f91ae46',
    from: 'TRAER',
    to: 'tra-ER',
    reason: 'Traer algo: two syllables, stress on the second',
  },
  {
    id: 'e1a1b2c3-d4e5-4f6a-7b8c-9d0e1f2a3b4c',
    from: 'KAE',
    to: 'KA-e',
    reason: 'Me cae bien: two syllables, stress on the first',
  },
  {
    id: 'c8de02cd-ac3d-50b4-ac4c-5c1fd90fe6fc',
    from: 'KAES',
    to: 'KA-es',
    reason: 'Me caes bien: two syllables, stress on the first',
  },
];

export function cleanPhonetic(id: string, phonetic: string | null): string | null {
  if (phonetic === null) return null;
  let text = phonetic;
  for (const r of PHONETIC_REPLACEMENTS.filter((x) => x.id === id)) {
    if (!text.includes(r.from)) throw new Error(`phonetic fix is stale for ${id}: source no longer has "${r.from}"`);
    text = text.replace(r.from, r.to);
  }
  return text;
}

export function assertRulesUsed(shownIds: ReadonlySet<string>): void {
  const ruleIds = [...NOTE_DROPS, ...NOTE_REPLACEMENTS, ...PHONETIC_REPLACEMENTS, ...ENGLISH_REPLACEMENTS, ...EXAMPLE_REPLACEMENTS, ...REGISTER_REPLACEMENTS].map((r) => r.id);
  for (const id of ruleIds) {
    if (!shownIds.has(id)) throw new Error(`note rule for ${id} matches no demo item: remove the rule`);
  }
}

export interface TextReplacement {
  id: string;
  from: string;
  to: string;
  reason: string;
}

function applyReplacements(rules: readonly TextReplacement[], kind: string, id: string, text: string): string {
  let out = text;
  for (const r of rules.filter((x) => x.id === id)) {
    if (!out.includes(r.from)) throw new Error(`${kind} fix is stale for ${id}: source no longer has "${r.from}"`);
    out = out.replace(r.from, r.to);
  }
  return out;
}

export const ENGLISH_REPLACEMENTS: readonly TextReplacement[] = [
  {
    id: 'A2020000-0000-0000-0000-000000000002',
    from: 'To get overwhelmed by spice',
    to: 'To burn your mouth on chili',
    reason: 'Enchilarse: "overwhelmed" is vague; the word means the mouth burn',
  },
  {
    id: '83c3d4e5-f6a7-4b8c-9d0e-1f2a3b4c5d67',
    from: ' (in a market)',
    to: '',
    reason: 'Fonda: they are not only in markets',
  },
  {
    id: 'a1b1c2d3-e4f5-4a6b-7c8d-9e0f1a2b3c4d',
    from: ' (grilled street style)',
    to: '',
    reason: 'Elote: many are boiled, not grilled',
  },
];

export const EXAMPLE_REPLACEMENTS: readonly TextReplacement[] = [
  {
    id: 'eef21dcc-a72a-5b4e-87e7-64b4f24334bd',
    from: 'Está nublado pero',
    to: 'Está nublado, pero',
    reason: 'Está nublado: a comma goes before "pero"',
  },
];

export interface RegisterReplacement {
  id: string;
  from: SourceRegister;
  to: SourceRegister;
  reason: string;
}

export const REGISTER_REPLACEMENTS: readonly RegisterReplacement[] = [
  {
    id: '33333333-3333-3333-3333-000000000010',
    from: 'casual',
    to: 'both',
    reason: 'mande: the note calls it the polite form, so "Casual" contradicts it',
  },
];

export function cleanRegister(id: string, register: SourceRegister): SourceRegister {
  const fix = REGISTER_REPLACEMENTS.find((r) => r.id === id);
  if (fix === undefined) return register;
  if (register !== fix.from) throw new Error(`register fix is stale for ${id}: source no longer has "${fix.from}"`);
  return fix.to;
}

export function cleanEnglish(id: string, en: string): string {
  return applyReplacements(ENGLISH_REPLACEMENTS, 'english', id, en);
}

export function cleanExample(id: string, example: string | null): string | null {
  return example === null ? null : applyReplacements(EXAMPLE_REPLACEMENTS, 'example', id, example);
}
