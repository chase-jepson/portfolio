import { Fragment, useMemo, useState, type ReactElement } from 'react';
import { formatScore, rankLabel, type HomeSummary, type LeaderboardRow } from '../lib/report';
import { CompetitorDetail } from './CompetitorDetail';

type SortKey = 'rank' | 'name' | 'miles' | 'overall_score' | 'product_count';
type SortDir = 'asc' | 'desc';
type TradeAreaType = NonNullable<LeaderboardRow['trade_area_type']>;

const COLUMNS: ReadonlyArray<{ key: SortKey; label: string; firstDir: SortDir }> = [
  { key: 'rank', label: 'Rank', firstDir: 'asc' },
  { key: 'name', label: 'Dispensary', firstDir: 'asc' },
  { key: 'miles', label: 'Miles', firstDir: 'asc' },
  { key: 'overall_score', label: 'Score', firstDir: 'desc' },
  { key: 'product_count', label: 'SKUs', firstDir: 'desc' },
];
const COLUMN_COUNT = COLUMNS.length + 2;
const BRANDS_SHOWN = 3;

const TRADE_AREA_LABELS: Record<TradeAreaType, string> = {
  urban: 'Urban',
  suburban_arterial: 'Suburban arterial',
  corridor: 'Corridor',
  tourism: 'Tourism',
};

const HEADER_CELL = 'bg-bg-base pb-2 pt-3 pr-4 first:pl-2';
const TAG = 'inline-block rounded-[var(--radius-pill)] border px-2 py-0.5 text-[11px] leading-4';

export interface LeaderboardTableProps {
  rows: LeaderboardRow[];
  homeSummary?: HomeSummary;
}

function compareRows(a: LeaderboardRow, b: LeaderboardRow, key: SortKey): number {
  if (key === 'name') return a.name.localeCompare(b.name);
  return (a[key] ?? 0) - (b[key] ?? 0);
}

