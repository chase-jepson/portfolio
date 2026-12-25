import { useEffect, useReducer, useRef, useState } from 'preact/hooks';
import bold from '../kit/fonts/roboto-700.woff2?url';
import type { Column } from '../kit/Table';
import { ProductList } from '../product-catalog/ProductList';
import type { Product } from '../product-catalog/types';
import './app.css';
import { showField } from './focus';
import { noteOf, sizeToFix, type Step } from './guide';
import { HERO } from './listings';
import { Ring, ringOf } from './Ring';
import { heroNow, reduce, resultOf, startState, type View } from './store';
import './health.css';

const MINUTE = 60_000;
const SCORING_MS = 700;
const SAVE_WAIT_MS = 1500;

const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function loadBold(onReady: () => void) {
  const link = Object.assign(document.createElement('link'), { rel: 'preload', as: 'font', type: 'font/woff2', crossOrigin: 'anonymous', href: bold });
  link.onload = () => void document.fonts.load('700 1em Roboto').then(onReady, () => {});
  document.head.append(link);
}

type DataModule = typeof import('./data/DataView');
const loadData = () => import('./data/DataView');
type Later = typeof import('./later');
const loadLater = () => import('./later');
const NOT_LOADED = 'The product didn’t open. Check the connection, then try again.';
const VIEWS: readonly { id: View; label: string }[] = [{ id: 'catalog', label: 'Catalog' }, { id: 'data', label: 'Data' }];
const DATA_NOTE = 'Why a photo is worth 44 points: my first guess, then six months of online sales.';
const DATA_FAILED = 'The data didn’t load. Check the connection, then press Data again.';

export function App() {
  const [state, send] = useReducer(reduce, startState);
  const [isScoring, setScoring] = useState(true);
  const [goal, setGoal] = useState<{ step: Step; count: number; skuId?: string }>();
  const [data, setData] = useState<DataModule>();
  const [isDataFailed, setDataFailed] = useState(false);
  const [later, setLater] = useState<Later>();
  const [hasBold, setBold] = useState(false);
  const [isLaterFailed, setLaterFailed] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const loadedAt = useRef(0);
  const hasInteracted = useRef(false);
  const minutes = () => (Date.now() - loadedAt.current) / MINUTE;
  const { drawer, products, photos } = state;

  useEffect(() => {
    loadedAt.current = Date.now();
    const timer = setTimeout(() => setScoring(false), isStill() ? 0 : SCORING_MS);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!state.savingId) return;
    const timer = setTimeout(() => send({ type: 'saved' }), SAVE_WAIT_MS);
    return () => clearTimeout(timer);
  }, [state.savingId, state.products]);

  useEffect(() => {
    if (!goal || drawer?.draft.id !== HERO) return;
    if (goal.skuId && goal.skuId !== drawer.skuId) {
      send({ type: 'sku', id: goal.skuId });
      return;
    }
    const box = stage.current!;
    if (goal.step === 'open') box.querySelector<HTMLElement>('.chs-badge__ring')?.focus({ preventScroll: true });
    else if (goal.step !== 'done') showField(box, goal.step, drawer.draft.attributes.Effects.length > 0);
    setGoal(undefined);
  }, [goal, drawer?.draft.id, drawer?.skuId]);

  function prepare() {
    if (hasInteracted.current) return;
    hasInteracted.current = true;
    loadBold(() => setBold(true));
    loadLater().then(setLater, () => {});
    loadData().then(setData, () => {});
  }

  async function show(view: View) {
    setDataFailed(false);
    try {
      if (view === 'data' && !data) setData(await loadData());
      send({ type: 'view', view });
    } catch {
      setDataFailed(true);
    }
  }

  async function openProduct(id: string): Promise<boolean> {
    setLaterFailed(false);
    try {
      if (!later) setLater(await loadLater());
      send({ type: 'open', id });
      return true;
    } catch {
      setLaterFailed(true);
      return false;
    }
  }

  async function go(step: Step) {
    if (step === 'done') {
      send({ type: 'start-over' });
      return;
    }
    send({ type: 'card', card: 'closed' });
    const hero = heroNow(state);
    const skuId = sizeToFix(step, hero.product, hero.photos);
    if (await openProduct(HERO)) setGoal({ step, count: (goal?.count ?? 0) + 1, skuId });
  }

  const healthColumn: Column<Product> = {
    key: 'health', label: 'Health', width: 80, align: 'center', phone: 'corner',
    cell: (product) => <Ring size="list" state={isScoring ? { kind: 'loading' } : ringOf(resultOf(product, photos), state.savingId === product.id)} />,
  };
  const isData = state.view === 'data';
  const note = isDataFailed ? { text: DATA_FAILED } : isLaterFailed ? { ...noteOf(state), text: NOT_LOADED } : isData ? { text: DATA_NOTE } : noteOf(state);

  return (
    <div class="chs" onPointerDownCapture={prepare} onKeyDownCapture={prepare} onClickCapture={prepare}>
      <div class="chs-bar">
        <p class="chs-note" aria-live="polite">{note.text}</p>
        {note.action && (
          <button type="button" class="chs-go" aria-label={note.action.short && note.action.label} onClick={() => go(note.action!.step)}>
            {note.action.short ? <><span class="chs-go__short" aria-hidden="true">{note.action.short}</span><span class="chs-go__long" aria-hidden="true">{note.action.label}</span></> : note.action.label}
          </button>
        )}
        <div class="chs-views" role="group" aria-label="View">
          {VIEWS.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={state.view === id} onClick={() => state.view !== id && show(id)}>{label}</button>
          ))}
        </div>
        <p class="chs-tag">Invented products, real points, example color limits. I rebuilt the rings and card from the extension. The drawer is from December 2026.</p>
      </div>
      {isData && data && <div class="chs-stage"><data.DataView /></div>}
      <div ref={stage} class={hasBold ? 'chs-stage pc-stage has-bold' : 'chs-stage pc-stage'} data-stage role="region" aria-label="Treez Products page with the Health Score" hidden={isData && !!data}>
        <ProductList products={products} openId={drawer?.draft.id} isBehind={!!drawer?.question} onOpen={(id) => void openProduct(id)} extraColumns={[healthColumn]} />
        {later && <later.DrawerLayer state={state} send={send} minutes={minutes} />}
      </div>
    </div>
  );
}
