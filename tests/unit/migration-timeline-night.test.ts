import { describe, expect, test } from 'vitest';
import { boxes } from '../../src/demos/migration-timeline/night/boxes';
import { BOARD_SHARE, shares } from '../../src/demos/migration-timeline/night/handoff';
import { clockAfter, morningAfter, type Move } from '../../src/demos/migration-timeline/night/night';

const all = (move: Move) => boxes.map(() => move);

describe('launch night', () => {
  test('has five boxes: four traps, and one that really is done', () => {
    expect(boxes.filter(({ trap }) => trap).map(({ id }) => id)).toEqual(['setup-4', 'prod-2', 'prod-4', 'open-4']);
    expect(boxes).toHaveLength(5);
  });

  test('ticking everything brings four problems, each with the proof it needed', () => {
    const { problems, caught, repeated } = morningAfter(boxes, all('tick'));
    expect(problems.map(({ result, proof }) => [result, proof])).toEqual([
      ['Morning sales never reach the state.', 'The sync log, pasted into the checklist'],
      ['You loaded yesterday’s stock.', 'A recent run time, not just a green light'],
      ['A shelf of gummies can’t be sold.', 'Three numbers that agree'],
      ['A line out the door at 9:05.', 'A label that scans'],
    ]);
    expect([caught, repeated]).toEqual([0, 0]);
  });

  test('stopping only at the traps brings none', () => {
    const moves = boxes.map(({ trap }): Move => (trap ? 'check' : 'tick'));
    expect(morningAfter(boxes, moves)).toEqual({ problems: [], caught: 4, traps: 4, repeated: 0 });
  });

  test('doing proven work again is counted, not praised', () => {
    expect(morningAfter(boxes, all('check'))).toEqual({ problems: [], caught: 4, traps: 4, repeated: 1 });
  });

  test('the unit counts don’t claim that the old system agrees, because it depends on the run before', () => {
    const { seen, check } = boxes.find(({ id }) => id === 'prod-4')!;
    const [sheet, store] = [...seen.matchAll(/([\d,]+) units/g)].map(([, count]) => Number(count!.replace(',', '')));
    expect(sheet! - store!).toBe(24);
    expect(check).toContain('24 units');
    expect(seen).toContain('Old system: not counted yet.');
  });

  test('the clock starts at 9:30 PM, passes midnight, and never reaches 9:00 AM', () => {
    expect(clockAfter([])).toBe('9:30 PM');
    expect(clockAfter(['tick', 'check'])).toBe('10:10 PM');
    expect(clockAfter(all('check'))).toBe('12:25 AM');
    expect(clockAfter(Array<Move>(40).fill('check'))).toBe('8:55 AM');
  });
});

describe('the handoff', () => {
  test('uses the approved shares, and each period adds up to 100', () => {
    expect(shares.map(({ me, specialist }) => [me, specialist])).toEqual([[73, 27], [62, 38], [0, 100], [0, 100]]);
    for (const { me, specialist } of shares) expect(me + specialist).toBe(100);
  });

  test('the slower second source stays beside it', () => {
    expect(BOARD_SHARE).toBe(48);
  });
});
