import type { StoreId } from './data';
import { printed } from './rows';
import { shopperOf, type ShopperId } from './shoppers';
import { START, next, type Action, type State } from './state';
import { bodyView, detailView, inGrams, noteView, receiptView, reelDigits, stampOf, twistView } from './view';
import { noteFor } from './words';

const PRINT_MS = 420;
const LINES_A_PRINT = 14;

export function startDemo(root: HTMLElement) {
  const find = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const isCalm = matchMedia('(prefers-reduced-motion: reduce)');
  let state: State = START;

  function updateReceipt(previous: State) {
    find('[data-body]').innerHTML = bodyView(state, previous);
    const { total, foot } = printed(state);
    find('[data-foot]').textContent = foot;
    find<HTMLButtonElement>('[data-details]').disabled = total === null;
    find('[data-amount]').hidden = total === null;
    find('[data-stamp]').hidden = total !== null;
    find('[data-stamp]').textContent = stampOf(state);
    if (total === null) return;
    find('[data-total]').textContent = `$${total}`;
    const reels = root.querySelectorAll<HTMLElement>('.reel');
    reelDigits(total).forEach((digit, i) => {
      reels[i]!.classList.toggle('off', digit === ' ');
      reels[i]!.style.setProperty('--n', String(Number(digit)));
    });
  }

  function printReceipt() {
    const receipt = find('[data-receipt]');
    receipt.innerHTML = receiptView(state);
    receipt.getAnimations().forEach((animation) => animation.cancel());
    if (isCalm.matches) return;
    receipt.animate([{ transform: 'translateY(-100%)' }, { transform: 'none' }], {
      duration: PRINT_MS,
      easing: `steps(${LINES_A_PRINT}, end)`,
    });
  }

  function showPicked() {
    const list = find('.list');
    const picked = find('.shopper:has(:checked)');
    const left = picked.offsetLeft - (list.clientWidth - picked.offsetWidth) / 2;
    list.scrollTo({ left, behavior: isCalm.matches ? 'auto' : 'smooth' });
  }

  function updateTwist() {
    const button = root.querySelector('[data-twist]');
    const scale = root.querySelector<HTMLInputElement>('[data-scale]');
    const { twist } = shopperOf(state.who);
    if (button && twist) button.textContent = state.isTwisted ? twist.undo : twist.label;
    if (scale) {
      scale.setAttribute('aria-valuetext', inGrams(state.grams));
      find('[data-grams]').textContent = `${state.grams} g`;
    }
  }

  function act(action: Action) {
    const previous = state;
    state = next(state, action);
    if (action.do === 'pick') {
      showPicked();
      printReceipt();
      find('[data-twist-box]').innerHTML = twistView(state);
      find<HTMLInputElement>(`input[name="store"][value="${state.store}"]`).checked = true;
    } else {
      updateReceipt(previous);
      updateTwist();
    }
    const note = noteFor(state, previous, action.do);
    find('[data-note]').innerHTML = noteView(note);
    const { total } = printed(state);
    find('[data-announce]').textContent = `${total ? `Total $${total}` : 'No sale'}. ${note.head}. ${note.line}`;
  }

  root.addEventListener('change', ({ target }) => {
    const { name, value } = target as HTMLInputElement;
    if (name === 'shopper') act({ do: 'pick', who: value as ShopperId });
    if (name === 'store') act({ do: 'switch', store: value as StoreId });
  });
  root.addEventListener('input', ({ target }) => {
    const scale = target as HTMLInputElement;
    if (scale.matches('[data-scale]')) act({ do: 'weigh', grams: Number(scale.value) });
  });
  root.addEventListener('click', ({ target }) => {
    if ((target as Element).closest('[data-details]')) {
      find('[data-lines]').innerHTML = detailView(state);
      find<HTMLDialogElement>('.breakdown').showModal();
    }
    if ((target as Element).closest('[data-twist]')) act({ do: 'twist' });
    if ((target as HTMLInputElement).name === 'shopper' && (target as HTMLInputElement).value === state.who) {
      act({ do: 'pick', who: state.who });
    }
  });
  root.dataset.ready = 'true';
}
