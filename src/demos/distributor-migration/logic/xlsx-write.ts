import { TEMPLATE_COLUMNS, exampleRow, type Column } from './columns';

const REQUIRED = ['name', 'term'];
const SUGGESTED_TERMS = ['Net 60', 'COD', 'PIA', 'EOM', 'Net 30'];
const LAST_ROW = 1000;
const STYLE = { plain: 0, required: 1, optional: 2, text: 3, date: 4 };

const escapeXml = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export function columnLetters(index: number): string {
  return (index >= 26 ? columnLetters(Math.floor(index / 26) - 1) : '') + String.fromCharCode(65 + (index % 26));
}

const cell = (column: number, row: number, text: string, style: number) =>
  text === '' ? '' : `<c r="${columnLetters(column)}${row}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(text)}</t></is></c>`;
const line = (row: number, cells: readonly string[]) => `<row r="${row}">${cells.join('')}</row>`;
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const LINKS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006';

const optionsOf = ({ key, options }: Column) => (key === 'term' ? SUGGESTED_TERMS : options);

function accepted(column: Column): string {
  const options = optionsOf(column);
  if (options) return column.key === 'term' ? `Any payment term of the store, such as ${options.join(', ')}` : options.join(', ');
  return { email: 'Email address', number: 'Whole number, 1 or more', date: 'YYYY-MM-DD', text: 'Text', choice: 'Text' }[column.kind];
}

function instructions(): string {
  const heads = ['Field', 'Definition', 'Required', 'Accepted values', 'Example'];
  const rows = TEMPLATE_COLUMNS.map((column, index) => {
    const cells = [column.header, column.key === 'name' ? 'Matches a distributor that the store already has.' : 'A blank cell keeps what the store has.', REQUIRED.includes(column.key) ? 'Yes' : 'No', accepted(column), column.example];
    return line(index + 2, cells.map((text, at) => cell(at, index + 2, text, STYLE.plain)));
  });
  return `${XML}<worksheet xmlns="${MAIN}"><cols><col min="1" max="1" width="42" customWidth="1"/><col min="2" max="5" width="46" customWidth="1"/></cols><sheetData>${line(1, heads.map((text, at) => cell(at, 1, text, STYLE.optional)))}${rows.join('')}</sheetData></worksheet>`;
}

function distributors(): string {
  const last = columnLetters(TEMPLATE_COLUMNS.length - 1);
  const styleOf = ({ kind }: Column) => (kind === 'date' ? STYLE.date : STYLE.text);
  const heads = TEMPLATE_COLUMNS.map(({ header, key }, at) => cell(at, 1, header, REQUIRED.includes(key) ? STYLE.required : STYLE.optional));
  const example = exampleRow().map((text, at) => cell(at, 2, text, STYLE.text));
  const columns = TEMPLATE_COLUMNS.map((column, at) => `<col min="${at + 1}" max="${at + 1}" width="${Math.max(18, column.header.length + 3)}" style="${styleOf(column)}" customWidth="1"/>`);
  const lists = TEMPLATE_COLUMNS.flatMap((column, at) => {
    const options = optionsOf(column);
    const range = `${columnLetters(at)}2:${columnLetters(at)}${LAST_ROW}`;
    return options ? [`<dataValidation type="list" allowBlank="1" showErrorMessage="${column.key === 'term' ? 0 : 1}" sqref="${range}"><formula1>"${options.join(',')}"</formula1></dataValidation>`] : [];
  });
  return `${XML}<worksheet xmlns="${MAIN}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${columns.join('')}</cols><sheetData>${line(1, heads)}${line(2, example)}</sheetData><autoFilter ref="A1:${last}1"/><dataValidations count="${lists.length}">${lists.join('')}</dataValidations></worksheet>`;
}

const STYLES = `${XML}<styleSheet xmlns="${MAIN}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF3E7A18"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FF37474F"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0"/><xf numFmtId="49" fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="49" fontId="1" fillId="3" applyFont="1" applyFill="1"/><xf numFmtId="49" applyNumberFormat="1"/><xf numFmtId="49" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

const PARTS = (): Record<string, string> => ({
  '[Content_Types].xml': `${XML}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
  '_rels/.rels': `${XML}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${LINKS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
  'xl/workbook.xml': `${XML}<workbook xmlns="${MAIN}" xmlns:r="${LINKS}"><sheets><sheet name="Instructions" sheetId="1" r:id="rId1"/><sheet name="Distributors" sheetId="2" r:id="rId2"/></sheets></workbook>`,
  'xl/_rels/workbook.xml.rels': `${XML}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${LINKS}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${LINKS}/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="${LINKS}/styles" Target="styles.xml"/></Relationships>`,
  'xl/styles.xml': STYLES,
  'xl/worksheets/sheet1.xml': instructions(),
  'xl/worksheets/sheet2.xml': distributors(),
});

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value;
});
const crc32 = (bytes: Uint8Array) => (bytes.reduce((crc, byte) => CRC_TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0;

function header(...fields: readonly (readonly [size: 2 | 4, value: number])[]): Uint8Array {
  const view = new DataView(new ArrayBuffer(fields.reduce((sum, [size]) => sum + size, 0)));
  let at = 0;
  for (const [size, value] of fields) {
    if (size === 2) view.setUint16(at, value, true);
    else view.setUint32(at, value, true);
    at += size;
  }
  return new Uint8Array(view.buffer);
}

const joined = (parts: readonly Uint8Array[]): Uint8Array => {
  const whole = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    whole.set(part, at);
    at += part.length;
  }
  return whole;
};

const ZIP_DATE = ((2027 - 1980) << 9) | (1 << 5) | 1;

function zip(files: Readonly<Record<string, string>>): Uint8Array {
  const encoder = new TextEncoder();
  const locals: Uint8Array[] = [];
  const directory: Uint8Array[] = [];
  let offset = 0;
  for (const [path, content] of Object.entries(files)) {
    const [name, body] = [encoder.encode(path), encoder.encode(content)];
    const about = [[2, 20], [2, 0], [2, 0], [2, 0], [2, ZIP_DATE], [4, crc32(body)], [4, body.length], [4, body.length], [2, name.length], [2, 0]] as const;
    const local = joined([header([4, 0x04034b50], ...about), name, body]);
    locals.push(local);
    directory.push(header([4, 0x02014b50], [2, 20], ...about, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]), name);
    offset += local.length;
  }
  const count = Object.keys(files).length;
  const index = joined(directory);
  return joined([...locals, index, header([4, 0x06054b50], [2, 0], [2, 0], [2, count], [2, count], [4, index.length], [4, offset], [2, 0])]);
}

export const templateWorkbook = (): Uint8Array => zip(PARTS());
