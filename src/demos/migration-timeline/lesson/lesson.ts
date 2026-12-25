import type { Cell, Exercise, Option, Step, Table } from './types';

export const queryText = ({ before, blank, after }: Exercise, option: Option | null): string =>
  before + (option ? option.sql : blank) + after;

export const flowFor = ({ steps }: Exercise, option: Option | null): (Step & { off?: boolean })[] =>
  steps.map((step, index) => ({ ...step, ...option?.changes?.[index] }));

export interface Piece {
  text: string;
  isAnswer: boolean;
}

export function queryLines(exercise: Exercise, option: Option | null): Piece[][] {
  const parts: Piece[] = [
    { text: exercise.before, isAnswer: false },
    { text: option ? option.sql : exercise.blank, isAnswer: true },
    { text: exercise.after, isAnswer: false },
  ];
  return parts.reduce<Piece[][]>(
    (lines, { text, isAnswer }) => {
      const [first = '', ...rest] = text.split('\n');
      const last = [...lines.at(-1)!, { text: first, isAnswer }];
      return [...lines.slice(0, -1), last, ...rest.map((line) => [{ text: line, isAnswer }])];
    },
    [[]],
  ).map((line) => line.filter(({ text }) => text !== ''));
}

export const lineText = (line: Piece[]): string => line.map(({ text }) => text).join('');

export const matchesStep = (line: string, { sql }: Step): boolean =>
  sql.some((start) => line.trim().startsWith(start));

const WORDS = /('[^']*')|\b(select|distinct|from|where|and|order by|case|when|then|else|end|as|left join|join|on|union all|union|with|is not null|is null|null)\b/g;

export interface Token {
  text: string;
  kind: 'plain' | 'word' | 'string';
}

export function tokens(text: string): Token[] {
  const found = [...text.matchAll(WORDS)];
  const pieces = found.flatMap((match, i): Token[] => {
    const start = i === 0 ? 0 : found[i - 1]!.index + found[i - 1]![0].length;
    return [
      { text: text.slice(start, match.index), kind: 'plain' },
      { text: match[0], kind: match[1] ? 'string' : 'word' },
    ];
  });
  const last = found.at(-1);
  const rest = text.slice(last ? last.index + last[0].length : 0);
  return [...pieces, { text: rest, kind: 'plain' } as const].filter((token) => token.text !== '');
}

export const rightOption = ({ options }: Exercise): Option => options.find(({ isRight }) => isRight)!;

const key = (row: Cell[]) => JSON.stringify(row);

export function extraRows(actual: Table, expected: Table): number[] {
  if (actual.columns.join() !== expected.columns.join()) return [];
  const left = expected.rows.map(key);
  return actual.rows.flatMap((row, index) => {
    const at = left.indexOf(key(row));
    if (at === -1) return [index];
    left.splice(at, 1);
    return [];
  });
}

export function missingNames(actual: Table, expected: Table): string[] {
  const column = expected.columns.indexOf('product_name');
  const at = actual.columns.indexOf('product_name');
  if (column === -1 || at === -1) return [];
  const present = new Set(actual.rows.map((row) => row[at]));
  return expected.rows.map((row) => String(row[column])).filter((name) => !present.has(name));
}

export function blankError(exercise: Exercise): string {
  const lines = queryLines(exercise, null).map(lineText);
  const line = lines.findIndex((text) => text.includes('____'));
  return `SQL compilation error:\nsyntax error line ${line + 1} at position ${lines[line]!.indexOf('____')} unexpected '____'.`;
}

export function splitLead(text: string): [lead: string, rest: string] {
  const end = text.search(/[.!?] /);
  return end === -1 ? [text, ''] : [text.slice(0, end + 1), text.slice(end + 2)];
}

export const stageOf = (steps: Step[]): number[] =>
  steps.reduce<number[]>(
    (stages, { from }) => [...stages, from.length === 0 ? 0 : Math.max(...from.map((i) => stages[i]!)) + 1],
    [],
  );
