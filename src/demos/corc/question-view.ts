import answers from './answers.json';
import { playMood, type Mood } from './avatar-gate';
import { questionReducer, talkingMs, type Question, type QuestionEvent } from './bubble';
import { attributeSetter, el, textSetter } from './dom';
import type { FrogView } from './frog';
import type { Player } from './player';

const THINKING_MS = 1_400;
const TITLE_ID = 'corc-bubble-title';
const FIELD_TITLE = 'Ask Corc a question';
const FIELD_NOTE =
  "This demo has no live AI. It knows only these four questions, and the answers are based on the app’s own help.";

function createQuestionPart(send: (event: QuestionEvent) => void, closeNote: string) {
  const title = el('p', { class: 'title', id: TITLE_ID });
  const buttons = answers.map(({ question }, index) => {
    const button = el('button', { type: 'button' }, question);
    button.addEventListener('click', () => send({ type: 'pick', question: index }));
    return button;
  });
  const field = el(
    'div',
    { 'data-testid': 'corc-bubble-field' },
    el('div', { class: 'questions' }, ...buttons),
    el('p', { class: 'small' }, FIELD_NOTE),
  );
  const reply = el('p', { class: 'reply', role: 'status', 'data-testid': 'corc-bubble-reply' });
  const again = el(
    'button',
    { class: 'again', type: 'button', 'data-testid': 'corc-bubble-again' },
    'Ask another question',
  );
  again.addEventListener('click', () => send({ type: 'askAnother' }));
  const after = el('div', {}, again, el('p', { class: 'small' }, closeNote));
  const node = el(
    'div',
    {
      class: 'question',
      role: 'group',
      tabindex: '-1',
      'aria-labelledby': TITLE_ID,
      'data-testid': 'corc-bubble-question',
    },
    title,
    field,
    reply,
    after,
  );
  const setKind = attributeSetter(node, 'data-kind');
  const setTitle = textSetter(title);
  const setReply = textSetter(reply);
  let picked = 0;
  return {
    node,
    focusField: () => buttons[picked]!.focus({ preventScroll: true }),
    update(question: Question) {
      const isPicked = question?.kind === 'thinking' || question?.kind === 'answer';
      if (isPicked) picked = question.question;
      if (!question) picked = 0;
      node.hidden = question === null;
      setKind(question?.kind ?? '');
      setTitle(isPicked ? answers[picked]!.question : FIELD_TITLE);
      field.hidden = isPicked;
      setReply(!isPicked ? '' : question.kind === 'thinking' ? 'Thinking…' : answers[picked]!.answer);
      after.hidden = question?.kind !== 'answer';
    },
  };
}

export function keepFocus(node: HTMLElement, frog: FrogView, change: () => void): void {
  const focused = document.activeElement;
  const hadFocus = node.contains(focused);
  change();
  if (hadFocus && focused!.getClientRects().length === 0) frog.focus();
}

export interface Questions {
  node: HTMLElement;
  current(): Question;
  send(event: QuestionEvent): void;
  show(): void;
  restingMood(): Mood;
  stop(): void;
}

export function createQuestions(deps: {
  frog: FrogView;
  player: Player;
  closeNote: string;
  onChange: () => void;
}): Questions {
  const { frog, player, closeNote, onChange } = deps;
  let question: Question = null;
  let timer = 0;
  const listeners = new AbortController();
  const part = createQuestionPart((event) => send(event), closeNote);

  const restingMood = (): Mood => {
    if (question?.kind === 'field') return 'listening';
    if (question?.kind === 'thinking') return 'thinking';
    return player.status() === 'paused' ? 'rest' : 'blink';
  };

  function send(event: QuestionEvent): void {
    const next = questionReducer(question, event);
    if (next === question) return;
    question = next;
    onChange();
    window.clearTimeout(timer);
    playMood(question?.kind === 'answer' ? 'talking' : restingMood());
    if (question?.kind === 'field') {
      part.focusField();
    } else if (question?.kind === 'thinking') {
      part.node.focus({ preventScroll: true });
      timer = window.setTimeout(() => send({ type: 'answer' }), THINKING_MS);
    } else if (question?.kind === 'answer') {
      const { answer } = answers[question.question]!;
      timer = window.setTimeout(() => playMood(restingMood()), talkingMs(answer));
    }
  }

  frog.onClick(() => {
    send({ type: 'clickFrog' });
    if (!question) frog.focus();
  });
  document.addEventListener(
    'keydown',
    ({ key }) => {
      if (key === 'Escape' && !document.querySelector(':popover-open')) send({ type: 'escape' });
    },
    { signal: listeners.signal },
  );

  return {
    node: part.node,
    current: () => question,
    send,
    show() {
      part.update(question);
      frog.setExpanded(question !== null);
    },
    restingMood,
    stop() {
      window.clearTimeout(timer);
      listeners.abort();
    },
  };
}
