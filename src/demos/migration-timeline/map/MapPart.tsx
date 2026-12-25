import { useEffect, useRef, useState } from 'preact/hooks';
import { MarkIcon } from '../marks.tsx';
import { reveal } from '../reveal';
import { ICONS_FROM, type Padding } from './camera';
import { FIXES, STOPS, stopAt, stopBox, trailTo, type Fix } from './drink';
import { KIND_INFO, MARK_INFO } from './kinds';
import './map.css';
import { Panel } from './Panel.tsx';
import type { Mark } from './template';
import { useCamera, type Target } from './useCamera';
import { place, World } from './World.tsx';
import { CARDS, STEPS, WORLD, type Box } from './world';

const WIDE = '(min-width: 760px)';
const PANEL_PX = 346;
const REVIEW_AT = stopAt('review');
const LEGEND: readonly Mark[] = ['edit', 'locked', 'check'];

export type Look = { kind: 'start' } | { kind: 'stop'; at: number } | { kind: 'card'; card: number } | { kind: 'step'; step: number };

const isWide = () => matchMedia(WIDE).matches;
const beside = (): Padding => (isWide() ? { top: 56, right: PANEL_PX, bottom: 12, left: 12 } : { top: 50, right: 8, bottom: 8, left: 8 });

const MAIN: Box = { x: 8960, y: 5500, width: 4600, height: 3400 };
const whole = (): Target => ({ box: WORLD, padding: () => (isWide() ? { top: 50, right: 14, bottom: 12, left: 14 } : { top: 54, right: 6, bottom: 52, left: 6 }) });
const opening = (): Target => (isWide() ? whole() : { box: MAIN, padding: () => ({ top: 44, right: 4, bottom: 4, left: 4 }) });
const cardTarget = (card: number): Target => ({ box: CARDS[card]!, padding: beside, maxZoom: 0.8, minZoom: ICONS_FROM });
const stopTarget = (at: number): Target => {
  const stop = STOPS[at]!;
  const { x, y } = STEPS[stop.at]!;
  return { box: isWide() ? stopBox(stop) : { x: x - 230, y: y - 140, width: 580, height: 330 }, padding: beside, maxZoom: 0.9 };
};

function Drink({ at }: { at: number }) {
  const { x, y } = STEPS[STOPS[at]!.at]!;
  return (
    <span class="map-drink" style={{ transform: `translate(${x + 60}px, ${y + 60}px)` }} aria-hidden="true">
      <svg viewBox="0 0 34 46"><rect x="3" y="4" width="28" height="39" rx="6" /><rect class="top" x="7" y="1" width="20" height="5" rx="2" /><rect class="band" x="3" y="16" width="28" height="13" /></svg>
    </span>
  );
}

