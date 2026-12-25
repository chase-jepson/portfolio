export const SCRAPE_TIMING = { staggerMs: 400, perRowMs: 70, scoringMs: 900 } as const;
export const COMPETITOR_COUNT = 10;
export const ROWS_PER_COMPETITOR = 8;

export type ScrapePhase = 'idle' | 'loading' | 'scraping' | 'scoring' | 'done' | 'error';

export interface ScrapeState {
  phase: ScrapePhase;
  homeId: string | null;
  runToken: number;
  elapsedMs: number;
  errorMessage?: string;
}

export type ScrapeAction =
  | { type: 'pick'; homeId: string }
  | { type: 'reset' }
  | { type: 'loaded'; runToken: number }
  | { type: 'tick'; runToken: number; elapsedMs: number }
  | { type: 'skip'; runToken: number }
  | { type: 'failed'; runToken: number; message: string };

export const IDLE_STATE: ScrapeState = { phase: 'idle', homeId: null, runToken: 0, elapsedMs: 0 };

export function scrapeDurationMs(competitorCount: number, rowsPerCompetitor: number): number {
  const { staggerMs, perRowMs, scoringMs } = SCRAPE_TIMING;
  return (competitorCount - 1) * staggerMs + rowsPerCompetitor * perRowMs + scoringMs;
}

export function rowsVisibleAt(competitorIndex: number, elapsedMs: number, rowCount: number): number {
  const sinceStart = elapsedMs - competitorIndex * SCRAPE_TIMING.staggerMs;
  return Math.min(rowCount, Math.max(0, Math.floor(sinceStart / SCRAPE_TIMING.perRowMs)));
}

export function menusStartedAt(elapsedMs: number, competitorCount: number): number {
  return Math.min(competitorCount, 1 + Math.floor(elapsedMs / SCRAPE_TIMING.staggerMs));
}

function phaseAt(elapsedMs: number): ScrapePhase {
  const totalMs = scrapeDurationMs(COMPETITOR_COUNT, ROWS_PER_COMPETITOR);
  if (elapsedMs >= totalMs) return 'done';
  return elapsedMs >= totalMs - SCRAPE_TIMING.scoringMs ? 'scoring' : 'scraping';
}

export function announcementFor({ phase, elapsedMs }: ScrapeState, storeName: string): string {
  if (phase === 'idle' || phase === 'error') return '';
  if (phase === 'done') return 'Report ready';
  const half = COMPETITOR_COUNT / 2;
  const isHalfDone = rowsVisibleAt(half - 1, elapsedMs, ROWS_PER_COMPETITOR) === ROWS_PER_COMPETITOR;
  return isHalfDone
    ? `${half} of ${COMPETITOR_COUNT} menus scanned`
    : `Scanning ${COMPETITOR_COUNT} menus near ${storeName}`;
}

export function scrapeReducer(state: ScrapeState, action: ScrapeAction): ScrapeState {
  if (action.type === 'pick') {
    return { phase: 'loading', homeId: action.homeId, runToken: state.runToken + 1, elapsedMs: 0 };
  }
  if (action.type === 'reset') return { ...IDLE_STATE, runToken: state.runToken };
  if (action.runToken !== state.runToken) return state;

  const isRunning = state.phase === 'scraping' || state.phase === 'scoring';
  switch (action.type) {
    case 'loaded':
      return state.phase === 'loading' ? { ...state, phase: 'scraping' } : state;
    case 'failed':
      return state.phase === 'loading' ? { ...state, phase: 'error', errorMessage: action.message } : state;
    case 'tick':
      return isRunning ? { ...state, phase: phaseAt(action.elapsedMs), elapsedMs: action.elapsedMs } : state;
    case 'skip':
      return isRunning ? { ...state, phase: 'done' } : state;
  }
}
