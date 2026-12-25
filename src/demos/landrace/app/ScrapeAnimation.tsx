import type { ReactElement } from 'react';
import { SOURCE_LABELS } from '../fixture/types';
import { formatUnitPrice } from '../report/lib/format';
import { DIMENSION_LABELS, DIMENSION_ORDER } from '../report/lib/report';
import type { ScrapePayload } from '../score/scrape-payload';
import { DemoButton, ScanLayout } from './ScanLayout';
import {
  COMPETITOR_COUNT, ROWS_PER_COMPETITOR, SCRAPE_TIMING, menusStartedAt, rowsVisibleAt, scrapeDurationMs,
} from './scrape-machine';

type Competitor = ScrapePayload['competitors'][number];

const ROW_HEIGHT_REM = 1.125;
const SCORING_STARTS_MS = scrapeDurationMs(COMPETITOR_COUNT, ROWS_PER_COMPETITOR) - SCRAPE_TIMING.scoringMs;

export interface ScrapeAnimationProps {
  storeName: string;
  scrape: ScrapePayload | null;
  elapsedMs: number;
  onSkip: () => void;
}

const padCount = (count: number, digits: number) => String(count).padStart(digits, '\u2007');

const packageSize = (weight: string) => weight.replace(/ \(.*\)$/, '');

const productsRead = (menu: Competitor, visibleRows: number) =>
  Math.round((menu.totalProducts * visibleRows) / menu.sampleRows.length);

export function ScrapeAnimation({ storeName, scrape, elapsedMs, onSkip }: ScrapeAnimationProps): ReactElement {
  const menus = (scrape?.competitors ?? []).map((menu, index) => {
    const visibleRows = rowsVisibleAt(index, elapsedMs, menu.sampleRows.length);
    return { menu, visibleRows, read: productsRead(menu, visibleRows) };
  });
  const started = menusStartedAt(elapsedMs, COMPETITOR_COUNT);
  const products = menus.reduce((sum, { read }) => sum + read, 0);
  const isScoring = elapsedMs >= SCORING_STARTS_MS;
  const status = !scrape
    ? 'Loading the menus'
    : isScoring
      ? `Scoring ${COMPETITOR_COUNT + 1} stores on ${DIMENSION_ORDER.length} dimensions`
      : `Reading menu ${started} of ${COMPETITOR_COUNT}`;
  return (
    <ScanLayout
      storeName={storeName}
      action={
        <DemoButton onClick={onSkip} testId="skip-to-report">
          Skip to report
        </DemoButton>
      }
    >
      <div className="mt-1 flex min-h-6 justify-between gap-4 text-sm leading-6 text-text-secondary">
        <p data-testid="scan-step">{status}</p>
        {isScoring ? <DimensionChecks sinceMs={elapsedMs - SCORING_STARTS_MS} /> : null}
        <p className={`shrink-0 tabular-nums ${isScoring ? 'min-[55rem]:hidden' : ''}`}>
          <span className="font-semibold text-mint">{padCount(products, 3)}</span> products read
        </p>
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-[var(--radius-pill)] bg-surface-1">
        <div
          className="h-full origin-left bg-mint"
          style={{ transform: `scaleX(${Math.min(1, elapsedMs / SCORING_STARTS_MS)})` }}
        />
      </div>
      <div
        className="mt-3 grid max-[55rem]:max-h-[25rem] max-[55rem]:flex-1 max-[55rem]:auto-rows-fr min-[55rem]:grid-cols-5 min-[55rem]:gap-3"
        data-testid="scrape-log"
      >
        {menus.map(({ menu, visibleRows, read }) => (
          <MenuTile key={menu.id} menu={menu} visibleRows={visibleRows} read={read} />
        ))}
      </div>
    </ScanLayout>
  );
}

