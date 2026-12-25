import { inflateSync } from 'node:zlib';

interface PdfObject {
  body: string;
  stream?: Buffer;
}
type Objects = ReadonlyMap<string, PdfObject>;
type Font = { digits: number; letters: ReadonlyMap<string, string> } | 'plain';

const OBJECT = /(?:^|\s)(\d+) \d+ obj\b([\s\S]*?)(?:\bstream\r?\n([\s\S]*?)\r?\n?endstream\s*)?endobj/g;
const LITERAL = String.raw`\(((?:\\[\s\S]|[^\\()]|\((?:\\[\s\S]|[^\\()])*\))*)\)`;
const HEX = String.raw`(?<!<)<([\dA-Fa-f\s]*)>`;
const STRINGS = new RegExp(`${LITERAL}|${HEX}`, 'g');
const NUMBER = String.raw`-?[\d.]+\s+`;
const PAGE_STEP = new RegExp(String.raw`/([^\s/<>[\]()]+)\s+-?[\d.]+\s+Tf|${LITERAL}|${HEX}|((?:${NUMBER}){6})Tm|((?:${NUMBER}){2})T[dD]|(T\*)`, 'g');
const FONT_FILE = /\/Length1\b|\/Subtype\s*\/(?:Type1C|CIDFontType0C|OpenType)\b/;
const PROPERTIES = /<<(?:[^<>]|<[^<>]*>)*>>/g;

const ESCAPES: Readonly<Record<string, string>> = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' };
const unescaped = (text: string) =>
  text.replace(/\\(?:([0-7]{1,3})|(\r?\n)|([\s\S]))/g, (_, octal?: string, lineEnd?: string, letter = '') =>
    octal ? String.fromCharCode(parseInt(octal, 8)) : lineEnd ? '' : (ESCAPES[letter] ?? letter),
  );
const utf16 = (bytes: Buffer) => Buffer.from(bytes.subarray(0, bytes.length & ~1)).swap16().toString('utf16le');
const fromHex = (hex: string) => Buffer.from(hex.replace(/\s/g, ''), 'hex');

function stringsIn(text: string): string[] {
  return [...text.matchAll(STRINGS)].map(([, literal, hex]) => {
    const bytes = literal === undefined ? fromHex(hex!) : Buffer.from(unescaped(literal), 'latin1');
    return bytes[0] === 0xfe && bytes[1] === 0xff ? utf16(bytes.subarray(2)) : bytes.toString('latin1');
  });
}

function streamOf({ body, stream }: PdfObject): Buffer {
  const filters = /\/Filter\s*(\[[^\]]*\]|\/\w+)/.exec(body)?.[1]?.match(/\w+/g) ?? [];
  if (/\/DecodeParms\b/.test(body) || filters.some((filter) => filter !== 'FlateDecode') || filters.length > 1) {
    throw new Error('The PDF has a part that pdf-text.ts cannot unpack');
  }
  return filters.length === 1 ? inflateSync(stream!) : stream!;
}

function readObjects(pdf: Buffer): Objects {
  const text = pdf.toString('latin1');
  if (!text.startsWith('%PDF-')) throw new Error('This is not a PDF');
  if (/\/Encrypt\b|\/ObjStm\b/.test(text)) throw new Error('The PDF hides its parts in a way that pdf-text.ts cannot read');
  return new Map(
    [...text.matchAll(OBJECT)].map(([, id, body, stream]) => [id!, { body: body!, stream: stream === undefined ? undefined : Buffer.from(stream, 'latin1') }]),
  );
}

function entry(objects: Objects, body: string, name: string): string {
  const at = new RegExp(String.raw`/${name}\b\s*`).exec(body);
  if (!at) return '';
  const rest = body.slice(at.index + at[0].length);
  const ref = /^(\d+) \d+ R/.exec(rest);
  if (ref) return objects.get(ref[1]!)?.body ?? '';
  let depth = 0;
  for (const mark of rest.matchAll(/<<|>>/g)) {
    depth += mark[0] === '<<' ? 1 : -1;
    if (depth === 0) return rest.slice(0, mark.index + 2);
  }
  return '';
}

