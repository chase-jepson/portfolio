import { MESSAGE_ROWS } from './constants';
import { attributeSetter, el, hiddenSetter, textSetter } from './dom';
import { STATUS_WORDS, messageStatus } from './labels';
import { messagesOf } from './messages';
import { NO_MESSAGES } from './messages-view';
import type { View } from './pane-view';
import { shownStatus } from './rotation';
import type { DemoState, MessageView, PaneId } from './types';

function createBubble(
  { from, to, body }: MessageView,
  viewPane: PaneId,
  panes: DemoState['panes'],
): View<MessageView> {
  const status = el('span', { class: 'state' });
  const node = el(
    'li',
    { class: 'chat', 'data-direction': from === viewPane ? 'sent' : 'received' },
    el(
      'p',
      { class: 'meta' },
      el('span', { class: 'sender' }, panes[from].label),
      el('span', { class: 'sr-only' }, ` to ${panes[to].label}:`),
      ' ',
      status,
    ),
    el('p', { class: 'text' }, body),
  );
  const setHeld = attributeSetter(node, 'data-held');
  const setStatus = textSetter(status);
  const setState = attributeSetter(status, 'data-state');
  return {
    node,
    update(message) {
      setHeld(String(message.heldReason !== null));
      setStatus(messageStatus(message));
      setState(message.state);
    },
  };
}

function createBubbles(viewPane: PaneId): View<DemoState> {
  const node = el('ul', { role: 'list', 'aria-label': 'Messages', hidden: '' });
  const setHidden = hiddenSetter(node);
  let bubbles = new Map<string, View<MessageView>>();
  const showLatest = (): void => {
    const [first] = [...bubbles.values()].slice(-MESSAGE_ROWS);
    node.style.transform = `translateY(${-(first?.node.offsetTop ?? 0)}px)`;
  };
  new ResizeObserver(showLatest).observe(node);
  return {
    node,
    update(state) {
      const messages = messagesOf(state, viewPane);
      const next = new Map(
        messages.map((message) => [
          message.id,
          bubbles.get(message.id) ?? createBubble(message, viewPane, state.panes),
        ]),
      );
      const isChanged = next.size !== bubbles.size;
      for (const [id, bubble] of bubbles) if (!next.has(id)) bubble.node.remove();
      for (const [id, bubble] of next) if (!bubbles.has(id)) node.append(bubble.node);
      bubbles = next;
      setHidden(messages.length === 0);
      messages.forEach((message, index) => {
        const bubble = next.get(message.id)!;
        bubble.update(message);
        bubble.node.classList.toggle('past', index < messages.length - MESSAGE_ROWS);
      });
      if (isChanged) showLatest();
    },
  };
}

export function createThreadView(viewPane: PaneId, first: DemoState): View<DemoState> {
  const peer = Object.values(first.panes).find(
    ({ id, provider }) => provider === 'claude' && id !== viewPane,
  )!;
  const word = el('span', { class: 'word' });
  const header = el(
    'div',
    { class: 'peer' },
    el('span', { class: 'dot', 'aria-hidden': 'true' }),
    el('h2', { id: 'corc-messages-title' }, el('span', {}, 'Another agent · '), peer.label),
    word,
  );
  const empty = el('p', { class: 'empty' }, NO_MESSAGES);
  const bubbles = createBubbles(viewPane);
  const node = el(
    'section',
    { class: 'messages', 'data-testid': 'corc-messages', 'aria-labelledby': 'corc-messages-title' },
    header,
    empty,
    bubbles.node,
  );
  const setStatus = attributeSetter(header, 'data-status');
  const setWord = textSetter(word);
  const setEmptyHidden = hiddenSetter(empty);
  return {
    node,
    update(state) {
      const now = shownStatus(state.panes[peer.id], state.atMs);
      setStatus(now);
      setWord(STATUS_WORDS[now]);
      setEmptyHidden(messagesOf(state, viewPane).length > 0);
      bubbles.update(state);
    },
  };
}
