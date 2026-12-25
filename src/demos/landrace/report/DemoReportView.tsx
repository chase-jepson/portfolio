import { useLayoutEffect, useRef, type ReactElement, type Ref } from 'react';
import { DimensionTab } from './DimensionTab';
import { KeyStats, StageAwareCaveat, Verdict, stageCaveatReasons } from './HeaderParts';
import { ImprovementsTab } from './ImprovementsTab';
import { DEMO_TABS, ReportTabs, panelElementId, tabElementId, type DemoTabId } from './ReportTabs';
import { SummaryTab } from './SummaryTab';
import { LeaderboardTable } from './components/LeaderboardTable';
import { ScoreGauge } from './components/ScoreGauge';
import { TopThreeCompare } from './components/TopThreeCompare';
import { computeCohortMakeup, formatCohortMakeup } from './lib/cohort-makeup';
import { competitorsOf } from './lib/derive';
import type { DimensionKey, ReportPayload } from './lib/report';

const ID_PREFIX = 'report';

const TAB_DIMENSIONS: Partial<Record<DemoTabId, DimensionKey>> = {
  pricing: 'menu_prices',
  descriptions: 'descriptions_and_photos',
  freshness: 'menu_freshness',
};

export interface DemoReportViewProps {
  report: ReportPayload;
  activeTab: DemoTabId;
  onSelectTab: (id: DemoTabId) => void;
  headingRef?: Ref<HTMLHeadingElement>;
}

export function DemoReportView({
  report,
  activeTab,
  onSelectTab,
  headingRef,
}: DemoReportViewProps): ReactElement {
  const tabsTop = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const shownTab = useRef(activeTab);
  const isPanelFocusDue = useRef(false);

  useLayoutEffect(() => {
    if (shownTab.current === activeTab) return;
    shownTab.current = activeTab;
    const top = tabsTop.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) window.scrollBy({ top, behavior: 'instant' });
    if (isPanelFocusDue.current) panel.current?.focus({ preventScroll: true });
    isPanelFocusDue.current = false;
  }, [activeTab]);

  const openActionPlan = () => {
    isPanelFocusDue.current = true;
    onSelectTab('improvements');
  };

  const competitors = competitorsOf(report.leaderboard);
  const storeCount = report.leaderboard.length;
  const dimensionKey = TAB_DIMENSIONS[activeTab];
  return (
    <div
      className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6"
      data-testid="paid-report-view"
    >
      <header className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-xs uppercase tracking-wide text-text-secondary">Competitive analysis</p>
          <h1 ref={headingRef} tabIndex={-1} className="text-2xl leading-8 font-semibold text-text-primary">
            {report.home_store.name}
          </h1>
          <p className="text-sm leading-6 text-text-secondary">
            How your online menu compares with the {competitors.length} nearest dispensaries, on the same details
            shoppers see.
          </p>
          <p className="text-xs leading-5 text-text-secondary" data-testid="cohort-makeup">
            {formatCohortMakeup(computeCohortMakeup(competitors, report.home_store.state))}
          </p>
        </div>
        <Verdict report={report} storeCount={storeCount} />
        <StageAwareCaveat reasons={stageCaveatReasons(report, storeCount)} />
        <ScoreGauge
          score={report.overall_score}
          cohortMedian={report.cohort_median}
          topPerformerScore={Math.max(...competitors.map((row) => row.overall_score ?? 0))}
          size="display"
        />
        <KeyStats report={report} storeCount={storeCount} />
      </header>

      <div className="flex flex-col gap-6">
        <div ref={tabsTop} />
        <div
          className="sticky top-0 z-[var(--z-sticky)] -mx-4 -mt-6 h-[var(--report-tabbar-height)] border-b border-border bg-bg-base/95 px-3 backdrop-blur sm:-mx-6 sm:px-5"
          data-testid="sticky-tabbar"
        >
          <ReportTabs tabs={DEMO_TABS} active={activeTab} onSelect={onSelectTab} idPrefix={ID_PREFIX} />
        </div>
        <div
          ref={panel}
          role="tabpanel"
          id={panelElementId(ID_PREFIX)}
          aria-labelledby={tabElementId(ID_PREFIX, activeTab)}
          tabIndex={0}
        >
          {activeTab === 'summary' ? (
            <SummaryTab report={report} storeCount={storeCount} onOpenActionPlan={openActionPlan} />
          ) : null}
          {activeTab === 'leaderboard' ? (
            <div className="flex flex-col gap-6">
              <TopThreeCompare leaderboard={report.leaderboard} />
              <LeaderboardTable rows={report.leaderboard} homeSummary={report.home_summary} />
            </div>
          ) : null}
          {dimensionKey ? (
            <DimensionTab report={report} dimensionKey={dimensionKey} onOpenActionPlan={openActionPlan} />
          ) : null}
          {activeTab === 'improvements' ? <ImprovementsTab report={report} /> : null}
        </div>
      </div>
    </div>
  );
}
