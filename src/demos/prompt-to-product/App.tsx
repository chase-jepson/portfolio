import { useEffect, useMemo, useReducer, useRef, useState } from 'preact/hooks';
import regular from '../kit/fonts/roboto-400.woff2?url';
import medium from '../kit/fonts/roboto-500.woff2?url';
import bold from '../kit/fonts/roboto-700.woff2?url';
import { demoTime } from '../product-catalog/format';
import { ProductList } from '../product-catalog/ProductList';
import './app.css';
import { FAILED_NOTE, FEATURES, fileNote, LOG_MARKS_NOTE, NOT_LOADED, pictureNote, VERSION_NAMES } from './copy';
import type { Version } from './export/columns';
import { download, exportTable, toCsv } from './export/csv';
import { fileName } from './export/state';
import { ExportPage } from './first/ExportPage';
import { ExportWindow } from './first/ExportWindow';
import type { SceneProps } from './scene';
import { ShippedExportWindow } from './shipped/ExportWindow';
import { clearMarks, markWords } from './mark';
import { reduce, startState, type State } from './store';
import { turnPage } from './turn';

type Later = typeof import('./later');
const loadLater = () => import('./later');

const VERSIONS: readonly Version[] = ['first', 'shipped'];
const MINUTE = 60_000;
const FLASH_MS = 1800;
const whenIdle = (work: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(work, { timeout: 2000 }) : setTimeout(work, 500));

function preloadFonts() {
  for (const [weight, href] of [[400, regular], [500, medium], [700, bold]]) {
    const link = Object.assign(document.createElement('link'), { rel: 'preload', as: 'font', type: 'font/woff2', crossOrigin: 'anonymous', href });
    link.onload = () => void document.fonts.load(`${weight} 1em Roboto`);
    document.head.append(link);
  }
}

