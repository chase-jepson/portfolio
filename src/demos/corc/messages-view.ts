import { MESSAGE_ROWS } from './constants';
import { attributeSetter, el, hiddenSetter, textSetter } from './dom';
import { messageStatus } from './labels';
import type { View } from './pane-view';
import type { DemoState, MessageView } from './types';

export const NO_MESSAGES = 'No messages yet. Claude sessions can message each other.';

function createRow(): View<{ message: MessageView | undefined; state: DemoState }> {
  const route = el('span', { class: 'route', 'aria-hidden': 'true' });
  const spokenRoute = el('span', { class: 'sr-only' });
  const status = el('span', { class: 'state' });
  const body = el('span', { class: 'body' });
  const node = el(
    'li',
    { class: 'row', hidden: '' },
    route,
    spokenRoute,
    ' ',
    body,
    ' ',
    status,
  );
  const setHidden = hiddenSetter(node);
  const setRoute = textSetter(route);
  const setSpokenRoute = textSetter(spokenRoute);
  const setBody = textSetter(body);
  const setStatus = textSetter(status);
  const setState = attributeSetter(status, 'data-state');
  return {
    node,
    update({ message, state }) {
      setHidden(!message);
      if (!message) return;
      const from = state.panes[message.from].label;
      const to = state.panes[message.to].label;
      setRoute(`${from} → ${to}`);
      setSpokenRoute(`From ${from} to ${to}:`);
      setBody(message.body);
      setStatus(messageStatus(message));
      setState(message.state);
    },
  };
}

export function createMessagesView(): View<DemoState> {
  const rows = Array.from({ length: MESSAGE_ROWS }, createRow);
  const empty = el('p', { class: 'empty' }, NO_MESSAGES);
  const list = el('ul', { role: 'list' }, ...rows.map((row) => row.node));
  const node = el(
    'section',
    { class: 'messages', 'data-testid': 'corc-messages', 'aria-labelledby': 'corc-messages-title' },
    el(
      'div',
      { class: 'message-list' },
      el('h2', { id: 'corc-messages-title' }, 'Messages'),
      empty,
      list,
    ),
  );
  const setEmptyHidden = hiddenSetter(empty);
  const setListHidden = hiddenSetter(list);
  return {
    node,
    update(state) {
      const latest = state.messages.slice(-MESSAGE_ROWS);
      setEmptyHidden(latest.length > 0);
      setListHidden(latest.length === 0);
      rows.forEach((row, index) => row.update({ message: latest[index], state }));
    },
  };
}
