import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Button } from '../kit/Button';
import type { StoreChoice } from '../migration-wizard/StorePicker';
import { NextButton, Wizard } from '../migration-wizard/Wizard';
import sampleText from './data/sample-distributors.csv?raw';
import { changesNothing, contrastOf, editableStore, guideFor, replacedEdits, warningsOf, type GuideAction } from './guide';
import { COLUMNS } from './logic/columns';
import { confirmLines } from './logic/confirm';
import { loadCsv, loadFile, type LoadedFile } from './logic/load-file';
import { RESULTS_FILE, resultsCsv } from './logic/results';
import { reviewRows, setCell, type Problem } from './logic/review';
import { approve, isOver, renew, staleStores, type Run, type Step } from './logic/run';
import { clearSaved, loadSaved, save } from './logic/saved';
import { ORGANIZATION, TODAY, addTerm, editDistributor, findByName, freshStores } from './logic/stores';
import type { Row, Store } from './logic/types';
import { FIX_MS, PLAN_CHECK_MS, READ_MS, pause } from './pace';
import { SAMPLE_NAME, SOMEONES_EDIT, fixesLeft } from './sample';
import type { CellPlace, CellProps } from './ui/cell-control';
import { download } from './ui/download';
import { GuideBar } from './ui/GuideBar';
import type { Tile } from './ui/ReviewStep';
import { SetupStep, type FileState } from './ui/SetupStep';
import { showCell, showEdge } from './ui/show';
import { useIsPhone } from './ui/use-is-phone';
import { useCountUp } from './use-count-up';
import { useImporter } from './use-importer';
import { useLater } from './use-later';

const STEPS = ['Setup', 'Review', 'Import'];
const NUMBER = { setup: 1, review: 2, import: 3 };
const NO_FILE: FileState = { isReading: false, isExampleRemoved: false, problems: [] };
type Page = keyof typeof NUMBER;

function setupReason(hasStore: boolean, hasRows: boolean, isReading: boolean): string | undefined {
  if (isReading) return 'Reading distributor file…';
  if (hasStore && hasRows) return undefined;
  if (hasStore) return 'Upload a distributor file to continue';
  return hasRows ? 'Choose a store to continue' : 'Choose a store and upload a distributor file to continue';
}

const FOCUS_AFTER: Partial<Record<GuideAction, string>> = { 'set-up': '.wz-foot > :last-child .k-btn:not(.is-off)', fix: '.dm-tools .k-btn' };
const FOCUS_NEXT = ['.guide button', '.wz-foot > :last-child .k-btn:not(.is-off)', '.wz-body'];

function keepFocus(id: GuideAction) {
  requestAnimationFrame(() => {
    if (document.activeElement !== document.body) return;
    const places = [FOCUS_AFTER[id], ...FOCUS_NEXT].filter((place) => place !== undefined);
    places.map((place) => document.querySelector<HTMLElement>(place)).find(Boolean)?.focus({ preventScroll: true });
  });
}

