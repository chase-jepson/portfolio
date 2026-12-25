import type { Edges } from './bubble-place';
import {
  INITIAL_DESKTOP,
  defaultFrogPlace,
  desktopReducer,
  minimizeFrames,
  type Bounds,
  type Box,
  type DesktopEvent,
  type DesktopState,
  type Place,
} from './desktop';
import { attributeSetter, el, onChange, textSetter } from './dom';
import { DRAG_THRESHOLD_PX, createFrog, type FrogView } from './frog';
import { agentSummary, rotationNote } from './labels';
import type { View } from './pane-view';
import { shownStatus } from './rotation';
import type { DemoState, PaneId } from './types';

const DOCK_INSET_PX = 16;
const FLIGHT_MS = 420;
const BUBBLE_MARGIN_PX = 4;
const MINI_LINES = 3;
const MINI_PCT_PER_LETTER = 2.6;
const WAY_BACK_NOTE = 'Click the small window to open it again.';
const DRAG_NOTE = ' Drag Corc, or click a spot for it. Click Corc to ask a question.';
const CLICK_NOTE = ' Click Corc to ask a question.';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const HEAD = `<svg viewBox="0 0 48 38" aria-hidden="true">
<path d="M37 9l5-5" stroke="#8b8a94" stroke-width="2.4"/><circle cx="42.500" cy="3.600" r="3" fill="#8fe9f5"/>
<g stroke="#1b0f0a" stroke-width="1.400">
<path d="M3 26c0-6 3-9 5-11 0-6 3-10 8-10 4 0 6 2 8 2 3 0 5-2 9-2 6 0 8 5 8 10 2 2 4 5 4 11 0 7-9 11-21 11S3 33 3 26z" fill="#9fa156"/>
<path d="M6 26c8 3.500 28 3.500 36 0 0 6-8 9-18 9S6 32 6 26z" fill="#f4e3c4"/>
<circle cx="15.500" cy="14" r="5.800" fill="#f8e7ca"/><circle cx="33.500" cy="14" r="7" fill="#6d6c77"/></g>
<circle cx="16" cy="14" r="4" fill="#7a4526"/><circle cx="16" cy="14" r="2" fill="#1b0f0a"/>
<circle cx="33.500" cy="14" r="4.200" fill="#8fe9f5"/></svg>`;

function createHead(): HTMLElement {
  const node = el('span', { class: 'head' });
  node.innerHTML = HEAD;
  return node;
}

export interface Desktop extends View<DemoState> {
  node: HTMLElement;
  frog: FrogView | null;
  getState(): DesktopState;
  subscribe(fn: (state: DesktopState) => void): () => void;
  touch(): void;
  bubbleSpace(): { frog: Box; room: Edges } | null;
  minimize(): void;
  restore(): void;
  start(): void;
  stop(): void;
}

function createMiniPane(id: PaneId): View<DemoState> {
  const bars = Array.from({ length: MINI_LINES }, () => el('span', { class: 'bar' }));
  const node = el('span', { class: 'mini-pane' }, ...bars);
  const setStatus = attributeSetter(node, 'data-status');
  const setWidths = bars.map((bar) =>
    onChange((letters: number) => {
      bar.style.width = `${Math.min(100, letters * MINI_PCT_PER_LETTER)}%`;
    }),
  );
  return {
    node,
    update(state) {
      const pane = state.panes[id];
      setStatus(shownStatus(pane, state.atMs));
      const latest = pane.lines.slice(-MINI_LINES);
      setWidths.forEach((setWidth, index) => setWidth(latest[index]?.length ?? 0));
    },
  };
}

function createMenuBar(controls: HTMLElement, onOpen: () => void): View<DemoState> {
  const open = el(
    'button',
    { type: 'button', autofocus: '', 'data-testid': 'corc-menu-open' },
    'Open Corc',
  );
  const menu = el('div', { id: 'corc-menu', class: 'menu', popover: 'auto' }, open);
  const item = el(
    'button',
    {
      class: 'menu-item',
      type: 'button',
      popovertarget: 'corc-menu',
      'aria-label': 'Corc menu',
      'data-testid': 'corc-menubar',
    },
    createHead(),
  );
  open.addEventListener('click', () => {
    menu.hidePopover();
    onOpen();
  });
  const title = el('h1', {}, 'Corc ', el('span', {}, '· scripted demo'));
  const setWaiting = attributeSetter(item, 'data-waiting');
  return {
    node: el('div', { class: 'menubar' }, title, controls, item, menu),
    update(state) {
      const panes = Object.values(state.panes);
      setWaiting(String(panes.some((pane) => shownStatus(pane, state.atMs) === 'waiting')));
    },
  };
}

