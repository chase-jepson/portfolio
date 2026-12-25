import { useEffect, useLayoutEffect, useReducer, useRef, useState, type ReactElement } from 'react';
import { DemoReportView } from '../report/DemoReportView';
import type { DemoTabId } from '../report/ReportTabs';
import type { ScrapePayload } from '../score/scrape-payload';
import { DispensaryPicker } from './DispensaryPicker';
import { LoadErrorNotice } from './LoadErrorNotice';
import { DemoButton, ScanLayout } from './ScanLayout';
import { ScrapeAnimation } from './ScrapeAnimation';
import { LOAD_ERROR, SHORT_DISCLAIMER } from './copy';
import { loadDemoData, type DemoData } from './load';
import { IDLE_STATE, announcementFor, scrapeReducer, type ScrapeAction } from './scrape-machine';
import type { StoreCard } from './store-cards';
import { hasFocusInside, prefersReducedMotion, stepTop } from './visitor';

export function LandraceDemo({ stores }: { stores: readonly StoreCard[] }): ReactElement {
  const [state, dispatch] = useReducer(scrapeReducer, IDLE_STATE);
  const [data, setData] = useState<(DemoData & { runToken: number }) | null>(null);
  const [activeTab, setActiveTab] = useState<DemoTabId>('summary');
  const root = useRef<HTMLElement>(null);
  const pickerHeading = useRef<HTMLHeadingElement>(null);
  const reportHeading = useRef<HTMLHeadingElement>(null);
  const hadFocus = useRef(false);
  const isSkipDue = useRef(false);

  const { phase, homeId, runToken, elapsedMs } = state;
  const isRunning = phase === 'scraping' || phase === 'scoring';
  const storeName = stores.find((store) => store.id === homeId)?.name ?? '';
  const current = data?.runToken === runToken ? data : null;

  function send(action: ScrapeAction): void {
    hadFocus.current = hasFocusInside(root.current);
    dispatch(action);
  }

  function pick(id: string): void {
    isSkipDue.current = false;
    setActiveTab('summary');
    send({ type: 'pick', homeId: id });
  }

  function skip(): void {
    isSkipDue.current = true;
    send({ type: 'skip', runToken });
  }

  useEffect(() => {
    if (root.current) root.current.dataset.ready = 'true';
  }, []);

  useEffect(() => {
    if (phase !== 'loading' || homeId === null) return;
    const controller = new AbortController();
    loadDemoData(homeId, controller.signal).then(
      (loaded) => {
        setData({ ...loaded, runToken });
        send({ type: 'loaded', runToken });
        if (isSkipDue.current || prefersReducedMotion()) send({ type: 'skip', runToken });
      },
      () => send({ type: 'failed', runToken, message: LOAD_ERROR }),
    );
    return () => controller.abort();
  }, [phase, homeId, runToken]);

  useEffect(() => {
    if (!isRunning) return;
    const startedAt = performance.now();
    const onFrame = (now: number) => {
      send({ type: 'tick', runToken, elapsedMs: Math.max(0, now - startedAt) });
      frame = requestAnimationFrame(onFrame);
    };
    let frame = requestAnimationFrame(onFrame);
    return () => cancelAnimationFrame(frame);
  }, [isRunning, runToken]);

  useLayoutEffect(() => {
    if (runToken === 0 || isRunning || !root.current) return;
    window.scrollTo({ top: phase === 'idle' ? 0 : stepTop(root.current), behavior: 'instant' });
    if (!hadFocus.current) return;
    const targets: Partial<Record<typeof phase, HTMLElement | null | undefined>> = {
      idle: pickerHeading.current,
      loading: root.current?.querySelector<HTMLElement>('[aria-pressed="true"]'),
      error: root.current?.querySelector<HTMLElement>('[data-testid="try-again"]'),
      done: reportHeading.current,
    };
    targets[phase]?.focus({ preventScroll: true });
  }, [phase, runToken]);

  return (
    <main ref={root} className="scroll-mt-(--bar-in-scan)">
      <p role="status" className="sr-only" data-testid="announcer">
        {announcementFor(state, storeName)}
      </p>
      {phase === 'done' && current ? (
        <SummaryBar scrape={current.scrape} onReset={() => send({ type: 'reset' })} />
      ) : (
        <DispensaryPicker stores={stores} pickedId={homeId} onPick={pick} headingRef={pickerHeading} />
      )}
      {phase === 'loading' || isRunning ? (
        <ScrapeAnimation
          storeName={storeName}
          scrape={current?.scrape ?? null}
          elapsedMs={elapsedMs}
          onSkip={skip}
        />
      ) : null}
      {phase === 'error' && homeId !== null ? (
        <ScanLayout storeName={storeName}>
          <LoadErrorNotice message={state.errorMessage} onRetry={() => pick(homeId)} />
        </ScanLayout>
      ) : null}
      {phase === 'done' && current ? (
        <DemoReportView
          report={current.report}
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          headingRef={reportHeading}
        />
      ) : null}
    </main>
  );
}

function SummaryBar({ scrape, onReset }: { scrape: ScrapePayload; onReset: () => void }): ReactElement {
  const products = scrape.competitors.reduce((sum, menu) => sum + menu.totalProducts, 0);
  return (
    <div className="border-b border-border">
      <div className="mx-auto flex min-h-[calc(4.5rem-1px)] max-w-6xl items-center justify-between gap-4 px-4 py-1 sm:px-6">
        <div>
          <p className="text-sm leading-5 text-text-primary">
            <span aria-hidden="true" className="text-mint">
              ✓{' '}
            </span>
            <span data-testid="scrape-summary">
              Read {scrape.competitors.length} menus near {scrape.homeName}{'\u00a0'}· {products} products
            </span>
          </p>
          <p className="text-xs leading-5 text-text-secondary">{SHORT_DISCLAIMER}</p>
        </div>
        <DemoButton onClick={onReset} testId="pick-another">
          Pick another dispensary
        </DemoButton>
      </div>
    </div>
  );
}
