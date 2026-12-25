import { cellOf, type PriceFile } from '../logic/price-file';
import type { RowProblem } from '../logic/row-check';

export interface Mistake {
  readonly id: string;
  readonly key: number;
  readonly column: string;
  readonly where: string;
  readonly what: string;
}

const list = (numbers: readonly number[]) => (numbers.length < 2 ? `Row ${numbers[0]}` : `Rows ${numbers.slice(0, -1).join(', ')} and ${numbers.at(-1)}`);

export const countMistakes = (problems: readonly RowProblem[]) => new Set(problems.map(({ mistake }) => mistake)).size;

const PLAIN_WORDS: Record<RowProblem['rule'], (cell: string) => string> = {
  id: () => 'The ID isn’t one from an export.',
  'tier-removal': () => 'A file can’t take a product off its tier. Clear the cell.',
  'base-price': (cell) => (cell.includes('$') ? 'Take out the dollar sign.' : 'Digits only, with two decimals at most.'),
  'store-price': () => 'Two decimals at most.',
  duplicate: () => 'The same size is in the file twice. Delete one row.',
  'tier-conflict': () => 'One product, two price tiers. Give every row the same one.',
};

export const hintFor = ({ rule, column, key }: RowProblem, file: PriceFile) => PLAIN_WORDS[rule](cellOf(file.rows.find((row) => row.key === key)!, column));

export function mistakesIn(problems: readonly RowProblem[], file: PriceFile): Mistake[] {
  const found = new Map<string, Mistake>();
  for (const problem of problems) {
    const id = problem.mistake;
    found.set(id, { id, key: problem.key, column: problem.column, where: list(problem.rows), what: hintFor(problem, file) });
  }
  return [...found.values()];
}
