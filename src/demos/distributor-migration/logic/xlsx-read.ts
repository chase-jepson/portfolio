import { columnByHeader } from './columns';

interface Sheet {
  readonly lines: string[][];
  readonly problems: string[];
}

interface ZipEntry {
  readonly method: number;
  readonly start: number;
  readonly size: number;
}

const DIRECTORY_END = 0x06054b50;
const DIRECTORY_ENTRY = 0x02014b50;
const END_SIZE = 22;
const DEFLATED = 8;
const DAY_MS = 86_400_000;
const DAY_ZERO = Date.UTC(1899, 11, 30);
const LATE_START_DAYS = 1462;
const HAS_LATE_START = /<workbookPr\s[^>]*date1904="(?:1|true)"/;
const DATE_FORMATS = new Set([14, 15, 16, 17, 22]);
const MUST_BE_TEXT = /Phone Number$|License \d Number$/;

function findDirectory(view: DataView): Map<string, ZipEntry> {
  let end = view.byteLength - END_SIZE;
  while (end >= 0 && view.getUint32(end, true) !== DIRECTORY_END) end -= 1;
  if (end < 0) throw new Error('This is not a workbook.');
  const entries = new Map<string, ZipEntry>();
  let at = view.getUint32(end + 16, true);
  for (let left = view.getUint16(end + 10, true); left > 0 && view.getUint32(at, true) === DIRECTORY_ENTRY; left -= 1) {
    const nameLength = view.getUint16(at + 28, true);
    const name = new TextDecoder().decode(new Uint8Array(view.buffer, at + 46, nameLength));
    const local = view.getUint32(at + 42, true);
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    entries.set(name, { method: view.getUint16(at + 10, true), start, size: view.getUint32(at + 20, true) });
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return entries;
}

async function readPart(buffer: ArrayBuffer, entries: Map<string, ZipEntry>, path: string): Promise<string> {
  const entry = entries.get(path);
  if (!entry) return '';
  const bytes = new Uint8Array(buffer, entry.start, entry.size);
  if (entry.method !== DEFLATED) return new TextDecoder().decode(bytes);
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
}

const ENTITIES: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const plain = (xml: string) =>
  xml.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (whole, hex, code, name) => (hex || code ? String.fromCodePoint(hex ? parseInt(hex, 16) : Number(code)) : (ENTITIES[name] ?? whole)));

const attribute = (tag: string, name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
const textIn = (xml: string) => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(([, text]) => plain(text!)).join('');

const sharedTexts = (xml: string) => [...xml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map(([, item]) => textIn(item!));

function dateStyles(xml: string): boolean[] {
  const custom = new Map([...xml.matchAll(/<numFmt\s[^>]*>/g)].map(([tag]) => [Number(attribute(tag, 'numFmtId')), plain(attribute(tag, 'formatCode') ?? '')]));
  const formats = /<cellXfs[\s\S]*?<\/cellXfs>/.exec(xml)?.[0] ?? '';
  return [...formats.matchAll(/<xf[\s>/][^>]*/g)].map(([tag]) => {
    const id = Number(attribute(tag, 'numFmtId'));
    return DATE_FORMATS.has(id) || /[dy]/i.test((custom.get(id) ?? '').replace(/\[[^\]]*\]|"[^"]*"/g, ''));
  });
}

const columnIndex = (letters: string) => [...letters].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0) - 1;
const toDate = (days: number) => new Date(DAY_ZERO + Math.floor(days) * DAY_MS).toISOString().slice(0, 10);

function readSheet(xml: string, texts: readonly string[], isDateStyle: readonly boolean[], extraDays: number): Sheet {
  const lines: string[][] = [];
  const numbers: { row: number; column: number }[] = [];
  for (const [, tag, body = ''] of xml.matchAll(/<c(\s[^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const [, letters, digits] = /^([A-Z]+)(\d+)$/.exec(attribute(tag!, 'r') ?? '') ?? [];
    if (!letters) continue;
    const [row, column, type] = [Number(digits) - 1, columnIndex(letters), attribute(tag!, 't')];
    const raw = plain(/<v[^>]*>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? '');
    const isNumber = raw !== '' && (type === undefined || type === 'n');
    const isDate = isNumber && isDateStyle[Number(attribute(tag!, 's') ?? 0)];
    const value = type === 's' ? texts[Number(raw)]! : type === 'inlineStr' ? textIn(body) : isDate ? toDate(Number(raw) + extraDays) : raw;
    while (lines.length <= row) lines.push([]);
    const cells = lines[row]!;
    while (cells.length <= column) cells.push('');
    cells[column] = value;
    if (isNumber && !isDate) numbers.push({ row, column });
  }
  const headers = lines[0] ?? [];
  const problems = numbers
    .filter(({ row, column }) => row > 0 && MUST_BE_TEXT.test(headers[column] ?? ''))
    .map(({ row, column }) => `Row ${row + 1} · ${headers[column]}: ${headers[column]} must be stored as text so its exact digits are preserved. Invalid value: ${lines[row]![column]}. Accepted example: ${columnByHeader(headers[column]!)!.example}`);
  return { lines, problems };
}

export async function readWorkbook(buffer: ArrayBuffer): Promise<Sheet> {
  const entries = findDirectory(new DataView(buffer));
  const read = (path: string) => readPart(buffer, entries, path);
  const [book, links, shared, styles] = await Promise.all(['xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/sharedStrings.xml', 'xl/styles.xml'].map(read));
  const sheets = [...book!.matchAll(/<sheet\s[^>]*>/g)].map(([tag]) => ({ name: attribute(tag, 'name'), link: attribute(tag, 'r:id') }));
  const chosen = sheets.find(({ name }) => name === 'Distributors') ?? sheets[0];
  const link = [...links!.matchAll(/<Relationship\s[^>]*>/g)].map(([tag]) => tag).find((tag) => attribute(tag, 'Id') === chosen?.link);
  if (!link) throw new Error('The workbook has no sheet.');
  const target = attribute(link, 'Target')!.replace(/^\/?(xl\/)?/, 'xl/');
  return readSheet(await read(target), sharedTexts(shared!), dateStyles(styles!), HAS_LATE_START.test(book!) ? LATE_START_DAYS : 0);
}
