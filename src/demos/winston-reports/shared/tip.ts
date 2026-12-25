const EDGE = 8;

export interface Tip {
  show: (dot: HTMLElement) => void;
  hide: () => void;
}
interface Size {
  width: number;
  height: number;
}
export type Place = (at: DOMRect, card: Size, view: Size) => { left: number; top: number };

export const underDot: Place = (at, card, view) => ({
  left: Math.min(at.left + 16, view.width - EDGE - card.width),
  top: at.bottom + 10 + card.height > view.height - EDGE ? at.top - 10 - card.height : at.bottom + 10,
});

const FROM_POINTER = 14;
export const byPointer: Place = (at, card, view) => {
  const [x, y] = [at.left + at.width / 2, at.top + at.height / 2];
  const isWide = x + FROM_POINTER + card.width > view.width - EDGE;
  const isLow = y + FROM_POINTER + card.height > view.height - EDGE;
  return { left: isWide ? x - FROM_POINTER - card.width : x + FROM_POINTER, top: isLow ? y - FROM_POINTER - card.height : y + FROM_POINTER };
};

export function startTip(root: HTMLElement, signal: AbortSignal, textOf: (store: string) => string, place: Place = underDot): Tip {
  const card = root.querySelector<HTMLElement>('.wn-tip')!;
  let current: HTMLElement | undefined;
  const show = (dot: HTMLElement, at: DOMRect = dot.getBoundingClientRect()) => {
    if (dot !== current) card.innerHTML = textOf(dot.dataset.store!);
    current = dot;
    card.dataset.on = '';
    const { clientWidth: width, clientHeight: height } = document.documentElement;
    const { left, top } = place(at, { width: card.offsetWidth, height: card.offsetHeight }, { width, height });
    card.style.left = `${Math.max(EDGE, left)}px`;
    card.style.top = `${Math.max(EDGE, top)}px`;
  };
  const hide = () => {
    current = undefined;
    delete card.dataset.on;
  };
  const dotOf = (event: Event) => (event.target as Element).closest?.<HTMLElement>('.wn-dot[data-store]');
  const follow = (event: MouseEvent) => {
    const dot = dotOf(event);
    if (dot) show(dot, place === byPointer ? new DOMRect(event.clientX, event.clientY) : undefined);
    else hide();
  };
  root.addEventListener('mouseover', follow, { signal });
  if (place === byPointer) root.addEventListener('mousemove', (event) => current && follow(event), { signal });
  root.addEventListener('focusin', (event) => {
    const dot = dotOf(event);
    if (dot) show(dot);
    else hide();
  }, { signal });
  root.addEventListener('mouseleave', hide, { signal });
  window.addEventListener('scroll', () => current && show(current), { signal, passive: true });
  return { show, hide };
}
