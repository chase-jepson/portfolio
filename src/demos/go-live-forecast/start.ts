import { breakEvenCard, breakEvenNotes, breakEvenScales, AXES } from './break-even-chart';
import { LAST_DAY } from './days';
import { START, VIEWS, forecastGrid, forecastLines, readDay, scales, type ForecastState } from './forecast-chart';
import { speedChart } from './launch-speed';
import { lineSample, type LineKey } from './look';
import {
  NOTHING, evenMix, lineEnds, rideLine, sentence, withExisting, withNew, type Mix,
} from './mix';
import type { Model } from './model';
import type { Size } from './plot';

type Tab = 'forecast' | 'gap' | 'after' | 'split';
interface State extends ForecastState {
  tab: Tab;
  hasNotes: boolean;
  split: number;
}

const REVEAL_MS = 1400;
const MOVE_MS = 650;
const SPLIT_MS = 700;
const SPEED_TEXT = {
  all: 'In this example, the usual wait from kickoff to launch gets shorter every year. True, and it hides something.',
  split: 'Shops that switch from another system get faster. Brand-new shops take longer. My forecast kept the two apart.',
};

const find = <T extends Element = HTMLElement>(selector: string): T => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`the demo page has no ${selector}`);
  return element;
};
const all = <T extends Element = HTMLElement>(selector: string): T[] => [...document.querySelectorAll<T>(selector)];
const sizeOf = (element: Element): Size | null => {
  const { width, height } = element.getBoundingClientRect();
  return width > 0 && height > 0 ? { width, height } : null;
};
const draw = (svg: Element, inside: string, { width, height }: Size) => {
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.innerHTML = inside;
};
const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = (t: number) => 1 - (1 - t) ** 3;

function makeTween() {
  let frame = 0;
  let last: (() => void) | null = null;
  const stop = () => {
    cancelAnimationFrame(frame);
    last = null;
  };
  const finish = () => {
    const jump = last;
    stop();
    jump?.();
  };
  const run = (ms: number, step: (progress: number) => void) => {
    stop();
    if (isStill()) return step(1);
    last = () => step(1);
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, Math.max(0, now - start) / ms);
      if (progress === 1) return finish();
      step(ease(progress));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  };
  return { run, stop, finish };
}

