import { followStory } from './avatar-gate';
import { createBubble } from './bubble-view';
import { createDesktop } from './desktop-view';
import { attributeSetter, el, textSetter } from './dom';
import { createMessagesView } from './messages-view';
import { createPaneView, type View } from './pane-view';
import { createPhoneBubble, createTapFrog } from './phone-bubble';
import type { Player } from './player';
import { canStartRotation, isRunning, pickRotationTarget } from './rotation';
import { createThreadView } from './thread-view';
import type { DemoState, PaneId, PaneState } from './types';

export interface MountOptions {
  viewPane?: PaneId;
  hasAvatar?: boolean;
  onReady?: () => void;
}

function toolbarButton(name: string, label: string, onClick: () => void): HTMLButtonElement {
  const button = el(
    'button',
    { class: `tool ${name}`, type: 'button', 'data-testid': `corc-btn-${name}` },
    label,
  );
  button.addEventListener('click', onClick);
  return button;
}

function createPlayTools(player: Player): View<DemoState> {
  const togglePlay = (): void => {
    const status = player.status();
    if (status === 'playing') player.pause();
    else if (status === 'ended') player.replay();
    else player.play();
  };
  const pause = toolbarButton('pause', 'Pause', togglePlay);
  const replay = toolbarButton('replay', 'Replay', () => player.replay());
  const setPauseLabel = textSetter(pause);
  return {
    node: el('div', { class: 'tools' }, pause, replay),
    update() {
      setPauseLabel(player.status() === 'playing' ? 'Pause' : 'Play');
    },
  };
}

function createRotateTool(player: Player, viewPane?: PaneId): View<DemoState> {
  const node = toolbarButton('rotate', 'Rotate now', () => player.triggerRotation(viewPane));
  const setOff = attributeSetter(node, 'aria-disabled');
  return {
    node,
    update(state) {
      const canRotate = viewPane
        ? canStartRotation(state.panes[viewPane])
        : pickRotationTarget(state) !== null;
      setOff(String(!canRotate));
    },
  };
}

type Moment = 'prompt' | 'start' | 'done' | 'none';

function momentOf(pane: PaneState): Moment {
  if (pane.phase === 'pending') return 'prompt';
  if (pane.phase === 'rotated') return 'done';
  return isRunning(pane) ? 'start' : 'none';
}

function createLiveRegion() {
  const node = el('p', {
    class: 'sr-only',
    role: 'status',
    'aria-live': 'polite',
    'data-testid': 'corc-live',
  });
  const setText = textSetter(node);
  let moments: Record<string, Moment> | null = null;
  return {
    node,
    update(state: DemoState) {
      const panes = Object.values(state.panes);
      const now = Object.fromEntries(panes.map((pane) => [pane.id, momentOf(pane)]));
      const before = moments ?? now;
      const changed = panes.filter((pane) => before[pane.id] !== now[pane.id]);
      moments = now;
      if (changed.length === 0) return;
      const speak = (pane: PaneState) => (pane.banner ? [`${pane.label}: ${pane.banner.text}`] : []);
      setText(changed.flatMap(speak).join(' '));
    },
  };
}

interface Layout {
  nodes: HTMLElement[];
  parts: View<DemoState>[];
  start?: () => void;
  stop?: () => void;
}

function desktopLayout(state: DemoState, player: Player, hasAvatar: boolean): Layout {
  const play = createPlayTools(player);
  const rotate = createRotateTool(player);
  const onRotate = (id: PaneId) => player.triggerRotation(id);
  const views = new Map(
    Object.values(state.panes).map((pane) => [pane.id, createPaneView(pane, { onRotate })]),
  );
  const panes = [...views.values()];
  const messages = createMessagesView();
  const grid = el('div', { class: 'grid', 'data-testid': 'corc-grid' }, ...panes.map((p) => p.node));
  const desktop = createDesktop(state, {
    controls: play.node,
    tools: rotate.node,
    body: [grid, messages.node],
    hasAvatar,
  });
  const { frog } = desktop;
  const parts = [play, rotate, ...panes, messages, desktop];
  if (!frog) return { nodes: [desktop.node], parts, start: desktop.start, stop: desktop.stop };

  const showPane = (id: PaneId): void => {
    desktop.restore();
    const { node } = views.get(id)!;
    node.tabIndex = -1;
    node.focus({ preventScroll: true });
  };
  const bubble = createBubble({ desktop, frog, player, onShowPane: showPane });
  const stopMoods = followStory(player, bubble.playStoryMood);
  return {
    nodes: [desktop.node],
    parts: [...parts, bubble],
    start: desktop.start,
    stop() {
      stopMoods();
      bubble.stop();
      desktop.stop();
    },
  };
}

function singleLayout(
  state: DemoState,
  player: Player,
  viewPane: PaneId,
  hasAvatar: boolean,
): Layout {
  const play = createPlayTools(player);
  const rotate = createRotateTool(player, viewPane);
  play.node.append(rotate.node);
  const pane = createPaneView(state.panes[viewPane], { hasNote: true });
  const thread = createThreadView(viewPane, state);
  const title = el('h1', {}, 'Corc ', el('span', {}, '· scripted demo'));
  const about = el('p', {}, 'A web recreation of a native Mac app, with invented data.');
  const frog = hasAvatar ? createTapFrog() : null;
  const bubble = frog && createPhoneBubble({ frog, player, viewPane });
  return {
    nodes: [
      el('div', { class: 'toolbar' }, el('div', {}, title, about), ...(frog ? [frog.element] : [])),
      ...(bubble ? [bubble.node] : []),
      pane.node,
      thread.node,
      play.node,
      el('p', { class: 'footnote' }, 'Open on a larger screen for the full demo.'),
    ],
    parts: [play, rotate, pane, thread, ...(bubble ? [bubble] : [])],
    start: bubble?.start,
    stop: bubble?.stop,
  };
}

export function mountDemo(root: HTMLElement, player: Player, opts: MountOptions = {}): () => void {
  const first = player.getState();
  const live = createLiveRegion();
  const hasAvatar = opts.hasAvatar ?? false;
  const { nodes, parts, start, stop } = opts.viewPane
    ? singleLayout(first, player, opts.viewPane, hasAvatar)
    : desktopLayout(first, player, hasAvatar);
  const setPosition = attributeSetter(root, 'data-position-ms');
  const setStatus = attributeSetter(root, 'data-status');

  const update = (state: DemoState): void => {
    setPosition(String(Math.floor(state.atMs)));
    setStatus(player.status());
    for (const part of [...parts, live]) part.update(state);
  };
  update(first);
  root.replaceChildren(...nodes, live.node);
  start?.();
  const unsubscribe = player.subscribe(update);

  let frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(() => {
      root.dataset.ready = 'true';
      opts.onReady?.();
    });
  });

  return () => {
    cancelAnimationFrame(frame);
    unsubscribe();
    stop?.();
    root.replaceChildren();
    delete root.dataset.ready;
  };
}