function createDock(state: DemoState, onOpen: () => void) {
  const minis = Object.values(state.panes).map(({ id }) => createMiniPane(id));
  const icon = el(
    'button',
    { class: 'dock-icon', type: 'button', 'aria-label': 'Open Corc', 'data-testid': 'corc-dock' },
    createHead(),
  );
  const tile = el(
    'button',
    {
      class: 'mini',
      type: 'button',
      'aria-label': 'Open the minimized window',
      'data-testid': 'corc-dock-window',
    },
    ...minis.map((mini) => mini.node),
  );
  for (const button of [icon, tile]) button.addEventListener('click', onOpen);
  const place = el('div', { class: 'dock-window' }, tile);
  const label = el('p', { class: 'dock-label', 'data-testid': 'corc-dock-label' });
  const setLabel = textSetter(label);
  return {
    node: el('div', { class: 'dock', role: 'group', 'aria-label': 'Dock' }, icon, place, label),
    icon,
    tile,
    place,
    label,
    update(next: DemoState) {
      for (const mini of minis) mini.update(next);
      setLabel(`Minimized · ${agentSummary(next)}`);
    },
  };
}

export interface DesktopParts {
  controls: HTMLElement;
  tools: HTMLElement;
  body: HTMLElement[];
  hasAvatar: boolean;
}