function DimensionChecks({ sinceMs }: { sinceMs: number }): ReactElement {
  const checked = 1 + Math.floor((sinceMs * DIMENSION_ORDER.length) / SCRAPE_TIMING.scoringMs);
  return (
    <ul className="flex gap-4 text-xs leading-6 max-[55rem]:hidden">
      {DIMENSION_ORDER.map((key, index) => (
        <li key={key} className={index < checked ? 'text-mint' : 'text-text-secondary'}>
          <span aria-hidden="true">{index < checked ? '✓' : '○'}</span> {DIMENSION_LABELS[key]}
        </li>
      ))}
    </ul>
  );
}

const TILE = {
  box: 'flex max-[55rem]:min-h-6 max-[55rem]:items-center max-[55rem]:gap-3 max-[55rem]:border-t max-[55rem]:border-border min-[55rem]:h-[clamp(7.125rem,calc((100vh-15.75rem-var(--bar-height))/2),13.25rem)] min-[55rem]:flex-col min-[55rem]:rounded-[var(--radius-card)] min-[55rem]:border min-[55rem]:bg-bg-elevated min-[55rem]:p-2.5',
  name: 'text-[13px] leading-4 font-semibold max-[55rem]:w-2/5 max-[55rem]:text-xs max-[55rem]:leading-[0.8125rem]',
  meta: 'text-[11px] leading-4 text-text-secondary max-[55rem]:contents min-[55rem]:mt-0.5 min-[55rem]:flex min-[55rem]:justify-between min-[55rem]:gap-2',
  source: 'max-sm:hidden max-[55rem]:order-1',
  count: 'max-[55rem]:order-3 max-[55rem]:w-11 max-[55rem]:text-right',
  rule: 'mt-1.5 border-t border-border max-[55rem]:hidden',
  rows: 'relative flex-1 overflow-hidden max-[55rem]:order-2 max-[55rem]:h-[1.125rem] min-[55rem]:min-h-0 min-[55rem]:[mask-image:linear-gradient(transparent,black_0.625rem)]',
};

function MenuTile({
  menu,
  visibleRows,
  read,
}: {
  menu: Competitor;
  visibleRows: number;
  read: number;
}): ReactElement {
  const source = SOURCE_LABELS[menu.source];
  const isDone = visibleRows === menu.sampleRows.length;
  const isReading = visibleRows > 0 && !isDone;
  return (
    <div
      role="group"
      aria-label={`${menu.name} · ${source} · ${menu.totalProducts} products`}
      data-testid="scrape-menu"
      className={`${TILE.box} ${isReading ? 'min-[55rem]:border-mint' : 'min-[55rem]:border-border-active'}`}
    >
      <p
        className={`${TILE.name} ${isReading ? 'max-[55rem]:text-mint' : ''} ${visibleRows > 0 ? 'text-text-primary' : 'text-text-secondary'}`}
      >
        {menu.name}
      </p>
      <p className={TILE.meta}>
        <span className={TILE.source}>{source}</span>
        {visibleRows > 0 ? (
          <span key="read" className={`${TILE.count} tabular-nums ${isDone ? 'text-mint' : ''}`}>
            {padCount(read, 2)}
            <span aria-hidden="true" className={isDone ? '' : 'invisible'}>
              {' '}
              ✓
            </span>
          </span>
        ) : (
          <span key="waiting" className={TILE.count}>
            waiting
          </span>
        )}
      </p>
      <div className={TILE.rule} />
      <div className={TILE.rows}>
        <ul
          className="absolute inset-x-0 top-full transition-transform duration-100 ease-linear"
          style={{ transform: `translateY(-${visibleRows * ROW_HEIGHT_REM}rem)` }}
        >
          {menu.sampleRows.slice(0, visibleRows).map((row, index) => (
            <li
              key={index}
              data-scrape-row
              className="flex h-[1.125rem] justify-between gap-2 text-[11px] leading-[1.125rem] text-text-secondary"
            >
              <span className="flex-1 truncate">{row.name}</span>
              {row.weight ? <span className="shrink-0">{packageSize(row.weight)}</span> : null}
              {row.price === null ? (
                <span className="shrink-0">no price</span>
              ) : (
                <span className="shrink-0 text-text-primary tabular-nums">{formatUnitPrice(row.price)}</span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