export function LeaderboardTable({ rows, homeSummary }: LeaderboardTableProps): ReactElement {
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir }>({ key: 'rank', dir: 'asc' });
  const [expanded, setExpanded] = useState<string | null>(null);

  const sorted = useMemo(() => {
    const sign = sort.dir === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => sign * compareRows(a, b, sort.key));
  }, [rows, sort]);

  function toggleSort(key: SortKey, firstDir: SortDir): void {
    setSort((prev) =>
      prev.key === key ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: firstDir },
    );
  }

  return (
    <div className="relative isolate max-md:overflow-x-auto md:overflow-x-clip">
      <table className="w-full min-w-[44rem] text-sm leading-6 text-text-primary">
        <caption className="sr-only">Your store and the nearby stores, with rank, score, and menu size</caption>
        <thead className="z-1 bg-bg-base md:sticky md:top-[var(--report-tabbar-height)]">
          <tr className="text-left text-xs leading-5 text-text-secondary">
            {COLUMNS.map(({ key, label, firstDir }) => (
              <SortHeader
                key={key}
                sortKey={key}
                label={label}
                dir={sort.key === key ? sort.dir : null}
                onSort={() => toggleSort(key, firstDir)}
              />
            ))}
            <th scope="col" className={`${HEADER_CELL} font-medium`}>
              Top brands
            </th>
            <th scope="col" className={HEADER_CELL}>
              <span className="sr-only">Details</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => {
            const rowId = row.dispensary_id ?? row.name;
            const isExpanded = expanded === rowId;
            const toggle = () => setExpanded(isExpanded ? null : rowId);
            return (
              <Fragment key={rowId}>
                <StoreRow row={row} rowId={rowId} isExpanded={isExpanded} onToggle={toggle} />
                {isExpanded ? (
                  <tr className="border-t border-border bg-bg-elevated/30">
                    <td colSpan={COLUMN_COUNT} id={`detail-${rowId}`} className="px-4 py-4">
                      <CompetitorDetail row={row} homeSummary={homeSummary} />
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function SortHeader({
  sortKey,
  label,
  dir,
  onSort,
}: {
  sortKey: SortKey;
  label: string;
  dir: SortDir | null;
  onSort: () => void;
}): ReactElement {
  const ariaSort = dir === null ? 'none' : dir === 'asc' ? 'ascending' : 'descending';
  const arrow = dir === null ? '↕' : dir === 'asc' ? '↑' : '↓';
  return (
    <th scope="col" aria-sort={ariaSort} className={HEADER_CELL}>
      <button
        type="button"
        onClick={onSort}
        className={`inline-flex min-h-6 cursor-pointer items-center gap-1 font-medium max-sm:min-h-11 ${dir ? 'text-text-primary' : 'text-text-secondary'}`}
        data-testid={`sort-${sortKey}`}
      >
        {label}
        <span aria-hidden="true" className={dir ? 'text-mint' : 'text-text-secondary/70'}>
          {arrow}
        </span>
      </button>
    </th>
  );
}

function StoreRow({
  row,
  rowId,
  isExpanded,
  onToggle,
}: {
  row: LeaderboardRow;
  rowId: string;
  isExpanded: boolean;
  onToggle: () => void;
}): ReactElement {
  const isHome = row.is_home === true;
  const rank = row.rank ?? 0;
  const rowTone = isHome ? 'bg-mint-dim' : 'cursor-pointer hover:bg-bg-elevated/40';
  return (
    <tr
      className={`border-t border-border align-top ${rowTone}`}
      data-testid={isHome ? 'leaderboard-row-home' : undefined}
      data-rank={rank}
      onClick={isHome ? undefined : onToggle}
    >
      <td
        className={`py-3 pr-4 pl-2 font-mono text-text-secondary ${rank === 1 ? 'shadow-[inset_2px_0_0_var(--mint)]' : ''}`}
      >
        {rankLabel(rank)}
      </td>
      <th scope="row" className="py-3 pr-4 text-left font-normal">
        <StoreName row={row} rowId={rowId} />
      </th>
      <td className="py-3 pr-4 text-text-secondary tabular-nums">
        {isHome ? '-' : (row.miles ?? 0).toFixed(1)}
      </td>
      <td className="py-3 pr-4">
        <ScoreBadge score={row.overall_score ?? 0} />
      </td>
      <td className="py-3 pr-4 tabular-nums">{row.product_count ?? 0}</td>
      <td className="py-3 pr-4">
        <div className="flex max-w-[18rem] flex-wrap items-center gap-1">
          {(row.top_brands ?? []).slice(0, BRANDS_SHOWN).map((tb) => (
            <span
              key={tb.brand}
              className="rounded-[var(--radius-pill)] border border-border bg-bg-elevated px-2 py-0.5 text-xs leading-5 text-text-secondary"
            >
              {tb.brand}
            </span>
          ))}
        </div>
      </td>
      <td className="py-2 pr-2 text-right">
        {isHome ? null : (
          <button
            type="button"
            aria-expanded={isExpanded}
            aria-controls={isExpanded ? `detail-${rowId}` : undefined}
            aria-label={`Compare your menu with ${row.name}`}
            onClick={(event) => {
              event.stopPropagation();
              onToggle();
            }}
            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-[var(--radius-input)] text-base text-text-secondary hover:text-text-primary max-sm:size-11"
            data-testid={`expand-${rowId}`}
          >
            <svg
              viewBox="0 0 16 16"
              aria-hidden="true"
              className={`size-4 fill-none stroke-current stroke-2 ${isExpanded ? 'rotate-90' : ''}`}
            >
              <path d="M6 3l5 5-5 5" />
            </svg>
          </button>
        )}
      </td>
    </tr>
  );
}

function StoreName({ row, rowId }: { row: LeaderboardRow; rowId: string }): ReactElement {
  const isIndependent = row.chain_affiliation === 'independent';
  return (
    <>
      <div>
        {row.is_home ? (
          <span
            aria-hidden="true"
            data-testid="home-dot"
            className="mr-2 inline-block size-2 rounded-[var(--radius-pill)] bg-mint align-middle"
          />
        ) : null}
        <span className="font-medium">{row.name}</span>
        {row.is_home ? (
          <span className="ml-2 inline-block rounded-[var(--radius-pill)] bg-mint-soft px-2 py-0.5 text-[11px] leading-4 font-semibold text-mint">
            Your store
          </span>
        ) : null}
      </div>
      <div className="mt-0.5 text-xs leading-5 text-text-secondary">
        {row.city}, {row.state}
      </div>
      <div className="mt-1 flex flex-wrap gap-1">
        {row.chain_affiliation_label ? (
          <span
            className={`${TAG} ${isIndependent ? 'border-border bg-bg-elevated text-text-secondary' : 'border-mint-glow bg-mint-soft text-mint'}`}
            data-testid={`chain-${rowId}`}
          >
            {row.chain_affiliation_label}
          </span>
        ) : null}
        {row.trade_area_type ? (
          <span
            className={`${TAG} border-border bg-bg-elevated text-text-secondary`}
            data-testid={`trade-area-${rowId}`}
          >
            {TRADE_AREA_LABELS[row.trade_area_type]}
          </span>
        ) : null}
      </div>
    </>
  );
}

const STRONG_SCORE = 70;
const GOOD_SCORE = 60;
const FAIR_SCORE = 45;

function badgeTone(score: number): string {
  if (score >= STRONG_SCORE) return 'border-mint bg-mint text-bg-base';
  if (score >= GOOD_SCORE) return 'border-mint-glow bg-mint-soft text-mint';
  if (score >= FAIR_SCORE) return 'border-border bg-bg-elevated text-text-primary';
  return 'border-warning/40 bg-bg-elevated text-text-secondary';
}

function ScoreBadge({ score }: { score: number }): ReactElement {
  const rounded = Math.round(score);
  return (
    <span
      className={`inline-block rounded-[var(--radius-pill)] border px-2 py-0.5 font-medium tabular-nums ${badgeTone(rounded)}`}
    >
      {formatScore(rounded)}
    </span>
  );
}
