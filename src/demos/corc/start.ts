import { keepButtonsFromSelecting } from '../double-click-selection';
import { loadAvatar } from './avatar-gate';
import { TICK_MS } from './constants';
import { createPlayer } from './player';
import { mountDemo, type MountOptions } from './render';
import type { Script } from './types';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export function startDemo(opts: Pick<MountOptions, 'viewPane'> = {}): void {
  const root = document.getElementById('corc');
  const data = document.getElementById('corc-script')?.textContent;
  if (!root || !data) throw new Error('the Corc demo page needs #corc and #corc-script');
  const player = createPlayer({
    script: JSON.parse(data) as Script,
    now: () => performance.now(),
    schedule: (tick) => {
      const timer = setTimeout(tick, TICK_MS);
      return () => clearTimeout(timer);
    },
    reducedMotion: matchMedia(REDUCED_MOTION_QUERY).matches,
  });
  mountDemo(root, player, {
    ...opts,
    hasAvatar: root.dataset.avatar === 'on',
    onReady: () => fillAvatarSlot(root, opts.viewPane ? 'phone' : 'desktop'),
  });
  keepButtonsFromSelecting(document);
  let isInView = true;
  const followVisibility = (): void => player.setHidden(document.hidden || !isInView);
  followVisibility();
  document.addEventListener('visibilitychange', followVisibility);
  new IntersectionObserver((entries) => {
    isInView = entries.at(-1)!.isIntersecting;
    followVisibility();
  }).observe(root);
}

function fillAvatarSlot(root: HTMLElement, page: 'desktop' | 'phone'): void {
  const slot = root.querySelector<HTMLElement>('.avatar-slot');
  if (!slot) return;
  void loadAvatar(slot, {
    approved: true,
    page,
    reducedMotion: matchMedia(REDUCED_MOTION_QUERY).matches,
    demoReady: root.dataset.ready === 'true',
  });
  new IntersectionObserver((entries) => {
    slot.toggleAttribute('data-seen', entries.at(-1)!.isIntersecting);
  }).observe(slot);
}
