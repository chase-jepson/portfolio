import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { LoadErrorNotice } from './LoadErrorNotice';
import { PhoneNote } from './PhoneNote';
import { PhonePicker } from './PhonePicker';
import { PHONE_SCAN_MS, ScanCard, ScanProgress } from './PhoneScan';
import { DemoButton } from './ScanLayout';
import { SummaryCards } from './SummaryCards';
import { SHORT_DISCLAIMER } from './copy';
import { loadDemoData, type DemoData } from './load';
import type { StoreCard } from './store-cards';
import { hasFocusInside, prefersReducedMotion, stepTop } from './visitor';

type View =
  | { phase: 'picker' }
  | { phase: 'loading' | 'error'; store: StoreCard }
  | { phase: 'scanning' | 'cards'; store: StoreCard; data: DemoData };

function announcementFor(view: View): string {
  if (view.phase === 'picker' || view.phase === 'error') return '';
  return view.phase === 'cards' ? 'Summary ready' : `Scanning 10 menus near ${view.store.name}`;
}

export function PhoneDemo({ stores }: { stores: readonly StoreCard[] }): ReactElement {
  const [view, setView] = useState<View>({ phase: 'picker' });
  const root = useRef<HTMLElement>(null);
  const isFirstView = useRef(true);
  const hadFocus = useRef(false);

  function show(next: View): void {
    hadFocus.current = hasFocusInside(root.current);
    setView(next);
  }

  function pick(id: string): void {
    const store = stores.find((s) => s.id === id);
    if (store) show({ phase: 'loading', store });
  }

  useEffect(() => {
    if (root.current) root.current.dataset.ready = 'true';
  }, []);

  useEffect(() => {
    if (view.phase === 'loading') {
      const { store } = view;
      const controller = new AbortController();
      const { signal } = controller;
      loadDemoData(store.id, signal).then(
        (data) => {
          if (!signal.aborted) show({ phase: prefersReducedMotion() ? 'cards' : 'scanning', store, data });
        },
        () => {
          if (!signal.aborted) show({ phase: 'error', store });
        },
      );
      return () => controller.abort();
    }
    if (view.phase === 'scanning') {
      const timer = setTimeout(() => show({ ...view, phase: 'cards' }), PHONE_SCAN_MS);
      return () => clearTimeout(timer);
    }
  }, [view]);

  useLayoutEffect(() => {
    if (isFirstView.current) {
      isFirstView.current = false;
      return;
    }
    if (!root.current) return;
    window.scrollTo({ top: view.phase === 'picker' ? 0 : stepTop(root.current), behavior: 'instant' });
    if (hadFocus.current) root.current.querySelector('h1')?.focus({ preventScroll: true });
  }, [view.phase]);

  return (
    <main ref={root} className="mx-auto flex min-h-[calc(100dvh-var(--bar-in-scan))] max-w-xl scroll-mt-(--bar-in-scan) flex-col">
      <p role="status" className="sr-only" data-testid="announcer">
        {announcementFor(view)}
      </p>
      {view.phase === 'picker' ? (
        <PhonePicker stores={stores} onPick={pick} />
      ) : (
        <TopBar onChangeStore={() => show({ phase: 'picker' })} />
      )}
      {view.phase === 'loading' || view.phase === 'scanning' ? (
        <ScanCard storeName={view.store.name}>
          <ScanProgress scrape={view.phase === 'scanning' ? view.data.scrape : null} />
        </ScanCard>
      ) : null}
      {view.phase === 'error' ? (
        <ScanCard storeName={view.store.name}>
          <LoadErrorNotice onRetry={() => pick(view.store.id)} />
        </ScanCard>
      ) : null}
      {view.phase === 'cards' ? <SummaryCards report={view.data.report} /> : null}
      {view.phase === 'cards' ? null : (
        <div className="sticky bottom-0">
          <PhoneNote />
        </div>
      )}
    </main>
  );
}

function TopBar({ onChangeStore }: { onChangeStore: () => void }): ReactElement {
  return (
    <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-1.5">
      <p className="text-xs leading-4 text-balance text-text-secondary">{SHORT_DISCLAIMER}</p>
      <DemoButton onClick={onChangeStore} testId="change-store">
        Change store
      </DemoButton>
    </header>
  );
}
