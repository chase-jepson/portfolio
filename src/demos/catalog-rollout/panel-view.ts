import { doublePressCheck } from '../double-press?own';
import { DECISIONS, type Decision } from './data';
import { frameOf, type Action, type RunState } from './run';
import { captionAt } from './story';
import { setText } from './svg';
import { WORDS } from './words';

type Dispatch = (action: Action) => void;
type IsSecondHalf = ReturnType<typeof doublePressCheck>;

function mainAction({ mode, isCalm }: RunState): { label: string; action: Action } {
  if (mode === 'paused') return isCalm ? { label: WORDS.step, action: { type: 'step' } } : { label: WORDS.resume, action: { type: 'resume' } };
  if (mode === 'poster' || mode === 'closing' || mode === 'done') {
    const label = mode === 'poster' ? WORDS.start : WORDS.again;
    return { label, action: { type: isCalm ? 'step' : 'start' } };
  }
  return { label: WORDS.pause, action: { type: 'pause' } };
}

function createDecision(root: HTMLElement, decision: Decision, dispatch: Dispatch, say: (text: string) => void, isSecondHalf: IsSecondHalf) {
  const section = root.querySelector<HTMLElement>(`[data-decision="${decision.id}"]`)!;
  const heading = section.querySelector('h2')!;
  const next = section.querySelector<HTMLButtonElement>('[data-act="next"]')!;
  const items = decision.options.map((option) => {
    const item = section.querySelector<HTMLElement>(`[data-option="${option.id}"]`)!;
    const button = item.querySelector('button')!;
    button.addEventListener('click', () => dispatch({ type: 'pick', id: option.id }));
    return { option, item, button, tag: item.querySelector('[data-tag]')! };
  });
  const real = items.find(({ option }) => option.isReal)!.option;
  let isRevealed = false;
  next.addEventListener('click', (event) => {
    if (!isSecondHalf(event)) dispatch({ type: isRevealed ? 'goOn' : 'reveal' });
  });

  return (state: RunState, before: RunState): void => {
    const isOpen = state.mode === 'deciding' && state.decision === decision.id;
    const wasOpen = !section.hidden;
    section.hidden = !isOpen;
    if (!isOpen) return;
    isRevealed = state.isRevealed;
    section.dataset.state = state.isRevealed ? 'revealed' : state.picked ? 'picked' : 'open';
    for (const { option, item, button, tag } of items) {
      const isPicked = option.id === state.picked;
      const isRealShown = option.isReal && state.isRevealed;
      button.setAttribute('aria-pressed', String(isPicked));
      item.dataset.show = String(isPicked || isRealShown);
      item.dataset.real = String(isRealShown);
      setText(tag, isRealShown ? (isPicked ? WORDS.yoursAndReal : WORDS.real) : WORDS.yours);
    }
    next.disabled = state.picked === null;
    setText(next, state.isRevealed ? WORDS.goOn : state.picked ? WORDS.reveal : WORDS.choose);

    const picked = items.find(({ option }) => option.id === state.picked)?.option;
    if (!wasOpen) {
      if (document.hasFocus()) heading.focus({ preventScroll: true });
    } else if (state.isRevealed && !before.isRevealed) say(`${WORDS.real}: ${real.label}. ${real.result}`);
    else if (picked && state.picked !== before.picked) say(`${WORDS.yours}: ${picked.label}. ${picked.result}`);
  };
}

export function createPanel(root: HTMLElement, dispatch: Dispatch) {
  const main = root.querySelector<HTMLButtonElement>('[data-act="main"]')!;
  const skip = root.querySelector<HTMLButtonElement>('[data-act="skip"]')!;
  const footer = root.querySelector('footer')!;
  const [title, text] = ['title', 'text'].map((name) => root.querySelector(`[data-${name}]`)!);
  const say = (words: string) => setText(root.querySelector('[data-say]')!, words);
  const isSecondHalf = doublePressCheck();
  const decisions = DECISIONS.map((decision) => createDecision(root, decision, dispatch, say, isSecondHalf));
  let action: Action = { type: 'start' };
  main.addEventListener('click', (event) => {
    if (action.type === 'step' || !isSecondHalf(event)) dispatch(action);
  });
  skip.addEventListener('click', () => {
    dispatch({ type: 'skip' });
    main.focus({ preventScroll: true });
  });

  return {
    update(state: RunState, before: RunState): void {
      const button = mainAction(state);
      action = button.action;
      setText(main, button.label);
      root.dataset.mode = state.mode;
      root.dataset.frozen = String(state.mode === 'deciding' && state.decision === 'outage');
      skip.hidden = state.mode === 'closing' || state.mode === 'done';
      const wasDeciding = before.mode === 'deciding';
      footer.hidden = state.mode === 'deciding';
      for (const update of decisions) update(state, before);
      if (wasDeciding && state.mode !== 'deciding') main.focus({ preventScroll: true });
    },
    caption(state: RunState): void {
      const { day, zoom } = frameOf(state);
      if (state.mode === 'opening' || state.mode === 'deciding') return;
      const isResult = state.mode === 'done' || (state.mode === 'closing' && zoom < 1);
      const words = isResult ? WORDS.done : state.mode === 'poster' ? WORDS.poster : captionAt(day);
      setText(title!, words.title);
      setText(text!, words.text);
    },
  };
}
