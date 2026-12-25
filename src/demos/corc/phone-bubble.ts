import { askWords } from './bubble';
import { attributeSetter, el, hiddenSetter, textSetter } from './dom';
import type { FrogView } from './frog';
import type { View } from './pane-view';
import type { Player } from './player';
import { createQuestions, keepFocus } from './question-view';
import type { DemoState, PaneId } from './types';

const CLOSE_NOTE = 'To close this, tap Corc again.';
const SIGN = { closed: 'Ask me', open: 'Close' };

export function createTapFrog(): FrogView {
  const sign = el('span', { class: 'cue', 'aria-hidden': 'true' });
  const element = el(
    'button',
    {
      class: 'tap-frog',
      type: 'button',
      title: 'Ask Corc a question',
      'data-testid': 'corc-frog',
    },
    sign,
    el('span', { class: 'avatar-slot', 'data-testid': 'corc-avatar-slot' }),
  );
  const setWords = attributeSetter(sign, 'data-words');
  const setName = attributeSetter(element, 'aria-label');
  const setState = attributeSetter(element, 'aria-expanded');
  const setExpanded = (isExpanded: boolean): void => {
    const words = isExpanded ? SIGN.open : SIGN.closed;
    setWords(words);
    setName(`Corc: ${words}`);
    setState(String(isExpanded));
  };
  setExpanded(false);
  return {
    element,
    onClick: (handler) => element.addEventListener('click', handler),
    focus: () => element.focus({ preventScroll: true }),
    setExpanded,
  };
}

export interface PhoneBubble extends View<DemoState> {
  start(): void;
  stop(): void;
}

export function createPhoneBubble(deps: {
  frog: FrogView;
  player: Player;
  viewPane: PaneId;
}): PhoneBubble {
  const { frog, player, viewPane } = deps;
  const listeners = new AbortController();
  frog.onClick(() => player.waitForVisitor());
  const questions = createQuestions({
    frog,
    player,
    closeNote: CLOSE_NOTE,
    onChange: () =>
      keepFocus(node, frog, () => {
        questions.show();
        node.hidden = questions.current() === null;
      }),
  });
  const ask = el('p', { class: 'bubble ask', hidden: '', 'data-testid': 'corc-bubble-ask' });
  const node = el(
    'div',
    { class: 'talk', hidden: '' },
    el('div', { class: 'bubble', 'data-testid': 'corc-bubble' }, questions.node),
    ask,
  );
  const setAsk = textSetter(ask);
  const setAskHidden = hiddenSetter(ask);

  return {
    node,
    update(state) {
      const { label, ctxPct, phase } = state.panes[viewPane];
      setAskHidden(phase !== 'pending');
      if (phase === 'pending') setAsk(askWords(label, ctxPct));
    },
    start() {
      node.parentElement!.addEventListener(
        'click',
        ({ target }) => {
          const isInside = [node, frog.element].some((each) => each.contains(target as Node));
          if (!isInside) questions.send({ type: 'escape' });
        },
        { signal: listeners.signal },
      );
    },
    stop() {
      questions.stop();
      listeners.abort();
    },
  };
}
