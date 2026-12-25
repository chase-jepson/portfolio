import type { Box } from './boxes';

export type Move = 'tick' | 'check';
export type Moves = (Move | undefined)[];

const START_MINUTES = 21 * 60 + 30;
const LAST_MINUTES = (24 + 8) * 60 + 55;
const DAY_MINUTES = 24 * 60;
const MINUTES: Record<Move, number> = { tick: 5, check: 35 };
export const OPENS_AT = '9:00 AM';

export function clockAfter(done: Move[]): string {
  const minutes = Math.min(done.reduce((sum, move) => sum + MINUTES[move], START_MINUTES), LAST_MINUTES) % DAY_MINUTES;
  const hour = Math.floor(minutes / 60);
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}

export interface Morning {
  problems: { label: string; result: string; proof: string }[];
  caught: number;
  traps: number;
  repeated: number;
}

export function morningAfter(boxes: Box[], moves: Moves): Morning {
  const decided = boxes.map(({ label, trap }, index) => ({ label, trap, move: moves[index] }));
  const traps = decided.flatMap(({ label, trap, move }) => (trap ? [{ label, move, result: trap.morning, proof: trap.proof }] : []));
  return {
    problems: traps.filter(({ move }) => move === 'tick').map(({ label, result, proof }) => ({ label, result, proof })),
    caught: traps.filter(({ move }) => move === 'check').length,
    traps: traps.length,
    repeated: decided.filter(({ trap, move }) => !trap && move === 'check').length,
  };
}
