import { describe, expect, test } from 'vitest';
import market from '../../../src/demos/landrace/fixture/market.json';
import { PICKABLE_IDS } from '../../../src/demos/landrace/fixture/generate';
import type { MarketFixture } from '../../../src/demos/landrace/fixture/types';
import {
  COMPETITOR_COUNT, IDLE_STATE, ROWS_PER_COMPETITOR, SCRAPE_TIMING, announcementFor, menusStartedAt, rowsVisibleAt, scrapeDurationMs,
  scrapeReducer, type ScrapeAction, type ScrapeState,
} from '../../../src/demos/landrace/app/scrape-machine';
import { buildScrapePayload } from '../../../src/demos/landrace/score/scrape-payload';

const TOTAL_MS = scrapeDurationMs(COMPETITOR_COUNT, ROWS_PER_COMPETITOR);
const run = (actions: ScrapeAction[], from: ScrapeState = IDLE_STATE) => actions.reduce(scrapeReducer, from);

const loading = run([{ type: 'pick', homeId: 'store-01' }]);
const scraping = run([{ type: 'loaded', runToken: 1 }], loading);
const scoring = run([{ type: 'tick', runToken: 1, elapsedMs: TOTAL_MS - 1 }], scraping);
const done = run([{ type: 'tick', runToken: 1, elapsedMs: TOTAL_MS }], scraping);
const failed = run([{ type: 'failed', runToken: 1, message: 'No data' }], loading);

describe('scrapeReducer', () => {
  test('a pick starts a new run, and the run goes loading, scraping, scoring, done', () => {
    expect(IDLE_STATE).toMatchObject({ phase: 'idle', homeId: null, runToken: 0 });
    expect(loading).toMatchObject({ phase: 'loading', homeId: 'store-01', runToken: 1, elapsedMs: 0 });
    expect(scraping).toMatchObject({ phase: 'scraping', runToken: 1 });
    const scoringStartsAt = TOTAL_MS - SCRAPE_TIMING.scoringMs;
    const tick = (elapsedMs: number) => run([{ type: 'tick', runToken: 1, elapsedMs }], scraping).phase;
    expect(tick(scoringStartsAt - 1)).toBe('scraping');
    expect(tick(scoringStartsAt)).toBe('scoring');
    expect(tick(TOTAL_MS - 1)).toBe('scoring');
    expect(tick(TOTAL_MS)).toBe('done');
  });

  test('a new pick replaces the store and starts over from every phase', () => {
    for (const state of [loading, scraping, scoring, done, failed]) {
      expect(run([{ type: 'pick', homeId: 'store-02' }], state)).toEqual({
        phase: 'loading', homeId: 'store-02', runToken: 2, elapsedMs: 0,
      });
    }
  });

  test('actions from an older run change nothing', () => {
    const stale: ScrapeAction[] = [
      { type: 'loaded', runToken: 1 },
      { type: 'tick', runToken: 1, elapsedMs: TOTAL_MS },
      { type: 'skip', runToken: 1 },
      { type: 'failed', runToken: 1, message: 'late' },
    ];
    const secondLoading = run([{ type: 'pick', homeId: 'store-02' }], scraping);
    const secondScraping = run([{ type: 'loaded', runToken: 2 }], secondLoading);
    for (const state of [secondLoading, secondScraping]) {
      for (const action of stale) expect(scrapeReducer(state, action), action.type).toBe(state);
    }
  });

  test('skip ends the current run, and only once there is data to show', () => {
    expect(scrapeReducer(scraping, { type: 'skip', runToken: 1 })).toMatchObject({ phase: 'done', homeId: 'store-01' });
    expect(scrapeReducer(scoring, { type: 'skip', runToken: 1 }).phase).toBe('done');
    for (const state of [loading, failed, done]) {
      expect(scrapeReducer(state, { type: 'skip', runToken: 1 })).toBe(state);
    }
  });

  test('a failed load keeps its message, and a late tick cannot bring a finished run back', () => {
    expect(failed).toMatchObject({ phase: 'error', errorMessage: 'No data' });
    expect(scrapeReducer(done, { type: 'tick', runToken: 1, elapsedMs: 10 })).toBe(done);
    expect(scrapeReducer(failed, { type: 'loaded', runToken: 1 })).toBe(failed);
    expect(run([{ type: 'pick', homeId: 'store-01' }], failed).errorMessage).toBeUndefined();
  });

  test('going back to the picker ends the run, and the next run never reuses its number', () => {
    const back = scrapeReducer(scraping, { type: 'reset' });
    expect(back).toMatchObject({ phase: 'idle', homeId: null });
    expect(scrapeReducer(back, { type: 'tick', runToken: 1, elapsedMs: TOTAL_MS })).toBe(back);
    const next = run([{ type: 'pick', homeId: 'store-02' }], back);
    expect(scrapeReducer(next, { type: 'loaded', runToken: 1 })).toBe(next);
  });
});

