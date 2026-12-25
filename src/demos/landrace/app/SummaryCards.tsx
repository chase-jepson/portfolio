import type { ReactElement, ReactNode } from 'react';
import { ScoreGauge } from '../report/components/ScoreGauge';
import { byDistance, competitorsOf, dimensionGaps, hasJudgedPrices } from '../report/lib/derive';
import {
  DIMENSION_ORDER, dimLabel, formatScore, type HeadlineInsight, type LeaderboardRow, type ReportPayload,
} from '../report/lib/report';
import { FRESHNESS_NOTE } from '../score/constants';
import { EVIDENCE_LABELS, formatEvidence } from '../score/evidence';
import { plain } from '../score/numbers';
import { CardCarousel } from './CardCarousel';
import { CardText, CardTitle, Eyebrow, StoreTitle } from './PhoneCard';
import { CompareBars, RankChart } from './card-charts';

export function SummaryCards({ report }: { report: ReportPayload }): ReactElement {
  const [rank, best, worst] = report.headline_insights ?? [];
  const gaps = dimensionGaps(report.dimensions);
  const cards: [string, ReactNode][] = [
    ['stand', <StandCard report={report} />],
    ['rank', rank ? <RankCard insight={rank} rows={report.leaderboard} /> : null],
    ['best', best ? <DimensionCard eyebrow="What stands out" insight={best} report={report} dimension={gaps[0]?.key} /> : null],
    ['worst', worst ? <DimensionCard eyebrow="What needs work" insight={worst} report={report} dimension={gaps.at(-1)?.key} /> : null],
    ['fix', <FixCard report={report} />],
    ['rival', <RivalCard report={report} />],
  ];
  return <CardCarousel cards={cards.filter(([, content]) => content !== null)} />;
}

function FreshnessNote({ about }: { about: string }): ReactElement | null {
  if (!/fresh|stale/i.test(about)) return null;
  return <p className="mt-1 text-[13px] leading-4 text-balance text-text-secondary min-[20rem]:mt-2">{FRESHNESS_NOTE}</p>;
}

function StandCard({ report }: { report: ReportPayload }): ReactElement {
  const competitors = competitorsOf(report.leaderboard);
  return (
    <>
      <Eyebrow>Where you stand</Eyebrow>
      <StoreTitle>{report.home_store.name}</StoreTitle>
      <p className="mt-3 flex items-baseline gap-2 text-lg leading-7 text-text-primary">
        <span>Rank</span> <span className="card-rank text-5xl leading-none min-[20rem]:text-6xl font-semibold tabular-nums">{report.rank}</span>{' '}
        <span>of {report.leaderboard.length}</span>
      </p>
      <div className="mt-1">
        <CardText>We compared your online menu with the {competitors.length} nearest ones.</CardText>
      </div>
      <div className="card-foot flex flex-col gap-1">
        <p className="text-sm leading-6 text-text-secondary">Your menu score, out of 100</p>
        <ScoreGauge
          score={report.overall_score}
          cohortMedian={report.cohort_median}
          topPerformerScore={Math.max(...competitors.map((row) => row.overall_score ?? 0))}
          size="card"
        />
      </div>
    </>
  );
}

function RankCard({ insight, rows }: { insight: HeadlineInsight; rows: LeaderboardRow[] }): ReactElement {
  return (
    <>
      <Eyebrow>Against your neighbors</Eyebrow>
      <CardTitle>{insight.headline}</CardTitle>
      <div className="mt-2">
        <CardText>{insight.detail}</CardText>
      </div>
      <div className="card-chart flex flex-col">
        <RankChart rows={rows} />
        <p className="mt-2 text-[13px] leading-5 text-text-secondary">Each bar is one store&apos;s score, best first.</p>
      </div>
    </>
  );
}