export function createDesktop(state: DemoState, parts: DesktopParts): Desktop {
  const minimizeButton = el('button', {
    class: 'light minimize',
    type: 'button',
    title: 'Minimize',
    'aria-label': 'Minimize',
    'data-testid': 'corc-minimize',
  });
  const offLight = () => el('span', { class: 'light', 'aria-hidden': 'true' });
  const frame = el(
    'section',
    { class: 'window', 'aria-labelledby': 'corc-window-title', 'data-testid': 'corc-window' },
    el(
      'div',
      { class: 'toolbar' },
      el('div', { class: 'lights' }, offLight(), minimizeButton, offLight()),
      el('p', { class: 'window-title', id: 'corc-window-title' }, 'Corc the Cyborg'),
      parts.tools,
    ),
    ...parts.body,
  );
  const menuBar = createMenuBar(parts.controls, () => restore());
  const dock = createDock(state, () => restore());
  const note = el('p', { class: 'footnote note-line' });
  const about = 'A web recreation of a native Mac app. Scripted, with invented data.';
  const shelf = el(
    'div',
    { class: 'shelf' },
    el('p', { class: 'footnote about' }, about),
    dock.node,
    note,
  );
  const frog = parts.hasAvatar
    ? createFrog((place, how) => dispatch({ type: 'moveFrog', ...place }, how))
    : null;
  const touch = (): void => {
    if (!desktop.hasTouched) dispatch({ type: 'touchFrog' });
  };
  frog?.onClick(touch);
  const node = el(
    'div',
    { class: 'desktop', 'data-testid': 'corc-desktop' },
    menuBar.node,
    frame,
    shelf,
    ...(frog ? [frog.element] : []),
  );

  let press: Place | null = null;
  node.addEventListener('pointerdown', ({ target, clientX, clientY }) => {
    const isFree = target === node && desktop.isMinimized && flight.length === 0 && !frog?.isExpanded();
    press = isFree ? { x: clientX, y: clientY } : null;
  }, { capture: true });
  node.addEventListener('click', ({ target, clientX, clientY, detail }) => {
    if (target !== node || !press || !frog || !bounds || detail > 1) return;
    if (Math.hypot(clientX - press.x, clientY - press.y) >= DRAG_THRESHOLD_PX) return;
    const { x, y } = node.getBoundingClientRect();
    const { width, height } = bounds.frog;
    dispatch({ type: 'moveFrog', x: clientX - x - width / 2, y: clientY - y - height / 2 });
  });

  let desktop = INITIAL_DESKTOP;
  let bounds: Bounds | null = null;
  let flight: Animation[] = [];
  const subscribers = new Set<(state: DesktopState) => void>();
  const setNote = textSetter(note);

  const measure = (): Bounds => ({
    width: node.clientWidth,
    height: node.clientHeight,
    top: menuBar.node.offsetHeight,
    bottom: shelf.offsetHeight,
    frog: { width: frog?.element.offsetWidth ?? 0, height: frog?.element.offsetHeight ?? 0 },
  });
  const frameBox = (): Box => ({
    x: frame.offsetLeft,
    y: frame.offsetTop,
    width: frame.offsetWidth,
    height: frame.offsetHeight,
  });
  const tileBox = (): Box => {
    const [outer, tile] = [node, dock.tile].map((each) => each.getBoundingClientRect());
    const { width, height } = tile!;
    return { x: tile!.x - outer!.x, y: tile!.y - outer!.y, width, height };
  };
  const frogPlace = (at: Bounds): Place => {
    if (desktop.isMinimized) return desktop.frog ?? defaultFrogPlace(at);
    const { x, y, width, height } = frameBox();
    return {
      x: x + width - DOCK_INSET_PX - at.frog.width,
      y: y + height - DOCK_INSET_PX - at.frog.height,
    };
  };

  const bubbleRoom = (at: Bounds): Edges => {
    const isLabelShown = dock.label.getClientRects().length > 0;
    const lowest = isLabelShown
      ? dock.label.getBoundingClientRect().top - node.getBoundingClientRect().top
      : at.height - at.bottom;
    return {
      left: BUBBLE_MARGIN_PX,
      top: at.top + BUBBLE_MARGIN_PX,
      right: at.width - BUBBLE_MARGIN_PX,
      bottom: Math.floor(lowest) - BUBBLE_MARGIN_PX,
    };
  };

  const land = (): void => {
    for (const animation of flight) animation.cancel();
    flight = [];
    delete node.dataset.flying;
  };
  const fly = (): void => {
    if (flight.length > 0) {
      for (const animation of flight) animation.reverse();
      return;
    }
    if (matchMedia(REDUCED_MOTION_QUERY).matches) return;
    node.dataset.flying = 'true';
    const timing: KeyframeAnimationOptions = { duration: FLIGHT_MS, fill: 'both' };
    const placeWidth = `${dock.place.offsetWidth}px`;
    flight = [
      frame.animate(minimizeFrames(frameBox(), tileBox()), timing),
      dock.place.animate([{ width: '0px' }, { width: placeWidth, offset: 0.6 }, { width: placeWidth }], timing),
      dock.tile.animate([{ opacity: 0 }, { opacity: 0, offset: 0.7 }, { opacity: 1 }], timing),
    ];
    if (!desktop.isMinimized) for (const animation of flight) animation.reverse();
    flight[0]!.onfinish = land;
  };

  const show = (how: 'glide' | 'jump'): void => {
    const { isMinimized } = desktop;
    node.dataset.window = isMinimized ? 'minimized' : 'open';
    frame.inert = isMinimized;
    const [note, frogNote] = isMinimized ? [WAY_BACK_NOTE, DRAG_NOTE] : [rotationNote(0), CLICK_NOTE];
    setNote(frog ? note + frogNote : note);
    frog?.setFloating(isMinimized);
    if (bounds) frog?.moveTo(frogPlace(bounds), how);
  };
  function dispatch(event: DesktopEvent, how: 'glide' | 'jump' = 'glide'): void {
    if (!bounds) return;
    const wasMinimized = desktop.isMinimized;
    desktop = desktopReducer(desktop, event, bounds);
    show(how);
    if (desktop.isMinimized !== wasMinimized) fly();
    for (const fn of subscribers) fn(desktop);
  }
  function minimize(): void {
    dispatch({ type: 'minimize' });
    if (frog) frog.focus();
    else dock.icon.focus({ preventScroll: true });
  }
  function restore(): void {
    dispatch({ type: 'restore' });
    minimizeButton.focus({ preventScroll: true });
  }
  minimizeButton.addEventListener('click', minimize);

  const resizes = new ResizeObserver(() => {
    bounds = measure();
    dispatch({ type: 'resize', width: bounds.width, height: bounds.height }, 'jump');
  });
  show('jump');

  return {
    node,
    frog,
    getState: () => desktop,
    subscribe(fn) {
      subscribers.add(fn);
      return () => {
        subscribers.delete(fn);
      };
    },
    touch,
    bubbleSpace: () =>
      bounds && { frog: { ...frogPlace(bounds), ...bounds.frog }, room: bubbleRoom(bounds) },
    minimize,
    restore,
    start() {
      bounds = measure();
      show('jump');
      resizes.observe(node);
    },
    stop() {
      resizes.disconnect();
      land();
    },
    update(next) {
      menuBar.update(next);
      dock.update(next);
    },
  };
}
