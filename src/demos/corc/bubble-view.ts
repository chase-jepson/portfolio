import { playMood, type Mood } from './avatar-gate';
import { askWords, doneWords, nextNotice, type Notice } from './bubble';
import { bubbleWidth, placeBubble, type Arrangement } from './bubble-place';
import type { Desktop } from './desktop-view';
import { el, textSetter } from './dom';
import type { FrogView } from './frog';
import type { View } from './pane-view';
import type { Player } from './player';
import { createQuestions, keepFocus } from './question-view';
import type { DemoState, PaneId } from './types';

const NOTICE_WIDTH_PX = 260;
const QUESTION_WIDTH_PX = 320;
const PARTS_GAP_PX = 24;
const WORDS_ID = 'corc-bubble-words';
const CLOSE_NOTE = 'To close this, click Corc again or press Esc.';

function markedButton(name: string, mark: string, label: string, onClick: () => void) {
  const button = el(
    'button',
    { class: name, type: 'button', 'data-testid': `corc-bubble-${name}` },
    el('span', { 'aria-hidden': 'true' }, mark),
    label,
  );
  button.addEventListener('click', onClick);
  return button;
}

function createNoticePart(on: { rotate(): void; later(): void; showPane(): void }) {
  const words = el('p', { id: WORDS_ID, 'data-testid': 'corc-bubble-words' });
  const rotate = markedButton('yes', '✓', 'Rotate', on.rotate);
  const later = markedButton('no', '✗', 'Later', on.later);
  const show = el('button', { class: 'yes', type: 'button', 'data-testid': 'corc-bubble-show' }, 'Show pane');
  show.addEventListener('click', on.showPane);
  const node = el(
    'div',
    { class: 'notice', role: 'group', 'aria-labelledby': WORDS_ID, 'data-testid': 'corc-bubble-notice' },
    words,
    el('div', { class: 'choices' }, rotate, later, show),
  );
  const setWords = textSetter(words);
  return {
    node,
    update(notice: Notice, state: DemoState) {
      node.hidden = notice === null;
      if (!notice) return;
      const { label } = state.panes[notice.pane];
      const isAsk = notice.kind === 'ask';
      setWords(isAsk ? askWords(label, notice.pct) : doneWords(label));
      rotate.hidden = later.hidden = !isAsk;
      show.hidden = isAsk;
    },
  };
}

export interface BubbleView extends View<DemoState> {
  playStoryMood(mood: Mood): void;
  stop(): void;
}

export function createBubble(deps: {
  desktop: Desktop;
  frog: FrogView;
  player: Player;
  onShowPane: (id: PaneId) => void;
}): BubbleView {
  const { desktop, frog, player, onShowPane } = deps;
  let notice: Notice = null;
  let state = player.getState();
  let arrangement: Arrangement | null = null;
  const listeners = new AbortController();

  const noticePart = createNoticePart({
    rotate: () => withPane((id) => player.triggerRotation(id)),
    later: () => withPane((id) => player.askLater(id)),
    showPane: () => withPane(onShowPane),
  });
  const questions = createQuestions({ frog, player, closeNote: CLOSE_NOTE, onChange: () => draw() });
  const node = el(
    'div',
    { class: 'bubble', hidden: '', 'data-testid': 'corc-bubble' },
    noticePart.node,
    questions.node,
  );
  frog.element.append(node);

  function withPane(act: (id: PaneId) => void): void {
    if (!notice) return;
    const { pane } = notice;
    desktop.touch();
    frog.focus();
    act(pane);
  }

  const place = (): void => {
    const space = desktop.bubbleSpace();
    if (node.hidden || !space) return;
    const { frog: at, room } = space;
    const isAsked = questions.current() !== null;
    const width = bubbleWidth(at, isAsked ? QUESTION_WIDTH_PX : NOTICE_WIDTH_PX, room);
    node.style.width = `${width}px`;
    node.style.maxHeight = `${room.bottom - room.top}px`;
    const hasBoth = notice !== null && isAsked;
    node.toggleAttribute('data-both', hasBoth);
    const above = hasBoth ? noticePart.node.offsetHeight + PARTS_GAP_PX : 0;
    node.style.setProperty('--above', `${above}px`);
    const placed = placeBubble(at, { width, height: node.offsetHeight }, room, arrangement);
    arrangement = placed;
    node.style.transform = `translate(${placed.x - at.x}px, ${placed.y - at.y}px)`;
  };

  const draw = (): void =>
    keepFocus(node, frog, () => {
      noticePart.update(notice, state);
      questions.show();
      node.hidden = !notice && !questions.current();
      if (node.hidden) arrangement = null;
      place();
    });

  const follow = (): void => {
    const next = nextNotice(notice, state, desktop.getState());
    if (next === notice) return;
    notice = next;
    draw();
    node.scrollTop = 0;
  };

  const unsubscribe = desktop.subscribe(({ hasTouched }) => {
    if (hasTouched) player.waitForVisitor();
    follow();
    place();
  });
  node.addEventListener('pointermove', ({ movementX, movementY }) => {
    if (movementX !== 0 || movementY !== 0) desktop.touch();
  });
  node.addEventListener('focusin', () => desktop.touch());
  document.addEventListener(
    'pointerdown',
    ({ target }) => {
      if (!frog.element.contains(target as Node)) questions.send({ type: 'clickAway' });
    },
    { signal: listeners.signal },
  );

  return {
    node,
    playStoryMood: (mood) => playMood(mood === 'blink' ? questions.restingMood() : mood),
    update(next) {
      state = next;
      follow();
    },
    stop() {
      questions.stop();
      unsubscribe();
      listeners.abort();
    },
  };
}