function DimensionCard({
  eyebrow,
  insight,
  report,
  dimension,
}: {
  eyebrow: string;
  insight: HeadlineInsight;
  report: ReportPayload;
  dimension: string | undefined;
}): ReactElement {
  const result = report.dimensions.find(({ key }) => key === dimension);
  const mine = result?.home_score ?? 0;
  const nearby = result?.cohort_median ?? 0;
  const tones = { positive: 'text-mint', negative: 'text-warning', neutral: undefined };
  return (
    <>
      <Eyebrow tone={tones[insight.tone]}>{eyebrow}</Eyebrow>
      <CardTitle>{insight.headline}</CardTitle>
      <div className="mt-2">
        <CardText>{insight.detail}</CardText>
      </div>
      <FreshnessNote about={insight.headline} />
      <div className="card-foot flex flex-col gap-4">
        <CompareBars
          rows={[
            { label: 'You', value: mine, text: plain(mine), isYou: true },
            { label: 'Nearby median', value: nearby, text: plain(nearby) },
          ]}
        />
        <dl className="text-sm leading-5">
          {Object.entries(result?.evidence ?? {}).map(([key, value]) => (
            <div key={key} className="flex justify-between gap-4 border-t border-border-active py-2 last:pb-0">
              <dt className="text-text-secondary">{EVIDENCE_LABELS[key]}</dt>
              <dd className="text-text-primary tabular-nums">{formatEvidence(key, Number(value))}</dd>
            </div>
          ))}
        </dl>
      </div>
    </>
  );
}

function FixCard({ report }: { report: ReportPayload }): ReactElement | null {
  const top = report.improvements[0];
  if (!top) return null;
  return (
    <>
      <Eyebrow>What to fix first</Eyebrow>
      <CardTitle>{top.title ?? ''}</CardTitle>
      <p className="mt-3 text-sm leading-6 text-text-secondary">
        <span className="mr-2 inline-block rounded-[var(--radius-pill)] bg-mint-soft px-2.5 font-semibold text-mint">
          {top.impact_label}
        </span>{' '}
        estimated
      </p>
      <FreshnessNote about={`${top.title} ${top.action}`} />
      <div className="mt-4 flex flex-col gap-3 border-t border-border-active pt-4">
        <CardText>
          <strong className="font-semibold text-text-primary">What we found.</strong> {top.observation}
        </CardText>
        <CardText>
          <strong className="font-semibold text-text-primary">What to do.</strong> {top.action}
        </CardText>
      </div>
    </>
  );
}

function RivalCard({ report }: { report: ReportPayload }): ReactElement | null {
  const rival = byDistance(competitorsOf(report.leaderboard))[0];
  const home = report.leaderboard.find((row) => row.is_home);
  if (!rival || !home) return null;
  const isPricingFair = hasJudgedPrices(rival) && hasJudgedPrices(home);
  const judged = DIMENSION_ORDER.filter((key) => key !== 'menu_prices' || isPricingFair);
  const higher = judged.filter((key) => (rival.dimensions?.[key] ?? 0) > (home.dimensions?.[key] ?? 0));
  const names = new Intl.ListFormat('en-US').format(higher.map((key) => dimLabel(key).toLowerCase()));
  const rivalScore = rival.overall_score ?? 0;
  return (
    <>
      <Eyebrow>Your nearest rival</Eyebrow>
      <CardTitle>{rival.name}</CardTitle>
      <div className="mt-2">
        <CardText>
          {(rival.miles ?? 0).toFixed(1)} miles away. The closest store is often the one shoppers compare you with.
        </CardText>
      </div>
      <div className="card-foot flex flex-col gap-4">
        <CompareBars
          rows={[
            { label: 'You', value: report.overall_score, text: formatScore(report.overall_score), isYou: true },
            { label: 'Your rival', value: rivalScore, text: formatScore(rivalScore) },
          ]}
        />
        <div className="border-t border-border-active pt-3">
          <CardText>
            {higher.length === 0
              ? `They score higher on none of the ${judged.length} dimensions.`
              : `They score higher on ${higher.length} of ${judged.length} dimensions: ${names}.`}
            {isPricingFair ? null : ' Pricing is left out: too few SKUs to compare.'}
          </CardText>
          <FreshnessNote about={names} />
        </div>
      </div>
    </>
  );
}