export function startDemo(): void {
  const model = JSON.parse(find('#model').textContent!) as Model;
  let state: State = { ...START, tab: 'forecast', hasNotes: true, split: 0 };

  const root = find('#demo');
  const [forecastPlot, linePlot] = [find('#forecast-plot'), find('#line-plot')];
  const [dot, tip, status] = [find('#dot'), find('#tip'), find('#status')];
  const [newSlider, existingSlider] = [find<HTMLInputElement>('#new-shops'), find<HTMLInputElement>('#existing-shops')];
  const [daySlider, dayMark] = [find<HTMLInputElement>('#day'), find('#day-mark')];
  const tabs = all<HTMLButtonElement>('[role=tab]');
  const [moveTween, revealTween, splitTween] = [makeTween(), makeTween(), makeTween()];

  const shownMix = () => (state.tab === 'gap' ? state.mix : NOTHING);

  function drawForecast() {
    const size = sizeOf(forecastPlot);
    if (!size) return;
    draw(find('#forecast-plot .grid'), forecastGrid(size, state.view), size);
    draw(find('#forecast-plot .lines'), forecastLines(model, { ...state, mix: shownMix() }, size), size);
  }

  function drawLine() {
    const size = sizeOf(linePlot);
    if (!size) return;
    const signed = state.tab === 'after' ? model.signedLater : null;
    draw(find('#line-plot .lines'), breakEvenCard(lineEnds(model), size), size);
    draw(find('#line-plot .notes'), breakEvenNotes(model, { hasShade: state.tab === 'gap', signed }, size), size);
    const { x, y } = breakEvenScales(size);
    dot.style.transform = `translate(${x(shownMix().new)}px, ${y(shownMix().existing)}px)`;
  }

  function drawSpeed() {
    const svg = find('#speed-chart');
    const size = sizeOf(svg);
    if (!size) return;
    draw(svg, speedChart(size, state.split), size);
  }

  function drawWords() {
    const { mix } = state;
    find('#sentence').textContent = sentence(model, mix);
    newSlider.value = String(Math.round(mix.new));
    existingSlider.value = String(Math.round(mix.existing));
    find('#new-count').textContent = newSlider.value;
    find('#existing-count').textContent = existingSlider.value;
  }

  function drawDayWords() {
    const read = readDay(model, { ...state, mix: shownMix() }, daySlider.valueAsNumber);
    daySlider.setAttribute('aria-valuetext', read.text);
    return read;
  }

  function set(change: Partial<State>) {
    state = { ...state, ...change };
    root.dataset.tab = state.tab;
    root.classList.toggle('is-plain', !state.hasNotes);
    find<HTMLInputElement>('#notes').checked = state.hasNotes;
    dot.hidden = state.tab === 'after';
    drawForecast();
    drawLine();
    drawWords();
    if (tip.hidden) drawDayWords();
    else showDay(daySlider.valueAsNumber);
    if (state.tab === 'split') drawSpeed();
  }

  function moveTo(goal: Mix) {
    const from = state.mix;
    const between = (a: number, b: number, t: number) => Math.round(a + (b - a) * t);
    dot.classList.add('is-used');
    moveTween.run(MOVE_MS, (t) => {
      set({ mix: { new: between(from.new, goal.new, t), existing: between(from.existing, goal.existing, t) } });
      if (t === 1) status.textContent = sentence(model, goal);
    });
  }

  function openTab(tab: Tab) {
    if (tab === state.tab) return;
    revealTween.stop();
    moveTween.finish();
    for (const button of tabs) {
      const isOpen = button.dataset.tab === tab;
      button.setAttribute('aria-selected', String(isOpen));
      button.tabIndex = isOpen ? 0 : -1;
      find(`#panel-${button.dataset.tab}`).hidden = !isOpen;
    }
    hideTip();
    set({ tab, hasNotes: true, hasGap: tab !== 'after', revealUntil: tab === 'after' ? model.today : null });
    if (tab === 'after') {
      revealTween.run(REVEAL_MS, (t) => set({ revealUntil: Math.round(model.today + (LAST_DAY - model.today) * t) }));
    }
  }

  function setMix(mix: Mix) {
    moveTween.stop();
    dot.classList.add('is-used');
    if (state.tab !== 'gap') openTab('gap');
    set({ mix, hasNotes: true });
  }

  const mixAt = (event: PointerEvent): Mix => {
    const bounds = linePlot.getBoundingClientRect();
    const { box } = breakEvenScales({ width: bounds.width, height: bounds.height });
    const share = (at: number, from: number, to: number) => (at - from) / (to - from);
    return rideLine(model, {
      new: share(event.clientX - bounds.left, box.left, box.right) * AXES.x.max,
      existing: share(event.clientY - bounds.top, box.bottom, box.top) * AXES.y.max,
    });
  };
  let isDragged = false;
  dot.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    isDragged = false;
    dot.setPointerCapture(event.pointerId);
  });
  dot.addEventListener('pointermove', (event) => {
    if (!dot.hasPointerCapture(event.pointerId)) return;
    isDragged = true;
    setMix(mixAt(event));
  });
  dot.addEventListener('pointerup', () => {
    if (isDragged) {
      status.textContent = sentence(model, state.mix);
    } else if (!dot.classList.contains('is-used')) {
      openTab('gap');
      moveTo(evenMix(model));
    }
  });
  linePlot.addEventListener('click', (event) => {
    if (state.tab === 'after' || !state.hasNotes || dot.contains(event.target as Node)) return;
    if (state.tab !== 'gap') openTab('gap');
    moveTo(mixAt(event as PointerEvent));
  });

  newSlider.addEventListener('input', () => setMix(withNew(model, state.mix, newSlider.valueAsNumber)));
  existingSlider.addEventListener('input', () => setMix(withExisting(model, state.mix, existingSlider.valueAsNumber)));
  for (const slider of [newSlider, existingSlider]) {
    slider.addEventListener('change', () => (status.textContent = sentence(model, state.mix)));
  }
  for (const button of all<HTMLButtonElement>('.presets button')) {
    button.addEventListener('click', () =>
      moveTo({ new: Number(button.dataset.new), existing: Number(button.dataset.existing) }),
    );
  }

  for (const [i, button] of tabs.entries()) {
    button.addEventListener('click', () => openTab(button.dataset.tab as Tab));
    button.addEventListener('keydown', (event) => {
      const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      const target = tabs[(next + tabs.length) % tabs.length]!;
      openTab(target.dataset.tab as Tab);
      target.focus();
    });
  }
  for (const button of all<HTMLButtonElement>('[data-go]')) {
    button.addEventListener('click', () => {
      openTab(button.dataset.go as Tab);
      find(`#tab-${button.dataset.go}`).focus({ preventScroll: true });
    });
  }

  for (const button of all<HTMLButtonElement>('[data-pick]')) {
    button.addEventListener('click', () => {
      const key = button.dataset.pick as LineKey;
      const picked = state.picked === key ? null : key;
      for (const each of all('[data-pick]')) each.setAttribute('aria-pressed', String(each.dataset.pick === picked));
      find('.legend').classList.toggle('is-picked', picked !== null);
      set({ picked });
    });
  }
  const [zoomIn, zoomOut] = [find<HTMLButtonElement>('#zoom-in'), find<HTMLButtonElement>('#zoom-out')];
  const zoom = (by: number) => {
    const view = Math.min(VIEWS.length - 1, Math.max(0, state.view + by));
    const pressed = document.activeElement;
    if (pressed === zoomIn && view === VIEWS.length - 1) zoomOut.focus({ preventScroll: true });
    if (pressed === zoomOut && view === 0) zoomIn.focus({ preventScroll: true });
    zoomIn.disabled = view === VIEWS.length - 1;
    zoomOut.disabled = view === 0;
    const [from, to] = VIEWS[view]!;
    daySlider.min = String(from);
    daySlider.max = String(to);
    hideTip();
    set({ view });
  };
  zoomIn.addEventListener('click', () => zoom(1));
  zoomOut.addEventListener('click', () => zoom(-1));

  find('#notes').addEventListener('change', () => set({ hasNotes: !state.hasNotes }));
  let isSplit = false;
  find('#split').addEventListener('click', () => {
    isSplit = !isSplit;
    find('#split').setAttribute('aria-pressed', String(isSplit));
    find('#split').textContent = isSplit ? 'Back to one line' : 'Split by type of shop';
    find('#speed-text').textContent = isSplit ? SPEED_TEXT.split : SPEED_TEXT.all;
    splitTween.stop();
    if (!isSplit) return set({ split: 0 });
    splitTween.run(SPLIT_MS, (t) => set({ split: t }));
  });

  function hideTip() {
    tip.hidden = true;
    dayMark.hidden = true;
  }
  function showDay(day: number) {
    const size = sizeOf(forecastPlot);
    if (!size) return;
    daySlider.value = String(day);
    const { title, rows } = drawDayWords();
    tip.innerHTML = `<b>${title}</b>${rows
      .map(({ name, color, dash, value }) => `<span>${lineSample(color, dash)}${name}<em>${value}</em></span>`)
      .join('')}`;
    dayMark.style.left = `${scales(size, state.view).x(day)}px`;
    tip.hidden = false;
    dayMark.hidden = false;
  }
  function pointAtDay(event: PointerEvent) {
    if (event.pointerType === 'mouse' && tip.contains(event.target as Node)) return;
    const { left, width, height } = forecastPlot.getBoundingClientRect();
    const { box } = scales({ width, height }, state.view);
    const [from, to] = VIEWS[state.view]!;
    const share = (event.clientX - left - box.left) / (box.right - box.left);
    if (share < 0 || share > 1) return hideTip();
    showDay(Math.round(from + share * (to - from)));
  }
  forecastPlot.addEventListener('pointermove', pointAtDay);
  forecastPlot.addEventListener('pointerdown', pointAtDay);
  forecastPlot.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'mouse') hideTip();
  });
  document.addEventListener('pointerdown', (event) => {
    if (!event.composedPath().includes(forecastPlot)) hideTip();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') hideTip();
  });
  daySlider.addEventListener('focus', () => showDay(daySlider.valueAsNumber));
  daySlider.addEventListener('input', () => showDay(daySlider.valueAsNumber));
  daySlider.addEventListener('blur', hideTip);

  const redraw = new ResizeObserver(() => set({}));
  for (const plot of [forecastPlot, linePlot]) redraw.observe(plot);
  set({});
  root.dataset.ready = 'true';
}