describe('announcementFor', () => {
  const NAME = 'Brindle & Vesper';
  const START = `Scanning 10 menus near ${NAME}`;
  const said = (state: ScrapeState) => announcementFor(state, NAME);

  test('a run says three things: the start, the halfway point, and that the report is ready', () => {
    const everyMs = Array.from({ length: TOTAL_MS + 1 }, (_, elapsedMs) =>
      said(run([{ type: 'tick', runToken: 1, elapsedMs }], scraping)),
    );
    expect(said(loading)).toBe(START);
    expect([...new Set([said(loading), ...everyMs])]).toEqual([START, '5 of 10 menus scanned', 'Report ready']);
  });

  test('halfway is when the fifth menu is complete, not when it starts', () => {
    const fifthDone = 4 * SCRAPE_TIMING.staggerMs + ROWS_PER_COMPETITOR * SCRAPE_TIMING.perRowMs;
    const at = (elapsedMs: number) => said(run([{ type: 'tick', runToken: 1, elapsedMs }], scraping));
    expect(at(fifthDone - 1)).toBe(START);
    expect(at(fifthDone)).toBe('5 of 10 menus scanned');
  });

  test('the picker and the error view say nothing here: the error has its own alert', () => {
    expect(said(IDLE_STATE)).toBe('');
    expect(said(failed)).toBe('');
  });
});

describe('scan timing', () => {
  test('ten menus of eight rows take the staggered starts, the last menu, and the scoring step', () => {
    expect(scrapeDurationMs(10, 8)).toBe(9 * 400 + 8 * 70 + 900);
    expect(scrapeDurationMs(10, 8)).toBeLessThanOrEqual(5100);
  });

  test('a menu shows no rows before its start, all rows at its end, and never loses one', () => {
    const start = 3 * SCRAPE_TIMING.staggerMs;
    const end = start + ROWS_PER_COMPETITOR * SCRAPE_TIMING.perRowMs;
    expect(rowsVisibleAt(3, 0, ROWS_PER_COMPETITOR)).toBe(0);
    expect(rowsVisibleAt(3, start, ROWS_PER_COMPETITOR)).toBe(0);
    expect(rowsVisibleAt(3, start + SCRAPE_TIMING.perRowMs, ROWS_PER_COMPETITOR)).toBe(1);
    expect(rowsVisibleAt(3, end, ROWS_PER_COMPETITOR)).toBe(ROWS_PER_COMPETITOR);
    expect(rowsVisibleAt(3, end * 10, ROWS_PER_COMPETITOR)).toBe(ROWS_PER_COMPETITOR);
    const counts = Array.from({ length: TOTAL_MS }, (_, ms) => rowsVisibleAt(3, ms, ROWS_PER_COMPETITOR));
    expect(counts.every((n, i) => i === 0 || n >= (counts[i - 1] as number))).toBe(true);
  });

  test('the menu count goes from 1 to 10 and stops there', () => {
    expect(menusStartedAt(0, COMPETITOR_COUNT)).toBe(1);
    expect(menusStartedAt(SCRAPE_TIMING.staggerMs, COMPETITOR_COUNT)).toBe(2);
    expect(menusStartedAt(TOTAL_MS, COMPETITOR_COUNT)).toBe(COMPETITOR_COUNT);
  });

  test.each(PICKABLE_IDS)('%s: the scan data has the menus and rows the timing counts on', (id) => {
    const { competitors } = buildScrapePayload(market as MarketFixture, id);
    expect(competitors).toHaveLength(COMPETITOR_COUNT);
    for (const c of competitors) {
      expect(c.sampleRows).toHaveLength(ROWS_PER_COMPETITOR);
      expect(new Set(c.sampleRows.map((row) => row.category)).size, `${c.name}: a mixed menu`).toBeGreaterThan(2);
    }
  });
});
