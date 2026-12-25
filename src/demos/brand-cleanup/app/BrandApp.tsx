import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'preact/hooks';
import type { Brand } from '../data/brands';
import { ALL_EXTRAS, hintFor, type Page } from '../logic/coach';
import type { Plan } from '../logic/match';
import { extrasLeft } from '../logic/owners';
import { erasedByFirstRule } from '../logic/rule';
import { isActiveJob, reducer, START, type BrandDraft, type RowAction } from '../logic/store';
import { later } from '../later';
import { Button } from '../../kit/Button';
import { Frame } from '../../kit/Frame';
import { Tabs } from '../../kit/Tabs';
import { JobToast } from './JobToast';
import { MyBrands } from './MyBrands';
import { listFrom, SHEET_START, toneOf, verify } from '../logic/verify';
import { SiteBar, type Step } from './SiteBar';
import { jobTime } from './words';

const TICK_MS = 60;
const PARTS = later(() => import('./parts'));
const NOT_LOADED = 'That part didn’t load. Press it again.';
const TOP = ['Products', 'Pricing', 'Price Tiers', 'Collections', 'Manage'].map((label) => ({ id: label, label }));
const LISTS = [{ id: 'my-brands', label: 'My Brands' }, { id: 'curated', label: 'Curated' }];

function ManageTabs({ page, onPage }: { page: Page; onPage: (page: Page) => void }) {
  const isJobs = page === 'jobs';
  return (
    <nav class="k-tabbar" aria-label="Manage">
      <div class="k-tabs k-tabs--line b-manage">
        <span class="k-tab">Categories</span>
        <span class="k-tab">Subcategories</span>
        <button type="button" class="k-tab" aria-current={isJobs ? undefined : 'page'} onClick={() => onPage('my-brands')}>Brands</button>
        <span class="k-tab">Bulk Price Update</span>
        <button type="button" class="k-tab" aria-current={isJobs ? 'page' : undefined} onClick={() => onPage('jobs')}>Reassignment Jobs</button>
      </div>
    </nav>
  );
}

type Open = { action: RowAction | 'add' | 'load'; brands: readonly Brand[] };

