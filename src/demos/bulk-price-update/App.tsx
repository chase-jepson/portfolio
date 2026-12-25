import { useEffect, useReducer, useRef, useState } from 'preact/hooks';
import { CATALOG } from './data/catalog';
import type { StatusFilter } from './logic/export';
import { FilePicker } from './outside/FilePicker';
import { downloadPrices } from './outside/files';
import { showInside } from './outside/scroll';
import { Sheet } from './outside/Sheet';
import { Strip } from './outside/Strip';
import { PriceUpdate } from './prototype/PriceUpdate';
import { Prices } from './prototype/Prices';
import { Shell } from './prototype/Shell';
import { newDemo, reduce, waitOf, type Demo, type DemoAction, type Version } from './state/demo';

const DECEMBER_NOW = Date.UTC(2025, 11, 19, 9, 47);

const pageKey = ({ version, december, released: { tab, page, upload } }: Demo) =>
  version === 'december' ? `${december.tab} ${december.openId}` : version === 'released' ? `${tab} ${page?.id} ${page?.view} ${upload.phase}` : version;

interface News {
  readonly key: unknown;
  readonly part: string;
  readonly phonePart?: string;
  readonly shortPart?: string;
  readonly isTop?: boolean;
}

const PHONE = '(max-width: 640px)';
const SHORT = '(max-width: 640px) and (max-height: 520px)';
const PARTS = { results: { part: '.r-page' }, changes: { part: '.r-views', phonePart: '.r-filters' }, undo: { part: '.r-page', phonePart: '.r-groups', shortPart: '.r-undo tbody tr' } };

function newsOf({ version, october, released: { tab, page, upload, isLooking } }: Demo): News | undefined {
  if (version === 'october') return october.last && { key: october.applied, part: '.p-table--products tbody tr:nth-child(3)' };
  if (version !== 'released') return undefined;
  if (tab === 'import') return upload.phase === 'checked' ? { key: upload, part: '.r-card', isTop: true } : { key: upload.phase, part: '.r-file, .r-tiles .k-alert' };
  return page && { key: `${page.id} ${page.view} ${isLooking}`, ...PARTS[page.view], isTop: true };
}

type ReleasedPage = typeof import('./released/BulkPriceUpdate');
const FONTS = ['400 14px Roboto', '500 14px Roboto'];
let loading: Promise<ReleasedPage> | undefined;

function loadReleased(): Promise<ReleasedPage> {
  loading ??= import('./released/BulkPriceUpdate')
    .then(async (page) => {
      await Promise.all(FONTS.map((font) => document.fonts.load(font)));
      return page;
    })
    .catch((error: unknown) => {
      loading = undefined;
      throw error;
    });
  return loading;
}

function useReleased(isWanted: boolean) {
  const [page, setPage] = useState<ReleasedPage>();
  const [hasFailed, setFailed] = useState(false);
  const start = () => {
    setFailed(false);
    loadReleased().then(setPage, () => setFailed(true));
  };
  useEffect(() => {
    if (isWanted && !page) start();
  }, [isWanted, page]);
  return { page, hasFailed, retry: start };
}

function Waiting({ hasFailed, retry }: { hasFailed: boolean; retry: () => void }) {
  if (!hasFailed) return <p class="o-waiting" role="status">Loading the released page…</p>;
  return (
    <div class="o-waiting" role="alert">
      <p>The released page didn’t load. Check your connection, then try again.</p>
      <button type="button" class="o-main" onClick={retry}>Try again</button>
    </div>
  );
}

function Screen({ demo, send }: { demo: Demo; send: (step: DemoAction) => void }) {
  const setVersion = (version: Version) => send({ on: 'demo', type: 'version', version });
  const pick = () => send({ on: 'demo', type: 'window', window: 'picker' });
  const released = useReleased(demo.version === 'released');
  if (demo.version === 'released') {
    if (!released.page) return <Waiting hasFailed={released.hasFailed} retry={released.retry} />;
    const { BulkPriceUpdate } = released.page;
    return (
      <BulkPriceUpdate
        state={demo.released}
        act={(action) => send({ on: 'released', action })}
        onPick={pick}
        onCorrect={() => send({ on: 'demo', type: 'window', window: demo.released.upload.phase === 'checked' && !demo.released.upload.result.fatal ? 'sheet' : 'picker' })}
        onDownload={(filter: StatusFilter) => downloadPrices(demo.released.catalog, filter, demo.released.now)}
      />
    );
  }
  if (demo.version === 'october') return <Shell tab="Prices" onVersion={setVersion}><Prices state={demo.october} act={(action) => send({ on: 'october', action })} /></Shell>;
  const act = (action: Extract<DemoAction, { on: 'december' }>['action']) => send({ on: 'december', action });
  return (
    <Shell tab="Price Update" onVersion={setVersion}>
      <PriceUpdate
        state={demo.december}
        act={act}
        onPick={pick}
        onExport={(filter) => {
          downloadPrices(CATALOG, filter, DECEMBER_NOW);
          act({ type: 'exported' });
        }}
      />
    </Shell>
  );
}

export function App() {
  const [demo, send] = useReducer(reduce, undefined, newDemo);
  const screen = useRef<HTMLDivElement>(null);
  const box = () => screen.current!.querySelector<HTMLElement>('.k-app__main, .p-main');
  const wait = waitOf(demo);
  const news = newsOf(demo);

  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => send(wait.step), wait.ms);
    return () => clearTimeout(timer);
  }, [wait?.key]);
  useEffect(() => {
    const main = box();
    if (main) main.scrollTop = 0;
  }, [pageKey(demo)]);
  useEffect(() => {
    if (!news) return;
    const { part, phonePart = part, shortPart = phonePart, isTop } = news;
    const shown = matchMedia(SHORT).matches ? shortPart : matchMedia(PHONE).matches ? phonePart : part;
    showInside(box(), box()?.querySelector(shown), isTop);
  }, [news?.key]);

  const { upload, catalog } = demo.released;
  return (
    <div class="demo">
      <Strip demo={demo} send={send} />
      <div class="screen" ref={screen}><Screen demo={demo} send={send} /></div>
      <FilePicker isOpen={demo.window === 'picker'} corrected={demo.corrected} onClose={() => send({ on: 'demo', type: 'window' })} onPick={(raw) => send({ on: 'demo', type: 'pick', raw })} />
      <Sheet
        isOpen={demo.window === 'sheet'}
        file={upload.phase === 'checked' ? upload.result.file : undefined}
        stores={catalog.stores}
        onClose={() => send({ on: 'demo', type: 'window' })}
        onOther={() => send({ on: 'demo', type: 'window', window: 'picker' })}
        onSave={(raw) => send({ on: 'demo', type: 'save-sheet', raw })}
      />
    </div>
  );
}