export function MapPart({ opensOnReview = false, onNext }: { opensOnReview?: boolean; onNext: () => void }) {
  const [look, setLook] = useState<Look>(opensOnReview ? { kind: 'stop', at: REVIEW_AT } : { kind: 'start' });
  const [reached, setReached] = useState<number | null>(opensOnReview ? REVIEW_AT : null);
  const [fix, setFix] = useState<Fix | null>(null);
  const [lit, setLit] = useState<Mark | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const { frame, world, lookAt, uncover, zoom } = useCamera(() => (opensOnReview ? stopTarget(REVIEW_AT) : opening()));
  const stop = look.kind === 'stop' ? look.at : reached;

  const rove = (selector: string, chosen: HTMLElement) => {
    world.current!.querySelectorAll<HTMLElement>(selector).forEach((element) => { element.tabIndex = element === chosen ? 0 : -1; });
  };
  const buttonOf = (kind: 'card' | 'step', index: number) =>
    world.current!.querySelector<HTMLElement>(kind === 'card' ? `[data-go-card="${index}"]` : `[data-step="${index}"]`)!;

  const showPanelTop = () => {
    if (panel.current) panel.current.scrollTop = 0;
    if (!isWide()) window.scrollTo(0, 0);
  };
  const goHome = () => {
    setLook({ kind: 'start' });
    lookAt(whole());
    showPanelTop();
  };
  const goStop = (at: number) => {
    setLook({ kind: 'stop', at });
    setReached(at);
    setLit(null);
    lookAt(stopTarget(at));
    showPanelTop();
  };
  const goCard = (card: number) => {
    setLook({ kind: 'card', card });
    lookAt(cardTarget(card));
    rove('.map-hit', buttonOf('card', card));
    rove('.map-step', buttonOf('step', CARDS[card]!.steps[0]!.index));
  };
  const goStep = (step: number) => {
    setLook({ kind: 'step', step });
    rove('.map-step', buttonOf('step', step));
  };
  const choose = (next: Fix) => {
    setFix(next);
    if (next.isRight) goStop(REVIEW_AT + 1);
    else reveal(() => panel.current?.querySelector('.map-result'));
  };

  const onClick = (event: MouseEvent) => {
    const { goCard: card, step } = (event.target as HTMLElement).closest<HTMLElement>('[data-go-card], [data-step]')?.dataset ?? {};
    if (step !== undefined) goStep(Number(step));
    else if (card !== undefined) goCard(Number(card));
  };
  const onFocus = (event: FocusEvent) => {
    const element = event.target as HTMLElement;
    const { goCard: card, step } = element.dataset;
    if (!element.matches(':focus-visible')) return;
    if (step !== undefined) uncover(STEPS[Number(step)]!, beside());
    else if (card !== undefined && look.kind === 'start') uncover(CARDS[Number(card)]!, whole().padding());
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const { goCard: card, step } = (event.target as HTMLElement).dataset;
    if (card === undefined && step === undefined) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (step !== undefined) {
        const parent = STEPS[Number(step)]!.card;
        goCard(parent);
        buttonOf('card', parent).focus({ preventScroll: true });
      } else goHome();
      return;
    }
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (by === undefined) return;
    event.preventDefault();
    if (step !== undefined) {
      const { steps } = CARDS[STEPS[Number(step)]!.card]!;
      const next = steps[Number(step) - steps[0]!.index + by];
      if (!next) return;
      goStep(next.index);
      buttonOf('step', next.index).focus({ preventScroll: true });
    } else {
      const next = CARDS[Number(card) + by];
      if (!next) return;
      if (look.kind === 'start') rove('.map-hit', buttonOf('card', next.index));
      else goCard(next.index);
      buttonOf('card', next.index).focus({ preventScroll: true });
    }
  };

  const isFirst = useRef(true);
  useEffect(() => {
    if (isFirst.current) isFirst.current = false;
    else if (look.kind === 'stop') panel.current?.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
  }, [look]);

  const chosen = look.kind === 'step' ? STEPS[look.step]! : null;
  const current = look.kind === 'card' ? String(look.card) : look.kind === 'step' ? String(STEPS[look.step]!.card) : '';

  return (
    <div class="map" data-look={look.kind}>
      <div class="map-frame" ref={frame} data-lit={lit ?? undefined} role="group" onClick={onClick} onKeyDown={onKeyDown} onFocusCapture={onFocus}
        aria-label="Map of the template. Arrow keys move between cards, Enter opens one, Escape goes back.">
        <div class="map-world" ref={world} data-level="far">
          <World />
          <svg class="map-wires map-trail" viewBox={`${WORLD.x} ${WORLD.y} ${WORLD.width} ${WORLD.height}`} style={place} aria-hidden="true">
            {stop !== null && trailTo(stop).map(({ from, to, path }) => <path key={`${from}-${to}`} d={path} />)}
          </svg>
          {chosen && <span class={`map-ring ${KIND_INFO[chosen.kind].tone}`} style={{ left: `${chosen.x}px`, top: `${chosen.y}px` }} />}
          {stop !== null && <Drink at={stop} />}
        </div>
      </div>

      <label class="map-name">
        <span class="map-name-text">InventoryTemplate v3 (Chase Master)</span>
        <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6" /></svg>
        <select aria-label="Go to a card" value={current} onChange={(event) => (event.currentTarget.value === '' ? goHome() : goCard(Number(event.currentTarget.value)))}>
          <option value="">The whole template</option>
          {CARDS.map(({ index, title }) => <option key={index} value={String(index)}>{`${index + 1}. ${title}`}</option>)}
        </select>
      </label>

      <div class="map-zoom" role="group" aria-label="Zoom">
        <button type="button" aria-label="Zoom in" onClick={() => zoom(1.5)}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10" /></svg></button>
        <button type="button" aria-label="Zoom out" onClick={() => zoom(1 / 1.5)}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10" /></svg></button>
        <button type="button" aria-label="Show the whole template" onClick={goHome}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6V3h3M10 3h3v3M13 10v3h-3M6 13H3v-3" /></svg></button>
      </div>

      <div class="map-legend" role="group" aria-label="Show the cards marked">
        {LEGEND.map((mark) => (
          <button key={mark} type="button" aria-pressed={lit === mark} onClick={() => setLit(lit === mark ? null : mark)}>
            <MarkIcon mark={mark} />{MARK_INFO[mark].name}<b>{CARDS.filter((card) => card.mark === mark).length}</b>
          </button>
        ))}
      </div>

      <div class="map-panel" ref={panel}>
        <Panel look={look} reached={reached} fix={fix} fixes={FIXES} onFix={choose} onStop={goStop} onCard={goCard} onHome={goHome} onNext={onNext} />
      </div>
    </div>
  );
}