export function App() {
  const [stores, setStores] = useState(freshStores);
  const [page, setPage] = useState<Page>('setup');
  const [selected, setSelected] = useState<string[]>([]);
  const [file, setFile] = useState(NO_FILE);
  const [rows, setRows] = useState<Row[]>([]);
  const [tile, setTile] = useState<Tile>('valid');
  const [search, setSearch] = useState('');
  const [held, setHeld] = useState<CellPlace>();
  const [dialog, setDialog] = useState<'details' | 'confirm' | 'leave'>();
  const [adding, setAdding] = useState<Problem>();
  const [run, setRun] = useState<Run>();
  const [isPaused, setPaused] = useState(false);
  const [isRenewing, setRenewing] = useState(false);
  const [hasLeft, setHasLeft] = useState(false);
  const [hasSeenPlans, setHasSeenPlans] = useState(false);
  const [canResume, setCanResume] = useState(true);
  const [isResumed, setResumed] = useState(false);
  const [edited, setEdited] = useState<string>();
  const [isGuiding, setGuiding] = useState(false);
  const isPhone = useIsPhone();
  const [loadError, setLoadError] = useState('');
  const [resumeFailed, setResumeFailed] = useState(false);
  const revision = useRef(0);
  const cancelPending = useCallback(() => {
    revision.current++;
    setGuiding(false);
    setLoadError('');
  }, []);

  const { later, ensure } = useLater();

  const [isReady, setReady] = useState(false);
  useLayoutEffect(() => {
    if (!isReady && !resumeFailed) return;
    document.documentElement.classList.remove('has-import');
    if (isReady) document.documentElement.dataset.ready = 'true';
  }, [isReady, resumeFailed]);
  useEffect(() => {
    const saved = loadSaved();
    if (!saved) return setReady(true);
    ensure().then(
      () => {
        setStores(saved.stores);
        setRun(saved.run);
        setPage('import');
        setResumed(!isOver(saved.run));
        setReady(true);
      },
      () => setResumeFailed(true),
    );
  }, []);

  const answered = isReady ? stores.length : 0;
  const choices = stores.map(({ id, name, shortname, status, reason }, index): StoreChoice =>
    index < answered ? { id, name, shortname, status, reason } : { id, name, shortname, status: 'Checking…', reason: reason && '\u00a0' });
  const ready = stores.filter(({ status }, index) => status === 'Ready' && index < answered);
  const chosen = useMemo(() => stores.filter(({ id }) => selected.includes(id)), [stores, selected]);
  const review = useMemo(() => reviewRows(rows, chosen, TODAY), [rows, chosen]);
  const checked = useCountUp(page === 'review' ? chosen.length : 0, PLAN_CHECK_MS, `${page} ${selected.join()}`);
  const stale = run ? run.stores.filter(({ storeId }) => staleStores(run).includes(storeId)) : [];

  const onStep = (next: Step) => {
    setCanResume(save(next));
    setStores(next.stores);
    setRun(next.run);
    if (isOver(next.run)) setDialog(undefined);
  };
  useImporter({ run: page === 'import' ? run : undefined, stores, isPaused, onStep });

  function takeFile(name: string, { rows: loaded, isExampleRemoved, problems }: LoadedFile) {
    setRows(loaded);
    setFile({ name: problems.length > 0 ? undefined : name, isReading: false, isExampleRemoved, problems });
    setTile('valid');
    setSearch('');
    setHasSeenPlans(false);
  }
  async function readFile(chosenFile: File) {
    cancelPending();
    const started = revision.current;
    setFile({ ...NO_FILE, isReading: true });
    const loaded = await loadFile(chosenFile);
    if (revision.current === started) takeFile(chosenFile.name, loaded);
  }

  const onEdit = useCallback<CellProps['onEdit']>((line, column, value, isFinal) => {
    cancelPending();
    setRows((current) => setCell(current, line, column.key, value, isFinal));
  }, [cancelPending]);

  function openPage(next: Page) {
    cancelPending();
    setHeld(undefined);
    setPage(next);
    setDialog(undefined);
  }

  function startNew(isWholeDemo: boolean) {
    clearSaved();
    setRun(undefined);
    setRows([]);
    setFile(NO_FILE);
    setSelected([]);
    setPaused(false);
    setRenewing(false);
    setResumed(false);
    setEdited(undefined);
    setHasSeenPlans(false);
    if (isWholeDemo) setStores(freshStores());
    openPage('setup');
  }

  function exit() {
    if (page === 'import' && run && !isOver(run) && !isPaused) return setDialog('leave');
    startNew(true);
    setHasLeft(true);
  }

  function confirm() {
    const next = isRenewing ? renew(run!, rows, chosen) : approve({ fileName: file.name!, rows, stores: chosen });
    setCanResume(save({ run: next, stores }));
    setRun(next);
    setRenewing(false);
    setEdited(undefined);
    setResumed(false);
    setPaused(false);
    openPage('import');
  }

  function reviewStale() {
    setRows([...run!.approvals[stale[0]!.approval]!]);
    setSelected(stale.map(({ storeId }) => storeId));
    setRenewing(true);
    setHasSeenPlans(false);
    setTile('valid');
    setSearch('');
    openPage('review');
  }

  const risks = isRenewing ? replacedEdits(stale, review.plans) : [];
  const fixes = fixesLeft(file.name, review.cells);

  async function prepare() {
    const started = revision.current;
    setLoadError('');
    try {
      await ensure();
      return revision.current === started;
    } catch {
      if (revision.current === started) setLoadError('Part of the demo didn’t load. Check your connection and reload.');
      return false;
    }
  }

  async function setUp() {
    const started = revision.current;
    setHasLeft(false);
    if (selected.length === 0) setSelected(ready.map(({ id }) => id));
    if (file.name) return;
    setFile({ ...NO_FILE, isReading: true });
    await pause(READ_MS);
    if (revision.current !== started) return;
    takeFile(SAMPLE_NAME, loadCsv(sampleText));
    showEdge('end');
  }
  async function fixAll() {
    const started = revision.current;
    setSearch('');
    for (const { line, key, good } of fixes) {
      setHeld({ line, key });
      showCell(line, key);
      await pause(FIX_MS);
      if (revision.current !== started) return;
      setRows((current) => setCell(current, line, key, good));
      await pause(FIX_MS);
      if (revision.current !== started) return;
    }
    setHeld(undefined);
    showEdge('start');
  }
  function openDetails() {
    if (isGuiding && fixes.length > 0) {
      cancelPending();
      setHeld(undefined);
      setRows((current) => fixes.reduce((all, { line, key, good }) => setCell(all, line, key, good), current));
    }
    setDialog('details');
  }
  function showOne() {
    const [risk] = risks;
    const cell = risk ? { line: risk.line, column: COLUMNS.find(({ field }) => field === risk.field)! } : review.cells.find(({ errors }) => errors.length > 0)!;
    setSearch('');
    if (risk) {
      setTile(review.errorLines.has(risk.line) ? 'errors' : 'valid');
      setHeld({ line: risk.line, key: cell.column.key });
    }
    requestAnimationFrame(() => showCell(cell.line, cell.column.key, true));
  }
  function editSomewhere() {
    const store = editableStore(run, stores)!;
    const next = editDistributor(stores, store.id, findByName(store, SOMEONES_EDIT.name)[0]!.id, { phone: SOMEONES_EDIT.phone });
    setCanResume(save({ run: run!, stores: next }));
    setStores(next);
    setEdited(store.name);
  }
  const actions: Record<GuideAction, () => unknown> = {
    'set-up': setUp,
    show: showOne,
    fix: fixAll,
    reload: () => location.reload(),
    edit: editSomewhere,
    restart: () => startNew(true),
  };
  async function act(id: GuideAction) {
    const started = revision.current;
    setGuiding(true);
    await actions[id]();
    if (revision.current !== started) return;
    setGuiding(false);
    keepFocus(id);
  }

  const isFinished = page === 'import' && run !== undefined && isOver(run);
  const isAsked = useRef(false);
  useEffect(() => {
    if (isAsked.current && isFinished) document.querySelector<HTMLElement>('.wz-body')?.focus({ preventScroll: true });
    isAsked.current = dialog === 'leave';
  }, [dialog, isFinished]);
  const missing = review.problems.find(({ missingTerm }) => missingTerm);
  const guide = guideFor({
    step: page,
    hasLeft,
    selected: selected.length,
    fileName: file.name,
    hasFileProblems: file.problems.length > 0,
    tile,
    errorRows: review.tiles.errors,
    fixes: fixes.length,
    missingTerm: missing && { store: missing.store.name, term: missing.missingTerm! },
    isReady: review.isReady,
    hasSeenPlans,
    isGrid: !isPhone,
    dialog,
    contrast: contrastOf(review.plans, chosen),
    warnings: warningsOf(review.plans),
    stale: isRenewing ? { replacesEdit: risks.length > 0 } : undefined,
    run: !run ? undefined : !isOver(run) ? (isPaused ? 'paused' : 'running') : staleStores(run).length > 0 ? 'failed' : 'complete',
    failed: stale.map(({ approved }) => approved.name),
    isRepeatSafe: isFinished && changesNothing(run, stores),
    isResumed,
    canResume,
    editable: editableStore(run, stores)?.name,
    edited,
  });

  const isChecking = checked < chosen.length;
  const reviewReason = isChecking ? 'Checking selected stores…' : review.isReady ? undefined : isGuiding ? 'Fixing the red cells…' : 'Resolve every file and store preflight issue to continue';

  if (resumeFailed) return <div role="alert">Your import is saved. The next step couldn’t load. <button type="button" onClick={() => location.reload()}>Reload</button></div>;

  return (
    <>
      <GuideBar guide={loadError ? { ...guide, text: loadError } : guide} isBusy={isGuiding || file.isReading || !isReady} onAction={act} />
      <Wizard
        org={ORGANIZATION}
        title="Distributor Migration"
        steps={STEPS}
        current={NUMBER[page]}
        onStep={page === 'review' && !isRenewing ? () => openPage('setup') : undefined}
        left={!isFinished && <Button look="text" onClick={exit}>Exit</Button>}
        right={
          <>
            {page === 'setup' && <NextButton reason={setupReason(selected.length > 0, rows.length > 0, file.isReading)} onClick={async () => { if (await prepare()) openPage('review'); }} />}
            {page === 'review' && <NextButton reason={reviewReason} onClick={() => setDialog('confirm')} />}
            {isFinished && <Button onClick={() => startNew(true)}>Done</Button>}
          </>
        }
      >
        {page === 'setup' && <SetupStep choices={choices} selected={selected} onSelect={setSelected} ready={ready} file={file} onFile={readFile} onExport={prepare} ExportDialog={later?.ExportDialog} />}
        {page === 'review' && isRenewing && later && (
          <later.StaleStores
            entries={stale}
            choices={choices.filter(({ id }) => stale.some(({ storeId }) => storeId === id))}
            selected={selected}
            onSelect={setSelected}
            onBack={() => {
              setRenewing(false);
              openPage('import');
            }}
          />
        )}
        {page === 'review' && later && (
          <later.ReviewStep
            rows={rows}
            stores={chosen}
            review={review}
            tile={tile}
            onTile={setTile}
            search={search}
            onSearch={setSearch}
            held={held}
            onHold={setHeld}
            onEdit={onEdit}
            onDetails={openDetails}
          />
        )}
        {page === 'import' && run && later && (
          <later.ImportStep
            run={run}
            isPaused={isPaused && !isFinished}
            canResume={canResume}
            onResume={() => setPaused(false)}
            onReviewStale={reviewStale}
            onDownload={() => download(RESULTS_FILE, resultsCsv(run, stores))}
            onStartNew={() => startNew(false)}
          />
        )}
      </Wizard>
      {later && (
        <>
          <later.StoreDetails
            isOpen={dialog === 'details'}
            onClose={() => {
              setDialog(undefined);
              setHasSeenPlans(review.isReady);
            }}
            stores={chosen}
            review={review}
            checked={checked}
            onAdd={setAdding}
          />
          <later.AddTermDialog problem={adding} onClose={() => setAdding(undefined)} onAdd={(storeId, term) => setStores((current) => addTerm(current, storeId, term))} />
          <later.ConfirmDialog isOpen={dialog === 'confirm'} lines={confirmLines(rows, chosen, review.plans)} onClose={() => setDialog(undefined)} onConfirm={confirm} />
          <later.LeaveDialog
            isOpen={dialog === 'leave'}
            onStay={() => setDialog(undefined)}
            onLeave={() => {
              setDialog(undefined);
              setPaused(true);
            }}
          />
        </>
      )}
    </>
  );
}
