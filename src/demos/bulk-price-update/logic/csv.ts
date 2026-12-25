const QUOTED = /[",\r\n]/;

const CELL_END = /[ \t]*(?:[,\r\n]|$)/y;

export interface Csv {
  readonly rows: string[][];
  readonly brokenRow?: number;
}

export function parseCsv(text: string): Csv {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let isQuoted = false;
  const endCell = () => {
    row.push(cell);
    cell = '';
  };
  const endRow = () => {
    endCell();
    rows.push(row);
    row = [];
  };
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
        if (!CELL_END.test(source)) return { rows, brokenRow: rows.length };
        isQuoted = false;
      }
    } else if (letter === '"' && cell === '') isQuoted = true;
    else if (letter === ',') endCell();
    else if (letter === '\n' || (letter === '\r' && source[at + 1] !== '\n')) endRow();
    else if (letter !== '\r') cell += letter;
  }
  if (isQuoted) return { rows, brokenRow: rows.length };
  if (cell !== '' || row.length > 0) endRow();
  return { rows };
}

const quote = (cell: string) => (QUOTED.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell);

export const toCsv = (rows: readonly (readonly string[])[]) => rows.map((row) => row.map(quote).join(',')).join('\n') + '\n';
