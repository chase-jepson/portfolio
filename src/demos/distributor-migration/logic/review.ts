import { checkRows } from './check-rows';
import { columnOf, type Column } from './columns';
import { readDate } from './dates';
import { planStore, type PlanMessage, type StorePlan } from './plan';
import type { ColumnKey, Row, Store } from './types';

export interface CellNote {
  readonly text: string;
  readonly example: string;
}

export interface CellNotes {
  readonly line: number;
  readonly column: Column;
  readonly value: string;
  readonly errors: readonly CellNote[];
  readonly warnings: readonly CellNote[];
}

export interface Problem extends PlanMessage {
  readonly kind: 'error' | 'warning';
  readonly store: Store;
}

export interface Tiles {
  readonly valid: number;
  readonly errors: number;
  readonly warnings: number;
  readonly storesReady: number;
}

export interface Review {
  readonly cells: readonly CellNotes[];
  readonly errorLines: ReadonlySet<number>;
  readonly warningLines: ReadonlySet<number>;
  readonly plans: readonly StorePlan[];
  readonly problems: readonly Problem[];
  readonly tiles: Tiles;
  readonly isReady: boolean;
}

export const isBlocked = (plan: StorePlan) => plan.errors.length > 0;

type Finding = CellNote & { line: number; key: ColumnKey; value: string; kind: 'error' | 'warning' };

function toCells(findings: readonly Finding[]): CellNotes[] {
  const cells = new Map<string, CellNotes>();
  for (const { line, key, value, kind, text, example } of findings) {
    const id = `${line} ${key}`;
    const cell = cells.get(id) ?? { line, column: columnOf(key), value, errors: [], warnings: [] };
    const list = kind === 'error' ? 'errors' : 'warnings';
    if (cell[list].some((note) => note.text === text)) continue;
    cells.set(id, { ...cell, [list]: [...cell[list], { text, example }] });
  }
  return [...cells.values()].toSorted((a, b) => a.line - b.line);
}

const linesOf = (cells: readonly CellNotes[], list: 'errors' | 'warnings') => new Set(cells.filter((cell) => cell[list].length > 0).map(({ line }) => line));

const problemsOf = (plans: readonly StorePlan[], stores: readonly Store[], kind: Problem['kind']) =>
  plans.flatMap((plan, index) => plan[kind === 'error' ? 'errors' : 'warnings'].map((found): Problem => ({ ...found, kind, store: stores[index]! })));

export function reviewRows(rows: readonly Row[], stores: readonly Store[], today: string): Review {
  const fileErrors = checkRows(rows);
  const plans = stores.map((store) => planStore(rows, store, today));
  const problems = [...problemsOf(plans, stores, 'error'), ...problemsOf(plans, stores, 'warning')];
  const cells = toCells([
    ...fileErrors.map((error): Finding => ({ ...error, kind: 'error' })),
    ...problems.map(({ line, column, value, kind, text }): Finding => ({ line, key: column.key, value, kind, text, example: column.example })),
  ]);
  const errorLines = linesOf(cells, 'errors');
  const warningLines = linesOf(cells, 'warnings');
  const storesReady = plans.filter((plan) => !isBlocked(plan)).length;
  return {
    cells,
    errorLines,
    warningLines,
    plans,
    problems,
    tiles: { valid: rows.length - errorLines.size, errors: errorLines.size, warnings: warningLines.size, storesReady },
    isReady: rows.length > 0 && errorLines.size === 0 && stores.length > 0 && storesReady === stores.length,
  };
}

export function cleanValue(key: ColumnKey, typed: string): string {
  const value = typed.trim();
  if (columnOf(key).kind !== 'date' || value === '') return value;
  const result = readDate(value, true);
  return 'iso' in result ? result.iso : value;
}

export function setCell(rows: readonly Row[], line: number, key: ColumnKey, typed: string, isFinal = true): Row[] {
  const value = isFinal ? cleanValue(key, typed) : typed;
  return rows.map((row) => (row.line === line && row.values[key] !== value ? { ...row, values: { ...row.values, [key]: value } } : row));
}
