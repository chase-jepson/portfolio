import { createChart, type ChartFrame } from './chart-view';
import { FIRST_DAY, LAST_DAY, PHASES, POINTS } from './data';
import type { Layout, Size } from './layout';
import { createPanel } from './panel-view';
import { chartCalls, frameOf, INITIAL, reduce, YEAR_FIRST_DAY, YEAR_LAST_DAY, type Action, type RunState } from './run';
import { captionAt, dayOf, longDate, measuredAt, phaseAt, phasesLive, pointAnswer, pointDate, shortDate } from './story';
import { set, setText } from './svg';
import { WORDS } from './words';

const LONGEST_FRAME_MS = 100;
const GLIDE_MS = 110;
const THUMB = 16;
const PHASE_SIX = PHASES[5]!;
const POINT_DAYS = POINTS.map(({ date }) => dayOf(date));

const isWholeYear = ({ mode }: RunState) => mode === 'poster' || mode === 'done';
const nearestPoint = (day: number): number =>
  POINT_DAYS.reduce((best, each, i) => (Math.abs(each - day) < Math.abs(POINT_DAYS[best]! - day) ? i : best), 0);

export function startRollout(): void {
  const root = document.querySelector<HTMLElement>('#rollout')!;
  const find = <T extends Element = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const [stage, picture, slider, readout] = [
    find('[data-chart]'),
    find<SVGElement>('[data-chart] svg'),
    find<HTMLInputElement>('input[type="range"]'),
    find('[data-readout]'),
  ];
  const [date, moved, stat, statDate] = ['date', 'moved', 'stat', 'stat-date'].map((name) => find(`[data-${name}]`));
  const say = (text: string) => setText(find('[data-say]'), text);

  const calmQuery = matchMedia('(prefers-reduced-motion: reduce)');
  const drawChart = createChart(picture);
  let state: RunState = { ...INITIAL, isCalm: calmQuery.matches };
  let size: Size = { width: stage.clientWidth, height: stage.clientHeight };
  let shown = { height: size.height, phaseSixDay: PHASE_SIX.liveDay };
  let readoutPoint: number | null = null;
  let layout: Layout;
  let frameRequest = 0;
  let lastTime = 0;

  const panel = createPanel(root, dispatch);

  function dispatch(action: Action): void {
    const before = state;
    state = reduce(state, action);
    if (state === before) return;
    if (state.mode !== before.mode) readoutPoint = null;
    panel.update(state, before);
    if (state.mode === 'done' && before.mode !== 'done') say(`${WORDS.done.title} ${WORDS.done.text}`);
    else if (state.isCalm && state.mode === 'paused') say(describe(state.day));
    wake();
  }

  const describe = (day: number) => {
    const { title, text } = captionAt(day);
    return `${longDate(day)}. ${phasesLive(day)}. ${title} ${text}`;
  };

  function glide(ms: number): boolean {
    const { day } = frameOf(state);
    const target = { height: size.height, phaseSixDay: phaseAt(PHASE_SIX, day, chartCalls(state)).day };
    const part = state.isCalm ? 1 : 1 - Math.exp(-ms / GLIDE_MS);
    const next = {
      height: shown.height + (target.height - shown.height) * part,
      phaseSixDay: shown.phaseSixDay + (target.phaseSixDay - shown.phaseSixDay) * part,
    };
    const isThere =
      Math.abs(next.height - target.height) < 0.5 && Math.abs(next.phaseSixDay - target.phaseSixDay) < 0.02;
    shown = isThere ? target : next;
    return !isThere;
  }

  function placeSlider(day: number): void {
    const isYear = isWholeYear(state) || state.mode === 'opening' || state.mode === 'closing';
    const [low, high] = isYear ? [YEAR_FIRST_DAY, YEAR_LAST_DAY] : [FIRST_DAY, LAST_DAY];
    const value = isYear && readoutPoint !== null ? POINT_DAYS[readoutPoint]! : day;
    set(slider, { min: `${low}`, max: `${high}` });
    slider.valueAsNumber = value;
    slider.disabled = state.mode === 'deciding';
    set(slider, {
      'aria-label': isYear ? 'Move through the year' : 'Move through the rollout',
      'aria-valuetext': isYear ? pointAnswer(POINTS[nearestPoint(value)]!) : describe(day),
    });
    const [left, right] = [layout.x(low), layout.x(high)];
    slider.style.transform = `translate(${left - THUMB / 2}px, ${layout.axisY}px)`;
    slider.style.width = `${right - left + THUMB}px`;
  }

  function placeReadout(): void {
    readout.hidden = readoutPoint === null || !isWholeYear(state);
    if (readout.hidden) return;
    const point = POINTS[readoutPoint!]!;
    setText(readout, pointAnswer(point));
    const half = readout.offsetWidth / 2;
    const x = Math.min(size.width - half - 8, Math.max(half + 8, layout.x(POINT_DAYS[readoutPoint!]!)));
    readout.style.transform = `translate(${x - half}px, ${Math.max(4, layout.y(0) - 34)}px)`;
  }

  function draw(): void {
    const { day, zoom } = frameOf(state);
    const frame: ChartFrame = {
      size: { width: size.width, height: shown.height },
      zoom,
      day,
      calls: chartCalls(state),
      phaseSixDay: shown.phaseSixDay,
      readoutDay: isWholeYear(state) && readoutPoint !== null ? POINT_DAYS[readoutPoint]! : null,
    };
    layout = drawChart(frame);
    root.dataset.near = String(zoom > 0.5);
    root.dataset.tight = String(layout.isTight);
    const dateText = layout.isNarrow ? shortDate : longDate;
    setText(date!, dateText(Math.min(day, LAST_DAY)));
    setText(moved!, `Day ${Math.min(LAST_DAY, Math.max(0, Math.floor(day)))} · ${phasesLive(day)}`);
    const point = measuredAt(day);
    setText(stat!, `${point.stores}%`);
    setText(statDate!, pointDate(point).replace('End', 'end').replace(/,? \d{4}$/, ''));
    panel.caption(state);
    placeSlider(day);
    placeReadout();
  }

  function onFrame(time: number): void {
    const ms = Math.min(LONGEST_FRAME_MS, time - lastTime);
    lastTime = time;
    frameRequest = 0;
    const isMoving = state.mode === 'opening' || state.mode === 'playing' || state.mode === 'closing';
    if (isMoving) dispatch({ type: 'tick', ms });
    const isGliding = glide(ms);
    draw();
    if (isMoving || isGliding) wake();
  }

  function wake(): void {
    if (frameRequest) return;
    if (!lastTime || performance.now() - lastTime > LONGEST_FRAME_MS) lastTime = performance.now();
    frameRequest = requestAnimationFrame(onFrame);
  }

  const showPoint = (index: number | null): void => {
    if (index === readoutPoint) return;
    readoutPoint = index;
    wake();
  };

  slider.addEventListener('input', () => {
    if (isWholeYear(state)) showPoint(nearestPoint(slider.valueAsNumber));
    else dispatch({ type: 'scrub', day: Math.round(slider.valueAsNumber) });
  });
  slider.addEventListener('keydown', (event) => {
    if (!isWholeYear(state)) return;
    const move = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key];
    if (!move) return;
    event.preventDefault();
    showPoint(Math.min(POINTS.length - 1, Math.max(0, (readoutPoint ?? POINTS.length - 1) + move)));
  });
  slider.addEventListener('blur', () => showPoint(null));
  stage.addEventListener('pointermove', (event) => {
    if (!isWholeYear(state) || event.pointerType === 'touch') return;
    const part = (event.clientX - stage.getBoundingClientRect().left - layout.left) / (layout.right - layout.left);
    showPoint(nearestPoint(YEAR_FIRST_DAY + part * (YEAR_LAST_DAY - YEAR_FIRST_DAY)));
  });
  stage.addEventListener('pointerleave', () => {
    if (document.activeElement !== slider) showPoint(null);
  });

  calmQuery.addEventListener('change', () => {
    state = { ...state, isCalm: calmQuery.matches };
    panel.update(state, state);
    wake();
  });
  new ResizeObserver(() => {
    const isNewWidth = stage.clientWidth !== size.width;
    size = { width: stage.clientWidth, height: stage.clientHeight };
    if (isNewWidth) shown = { ...shown, height: size.height };
    wake();
  }).observe(stage);

  panel.update(state, state);
  draw();
  root.dataset.ready = 'true';
}