export function App() {
  const [state, send] = useReducer(reduce, startState);
  const [later, setLater] = useState<Later>();
  const [areMarksOn, setMarksOn] = useState(false);
  const [aside, setAside] = useState<string>();
  const [isFlashing, setFlashing] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const loadedAt = useRef(0);
  const selection = useRef(0);
  const minutes = () => (Date.now() - loadedAt.current) / MINUTE;
  const step = state.export.step;
  const time = useMemo(() => demoTime(step === 'choose' ? 0 : minutes()), [step]);
  const copy = FEATURES.find(({ id }) => id === state.feature)!;
  const side = copy.sides[state.version];

  useEffect(() => {
    loadedAt.current = Date.now();
    whenIdle(() => {
      preloadFonts();
      loadLater().then(setLater, () => {});
    });
  }, []);

  const isDrawerMarked = state.feature === 'drawer' && (areMarksOn || isFlashing);
  useEffect(() => {
    if (isDrawerMarked) markWords(stage.current!);
    else clearMarks();
  }, [isDrawerMarked, state]);
  useEffect(() => {
    if (!isFlashing) return;
    const timer = setTimeout(() => setFlashing(false), FLASH_MS);
    return () => clearTimeout(timer);
  }, [isFlashing]);

  const isLeaving = !!(state.drawer?.question?.feature ?? state.drawer?.question?.version);
  useEffect(() => {
    if (!isLeaving) return;
    const tab = document.activeElement;
    [...stage.current!.querySelectorAll<HTMLElement>('.pc-window')].at(-1)?.focus({ preventScroll: true });
    return () => {
      if (tab instanceof HTMLElement && tab.isConnected) tab.focus({ preventScroll: true });
    };
  }, [isLeaving]);

  function turn(action: { feature?: State['feature']; version?: Version }) {
    selection.current++;
    const isAsking = !!reduce(state, { type: 'show', ...action }).drawer?.question;
    turnPage(
      () => {
        setAside(undefined);
        send({ type: 'show', ...action });
      },
      () => {
        setFlashing(!isAsking && (action.version ?? state.version) === 'shipped' && !matchMedia('(prefers-reduced-motion: reduce)').matches);
      },
    );
  }

  async function withDrawer(action: () => void) {
    const request = ++selection.current;
    try {
      if (!later) setLater(await loadLater());
      if (selection.current !== request) return;
      setAside(undefined);
      action();
    } catch {
      if (selection.current === request) setAside(NOT_LOADED);
    }
  }

  function showFeature(feature: State['feature']) {
    if (feature !== state.feature) void withDrawer(() => turn({ feature }));
  }

  const { products, drawer, isExportOpen, isLogOpen } = state;
  const isExportShown = state.feature === 'export' && isExportOpen;
  const isReady = isExportShown && step === 'ready';
  function note() {
    if (aside) return aside;
    if (isReady) {
      const table = exportTable(products, state.export, state.version);
      return fileNote(table.length - 1, table[0]!.length);
    }
    if (isExportShown && step === 'failed') return FAILED_NOTE;
    const marksNote = areMarksOn && state.feature === 'log' && ` ${LOG_MARKS_NOTE}`;
    return <>{side.quote && <q>{side.quote}</q>} {side.text}{side.wideText && <span class="p2p-wide"> {side.wideText}</span>}{marksNote}</>;
  }

  const scene: SceneProps = { state, send, minutes };
  const onPicture = (name: string) => setAside(pictureNote(name));
  const exportWindow = {
    state: state.export,
    products,
    time,
    onChange: (change: (now: State['export']) => State['export']) => send({ type: 'change-export', change }),
    onDownload: () => download(fileName(state.export, state.version, time), toCsv(exportTable(products, state.export, state.version))),
    onClose: () => send({ type: 'close-export' }),
  };

  function firstScene() {
    if (state.feature === 'log') return later && <later.FirstLog {...scene} onPicture={onPicture} />;
    if (state.feature === 'drawer') return later && <later.FirstDrawer {...scene} />;
    return (
      <>
        <ExportPage products={products} isBehind={isExportOpen} onExport={() => send({ type: 'open-export' })} onPicture={onPicture} />
        {isExportOpen && <ExportWindow {...exportWindow} />}
      </>
    );
  }

  const shippedScene = () => (
    <>
      <ProductList
        products={products}
        openId={drawer?.draft.id}
        isBehind={isExportOpen || isLogOpen || !!drawer?.question}
        onOpen={(id) => withDrawer(() => send({ type: 'open-product', id }))}
        onExport={() => send({ type: 'open-export' })}
        onAdd={() => withDrawer(() => send({ type: 'add-product' }))}
      />
      {later && <later.ShippedDrawer {...scene} />}
      {isExportOpen && <ShippedExportWindow {...exportWindow} />}
      {later && <later.ShippedQuestion {...scene} />}
    </>
  );

  return (
    <div class={['p2p', `p2p--${state.version}`, areMarksOn && 'is-marked'].filter(Boolean).join(' ')}>
      <div class="p2p-bar">
        <div class="p2p-tabs" role="group" aria-label="Feature">
          {FEATURES.map(({ id, tab }) => <button key={id} type="button" aria-pressed={id === state.feature} onClick={() => showFeature(id)}>{tab}</button>)}
        </div>
        <div class="p2p-switch" role="group" aria-label="Version">
          {VERSIONS.map((version) => (
            <button key={version} type="button" aria-pressed={version === state.version} onClick={() => version !== state.version && turn({ version })}>
              <b>{VERSION_NAMES[version]}</b> <span>{copy.sides[version].date}</span>
            </button>
          ))}
        </div>
      </div>
      <div class="p2p-note">
        <p aria-live="polite">{note()}</p>
        {isReady && state.version === 'shipped' ? (
          <button type="button" class="is-plain" onClick={() => send({ type: 'change-export', change: (now) => ({ ...now, step: 'failed' }) })}>Make it fail</button>
        ) : (
          <button type="button" aria-pressed={areMarksOn} onClick={() => setMarksOn(!areMarksOn)}>Mark what stayed</button>
        )}
      </div>
      <div ref={stage} class="p2p-stage pc-stage" data-stage role="region" aria-label={`${copy.tab}: ${VERSION_NAMES[state.version].toLowerCase()}`}>
        {state.version === 'first' ? firstScene() : shippedScene()}
      </div>
    </div>
  );
}
