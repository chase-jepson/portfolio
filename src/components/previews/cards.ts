import { onPause } from './pause';
import { load, rest, show } from './scene-box';

const NEAR = '100% 0px';
const IN_VIEW = 0.6;
const WHOLE = 0.98;
const SETTLE_MS = 120;
const TURN_MS = 4600;

const boxes = [...document.querySelectorAll<HTMLElement>('.scene-box[data-scene]')];
const canHover = matchMedia('(hover: hover) and (pointer: fine)');
let isPaused = false;
let chosen: HTMLElement | undefined;
let playing: HTMLElement | undefined;
let isTurnOver = true;
let played: ReadonlySet<HTMLElement> = new Set();
let settleTimer = 0;
let turnTimer = 0;

function shareOf(box: HTMLElement): number {
  const { top, bottom, height } = box.getBoundingClientRect();
  return height === 0 ? 0 : Math.max(0, Math.min(bottom, innerHeight) - Math.max(top, 0)) / height;
}

const fromMiddle = (box: HTMLElement) => {
  const { top, bottom } = box.getBoundingClientRect();
  return Math.abs((top + bottom - innerHeight) / 2);
};

function next(): HTMLElement | undefined {
  const inView = boxes.filter((box) => shareOf(box) >= IN_VIEW);
  if (chosen && inView.includes(chosen)) return chosen;
  if (!canHover.matches) return inView.toSorted((a, b) => fromMiddle(a) - fromMiddle(b))[0];
  if (playing && !isTurnOver && inView.includes(playing)) return playing;
  return inView
    .filter((box) => shareOf(box) >= WHOLE && !played.has(box))
    .toSorted((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))[0];
}

function choose() {
  if (isPaused || document.hidden) return;
  played = new Set([...played].filter((box) => shareOf(box) >= IN_VIEW));
  const box = next();
  if (box === playing) return;
  if (playing) rest(playing);
  playing = box;
  clearTimeout(turnTimer);
  if (!box) return;
  played = new Set([...played, box]);
  isTurnOver = false;
  void show(box, true).then(() => {
    if (playing !== box) return;
    clearTimeout(turnTimer);
    turnTimer = window.setTimeout(() => {
      isTurnOver = true;
      choose();
    }, TURN_MS);
  });
}

function settle() {
  clearTimeout(settleTimer);
  settleTimer = window.setTimeout(choose, SETTLE_MS);
}

function showNear() {
  const timers = new Map<Element, number>();
  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      const box = target as HTMLElement;
      clearTimeout(timers.get(box));
      if (isIntersecting) timers.set(box, window.setTimeout(() => void (box === playing ? load(box) : show(box, false)), SETTLE_MS));
    }
  }, { rootMargin: NEAR });
  boxes.forEach((box) => observer.observe(box));
}

function follow(box: HTMLElement) {
  const card = box.closest('li') ?? box;
  const take = () => {
    chosen = box;
    settle();
  };
  const leave = () => {
    if (chosen === box) chosen = undefined;
    settle();
  };
  card.addEventListener('pointerenter', ({ pointerType }) => pointerType !== 'touch' && take());
  card.addEventListener('pointerleave', ({ pointerType }) => pointerType !== 'touch' && leave());
  card.addEventListener('focusin', take);
  card.addEventListener('focusout', leave);
}

function start() {
  showNear();
  boxes.forEach(follow);
  const observer = new IntersectionObserver(settle, { threshold: [0, IN_VIEW, WHOLE] });
  boxes.forEach((box) => observer.observe(box));
  addEventListener('scroll', settle, { passive: true });
  document.addEventListener('visibilitychange', settle);
}

onPause((isNowPaused) => {
  isPaused = isNowPaused;
  if (playing) rest(playing);
  playing = undefined;
  played = new Set();
  clearTimeout(turnTimer);
  choose();
});

if (document.readyState === 'complete') start();
else addEventListener('load', start, { once: true });