function readLetters(map: string): Font {
  const pairs = [...map.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)].flatMap(([, part]) =>
    [...part!.matchAll(/<([\dA-Fa-f]+)>\s*<([\dA-Fa-f]+)>/g)].map(([, code, letters]) => [code!.toUpperCase(), utf16(fromHex(letters!))] as const),
  );
  const ranges = [...map.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)].flatMap(([, part]) =>
    [...part!.matchAll(/<([\dA-Fa-f]+)>\s*<([\dA-Fa-f]+)>\s*(?:<([\dA-Fa-f]+)>|\[([^\]]*)\])/g)].flatMap(([, from, to, first, list]) => {
      const start = parseInt(from!, 16);
      const each = list?.match(/[\dA-Fa-f]+/g);
      return Array.from({ length: parseInt(to!, 16) - start + 1 }, (_, i) => {
        const letters = each ? utf16(fromHex(each[i] ?? '')) : String.fromCodePoint(parseInt(first!, 16) + i);
        return [(start + i).toString(16).toUpperCase().padStart(from!.length, '0'), letters] as const;
      });
    }),
  );
  const letters = new Map([...pairs, ...ranges]);
  const [code] = letters.keys();
  if (!code) throw new Error('The PDF has a font without letters');
  return { digits: code.length, letters };
}

function readFont(objects: Objects, id: string): Font {
  const { body } = objects.get(id)!;
  const map = /\/ToUnicode\s+(\d+)/.exec(body)?.[1];
  if (map) return readLetters(streamOf(objects.get(map)!).toString('latin1'));
  if (/\/Type0\b|\/Differences\b/.test(body)) throw new Error('The PDF has a font that does not say its letters');
  return 'plain';
}

function decode(font: Font, bytes: Buffer): string {
  if (font === 'plain') return bytes.toString('latin1');
  const codes = bytes.toString('hex').toUpperCase().match(new RegExp(`.{${font.digits}}`, 'g')) ?? [];
  return codes
    .map((code) => {
      const letters = font.letters.get(code);
      if (letters === undefined) throw new Error('The PDF has a glyph that does not say its letter');
      return letters;
    })
    .join('');
}

function pageWords(content: string, fonts: ReadonlyMap<string, Font>): string {
  let font: Font | undefined;
  let height = '';
  let words = '';
  for (const [, name, literal, hex, matrix, move, next] of content.replace(PROPERTIES, ' ').matchAll(PAGE_STEP)) {
    if (name) font = fonts.get(name);
    else if (matrix) {
      const to = matrix.trim().split(/\s+/)[5]!;
      if (to !== height) words += '\n';
      height = to;
    } else if (move) words += Number(move.trim().split(/\s+/)[1]) === 0 ? '' : '\n';
    else if (next) words += '\n';
    else {
      if (!font) throw new Error('The PDF has words without a font');
      words += decode(font, literal === undefined ? fromHex(hex!) : Buffer.from(unescaped(literal), 'latin1'));
    }
  }
  return words;
}

export function pdfText(pdf: Buffer): string {
  const objects = readObjects(pdf);
  const all = [...objects.entries()];
  const maps = new Set(all.flatMap(([, { body }]) => /\/ToUnicode\s+(\d+)/.exec(body)?.[1] ?? []));
  const pages = all.filter(([, { body }]) => /\/Type\s*\/Page\b/.test(body));
  if (pages.length === 0) throw new Error('The PDF has no page that pdf-text.ts can read');
  const contentsOf = (body: string): string[] => (/\/Contents\s*(\[[^\]]*\]|\d+ \d+ R)/.exec(body)?.[1]?.match(/\d+(?= \d+ R)/g) ?? []);

  const words = all.flatMap(([id, object]) => {
    const said = stringsIn(object.body);
    if (!object.stream || maps.has(id) || FONT_FILE.test(object.body)) return said;
    const text = streamOf(object).toString('latin1');
    if (/\/Type\s*\/Metadata\b/.test(object.body)) return [...said, Buffer.from(text, 'latin1').toString('utf8')];
    const page = pages.find(([, { body }]) => contentsOf(body).includes(id))?.[1].body;
    if (!page) throw new Error('The PDF has a part that pdf-text.ts does not know, such as a picture');
    const names = entry(objects, entry(objects, page, 'Resources'), 'Font');
    const fonts = new Map([...names.matchAll(/\/([^\s/<>]+)\s+(\d+) \d+ R/g)].map(([, name, ref]) => [name!, readFont(objects, ref!)]));
    return [...said, ...[...(text.match(PROPERTIES) ?? [])].flatMap(stringsIn), pageWords(text, fonts)];
  });
  return words.join('\n');
}
