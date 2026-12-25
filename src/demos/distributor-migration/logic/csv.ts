const NEEDS_QUOTES = /[",\r\n]/;
const FORMULA_START = /^[=+\-@\t\r]/;
const MARKED_FORMULA = /^'[=+\-@\t\r]/;
const asText = (value: string) => (FORMULA_START.test(value) ? `'${value}` : value);
const fromText = (value: string) => (MARKED_FORMULA.test(value) ? value.slice(1) : value);

const CELL_END = /[ \t]*(?:[,\r\n]|$)/y;

export interface Csv {
  readonly rows: string[][];
  readonly brokenRow?: number;
}

export function parseCsv(text: string): Csv {
  const lines: string[][] = [];
  let cells: string[] = [];
  let cell = '';
  let isQuoted = false;
  const source = text.replace(/^\uFEFF/, '');
  for (let at = 0; at < source.length; at += 1) {
    const letter = source[at]!;
    if (isQuoted) {
      if (letter !== '"') cell += letter;
      else if (source[at + 1] === '"') {
        cell += '"';
        at += 1;
      } else {
        CELL_END.lastIndex = at + 1;
        if (!CELL_END.test(source)) return { rows: lines, brokenRow: lines.length + 1 };
        isQuoted = false;
      }
    } else if (letter === '"' && cell.trim() === '') isQuoted = true;
    else if (letter === ',') {
      cells.push(cell);
      cell = '';
    } else if (letter === '\n' || (letter === '\r' && source[at + 1] !== '\n')) {
      lines.push([...cells, cell]);
      cells = [];
      cell = '';
    } else if (letter !== '\r') cell += letter;
  }
  if (isQuoted) return { rows: lines, brokenRow: lines.length + 1 };
  const all = cell || cells.length > 0 ? [...lines, [...cells, cell]] : lines;
  return { rows: all.map((line) => line.map(fromText)) };
}

const quoted = (value: string) => `"${value.replaceAll('"', '""')}"`;

export function toCsv(lines: readonly (readonly string[])[], isAllQuoted = false): string {
  const cell = (value: string) => {
    const text = asText(value);
    return isAllQuoted || NEEDS_QUOTES.test(text) ? quoted(text) : text;
  };
  return lines.map((line) => `${line.map(cell).join(',')}\n`).join('');
}