export function BrandApp() {
  const [state, dispatch] = useReducer(reducer, START);
  const [sheet, changeSheet] = useReducer(verify, SHEET_START);
  const [page, setPage] = useState<Page>('my-brands');
  const [isLoading, setLoading] = useState(false);
  const [open, setOpen] = useState<Open>();
  const [isFinding, setFinding] = useState(false);
  const [isComparing, setComparing] = useState(false);
  const [isFailed, setFailed] = useState(false);
  const [round, setRound] = useState(0);
  const isBusy = state.jobs.some(isActiveJob);
  const extras = extrasLeft(state.brands);
  const [brand] = open?.brands ?? [];
  const close = () => setOpen(undefined);
  const step: Step = page === 'sheet' ? 'verify' : isLoading ? 'load' : 'merge';
  const tone = toneOf(sheet);
  const isOnJobs = page === 'jobs' || page === 'first-version';
  const isPartNeeded = isFinding || isComparing || open !== undefined || page !== 'my-brands';
  const parts = PARTS.useModule(isPartNeeded, (error) => {
    console.warn(error);
    setFailed(true);
    closeAll();
    setPage('my-brands');
  });

  useEffect(() => {
    if (isPartNeeded) setFailed(false);
  }, [isPartNeeded]);
  useEffect(() => {
    const stop = () => {
      removeEventListener('pointerdown', start, true);
      removeEventListener('keydown', start, true);
    };
    const start = () => {
      stop();
      PARTS.start().catch(() => undefined);
    };
    addEventListener('pointerdown', start, true);
    addEventListener('keydown', start, true);
    return stop;
  }, []);

  useEffect(() => {
    if (!isBusy) return;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      dispatch({ type: 'tick', ms: now - last, now: jobTime(new Date()) });
      last = now;
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [isBusy]);

  const shown = useRef(page);
  useEffect(() => {
    if (shown.current !== page && page !== 'first-version') document.querySelector('.k-app__main')?.scrollTo(0, 0);
    shown.current = page;
  }, [page]);
  useEffect(() => {
    if (page === 'my-brands' && extras === ALL_EXTRAS) dispatchEvent(new Event('show-spellings'));
  }, [page]);
  const isFirst = useRef(true);
  useLayoutEffect(() => {
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }
    if (document.activeElement !== document.body) return;
    const next = page === 'sheet' ? '.v-open input:not(:checked)' : '.s-parts [aria-current]';
    (document.querySelector<HTMLElement>('.s-bar__end .s-btn--main') ?? document.querySelector<HTMLElement>(next))?.focus({ preventScroll: true });
  }, [page, sheet]);
  useEffect(() => {
    if (round > 0) dispatchEvent(new Event('show-spellings'));
  }, [round]);

  function closeAll() {
    setFinding(false);
    setComparing(false);
    close();
  }

  function togglePanel(set: (isOpen: boolean) => void, isOpen: boolean) {
    dispatch({ type: 'close-message' });
    set(isOpen);
  }

  function openList(id: Page) {
    setPage(id);
    setLoading(id === 'curated' || state.hasLoaded);
  }

  function go(to: Step) {
    closeAll();
    setLoading(to === 'load');
    setPage(to === 'verify' ? 'sheet' : to === 'load' ? 'curated' : 'my-brands');
  }

  function act(action: RowAction, brands: readonly Brand[]) {
    setOpen({ action, brands });
  }

  function save(draft: BrandDraft) {
    dispatch({ type: 'save', id: brand?.id, draft });
    close();
  }

  function runPlan(plan: Plan) {
    dispatch({ type: 'run-plan', plan });
    setFinding(false);
    setPage('jobs');
  }

  function startOver() {
    dispatch({ type: 'start-over' });
    changeSheet({ type: 'start-over' });
    setLoading(false);
    setRound(round + 1);
    setPage('my-brands');
    closeAll();
  }

  return (
    <div class="s-part">
      {parts && <parts.PartStyles />}
      <SiteBar step={step} onStep={go} hint={isFailed ? NOT_LOADED : hintFor(state, page, sheet)} onStartOver={state === START && sheet === SHEET_START ? undefined : startOver}>
        {isOnJobs && (
          <button type="button" class="s-btn" onClick={() => setPage(page === 'jobs' ? 'first-version' : 'jobs')}>
            {page === 'jobs' ? <><span class="s-wide">See my </span>first version</> : <><span class="s-wide">Back to the </span>released page</>}
          </button>
        )}
        {extras > 0 && !isBusy && page !== 'first-version' && page !== 'sheet' && (page !== 'curated' || state.hasLoaded) && (
          <button type="button" class="s-btn s-btn--main" aria-label="Group lookalikes" aria-expanded={isFinding} onClick={() => togglePanel(setFinding, !isFinding)}>
            <span class="s-wide">Group </span>lookalikes
          </button>
        )}
        {extras === 0 && !isBusy && !state.hasLoaded && (page === 'my-brands' || page === 'jobs') && (
          <button type="button" class="s-btn s-btn--main" onClick={() => go('verify')}>Go to Verify</button>
        )}
        {page === 'sheet' && tone === 'yellow' && <button type="button" class="s-btn s-btn--main" onClick={() => changeSheet({ type: 'add-logo' })}>Add the logo</button>}
        {page === 'sheet' && tone === 'green' && <button type="button" class="s-btn s-btn--main" onClick={() => go('load')}>Go to Load</button>}
        {state.hasLoaded && extras === 0 && page === 'my-brands' && erasedByFirstRule(state.brands).length > 0 && (
          <button type="button" class="s-btn s-btn--main" aria-label="See my first rule" aria-expanded={isComparing} onClick={() => togglePanel(setComparing, !isComparing)}>
            <span class="s-wide">See my </span>first rule
          </button>
        )}
      </SiteBar>
      <div class="b-stage">
        {parts && page === 'first-version' && <parts.FirstVersion jobs={state.jobs} />}
        {parts && page === 'sheet' && <parts.Sheet state={sheet} dispatch={changeSheet} />}
        {!parts && page === 'sheet' && <p class="s-wait">Opening the sheet…</p>}
        {page !== 'first-version' && page !== 'sheet' && (
          <>
            <Frame tabs={TOP} tab="Manage" rail="none" badges={['news']} label="Manage page">
              <div class="b-main">
                <ManageTabs page={page} onPage={(id) => (id === 'jobs' ? setPage(id) : openList(id))} />
                {page === 'jobs' ? (
                  <div class="k-pillbar b-pillbar--empty" />
                ) : (
                  <div class="k-pillbar">
                    <Tabs label="Brand lists" look="pill" tabs={LISTS} value={page} onChange={(id) => openList(id as Page)} panelId="brand-list" />
                    {page === 'my-brands' ? (
                      <Button onClick={() => setOpen({ action: 'add', brands: [] })}>Add Brand</Button>
                    ) : (
                      <Button look="outline" onClick={() => setOpen({ action: 'load', brands: [] })}>Load Curated Brands</Button>
                    )}
                  </div>
                )}
                <div class="b-body" id="brand-list" role={page === 'jobs' ? undefined : 'tabpanel'} aria-label={page === 'jobs' ? undefined : LISTS.find(({ id }) => id === page)!.label}>
                  {page === 'my-brands' && <MyBrands key={round} brands={state.brands} onAction={act} tooltip={parts?.Tooltip} logo={parts?.Logo} />}
                  {parts && page === 'curated' && <parts.Curated list={listFrom(sheet)} />}
                  {parts && page === 'jobs' && <parts.Jobs jobs={state.jobs} />}
                </div>
              </div>
            </Frame>
            <span class="k-help-tab b-help-tab" aria-hidden="true">Need Help?</span>
          </>
        )}
      </div>

      {parts && isFinding && <parts.Finder brands={state.brands} jobs={state.jobs} onClose={() => setFinding(false)} onRun={runPlan} />}
      {parts && isComparing && <parts.FirstRule brands={state.brands} onClose={() => setComparing(false)} />}

      {parts && (open?.action === 'add' || open?.action === 'edit') && <parts.BrandPanel brand={brand} brands={state.brands} onClose={close} onSave={save} />}
      {parts && open?.action === 'reassign' && (
        <parts.ReassignWindow
          brand={brand!}
          targets={state.brands.filter(({ id, isActive }) => isActive && id !== brand!.id)}
          onClose={close}
          onConfirm={(to) => {
            dispatch({ type: 'reassign', from: brand!.id, to });
            close();
          }}
        />
      )}
      {parts && open?.action === 'load' && (
        <parts.LoadWindow
          onClose={close}
          onConfirm={(states) => {
            dispatch({ type: 'load-curated', states, list: listFrom(sheet) });
            close();
            setPage('my-brands');
          }}
        />
      )}
      {parts && open?.action === 'delete' && (
        <parts.DeleteWindow
          brands={open.brands}
          onClose={close}
          onConfirm={() => {
            dispatch({ type: 'delete', ids: open.brands.map(({ id }) => id) });
            close();
          }}
        />
      )}
      {parts && (open?.action === 'deactivate' || open?.action === 'activate') && (
        <parts.DeactivateWindow
          activate={open.action === 'activate'}
          brands={open.brands}
          onClose={close}
          onConfirm={() => {
            dispatch({ type: 'set-active', ids: open.brands.map(({ id }) => id), isActive: open.action === 'activate' });
            close();
          }}
        />
      )}
      <JobToast message={state.message} onClose={() => dispatch({ type: 'close-message' })} onJob={() => { dispatch({ type: 'close-message' }); setPage('jobs'); }} />
    </div>
  );
}
