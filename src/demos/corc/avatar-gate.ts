import { AVATAR_APPROVED } from './avatar-flag';
import { el } from './dom';
import type { Player } from './player';
import type { DemoState, RotationPhase } from './types';

const AVATAR_SRC = '/demos/corc/avatar/stage/';
const STILL_SRC = '/demos/corc/corc-still.webp';
const READY_MESSAGE = 'corc-avatar-ready';
const READY_LIMIT_MS = 8_000;
const STILL_SIZE = {
  slot: { width: '139', height: '100' },
  compact: { width: '48', height: '48' },
};

export function isAvatarApproved(env: { PUBLIC_CORC_AVATAR_OFF?: string }): boolean {
  return AVATAR_APPROVED && env.PUBLIC_CORC_AVATAR_OFF !== '1';
}

export interface AvatarEnv {
  approved: boolean;
  page: 'desktop' | 'phone';
  reducedMotion: boolean;
  demoReady: boolean;
}

export function shouldLoadAvatar(env: AvatarEnv): boolean {
  return env.approved && env.page === 'desktop' && !env.reducedMotion && env.demoReady;
}

export function stillVariant(env: AvatarEnv): 'slot' | 'compact' | null {
  if (!env.approved || !env.demoReady) return null;
  return env.page === 'phone' ? 'compact' : 'slot';
}

export function loadAvatar(
  slot: HTMLElement,
  env: AvatarEnv,
  signal?: AbortSignal,
): Promise<'loaded' | 'skipped' | 'failed'> {
  const variant = stillVariant(env);
  if (variant === null || signal?.aborted) return Promise.resolve('skipped');
  const still = el('img', { ...STILL_SIZE[variant], alt: '', src: STILL_SRC });
  slot.replaceChildren(still);
  if (!shouldLoadAvatar(env)) return Promise.resolve('skipped');

  return new Promise((resolve) => {
    const frame = el('iframe', {
      sandbox: 'allow-scripts',
      loading: 'lazy',
      title: 'Corc avatar',
      'aria-hidden': 'true',
      tabindex: '-1',
      src: AVATAR_SRC,
    });
    const finish = (result: 'loaded' | 'skipped' | 'failed'): void => {
      clearTimeout(limit);
      window.removeEventListener('message', onMessage);
      signal?.removeEventListener('abort', onAbort);
      if (result === 'loaded') {
        slot.setAttribute('data-live', 'true');
        connectMoods(frame.contentWindow);
      } else {
        frame.remove();
      }
      resolve(result);
    };
    const onMessage = ({ source, data }: MessageEvent): void => {
      if (source === frame.contentWindow && data === READY_MESSAGE) finish('loaded');
    };
    const onAbort = (): void => finish('skipped');
    const limit = setTimeout(() => finish('failed'), READY_LIMIT_MS);
    window.addEventListener('message', onMessage);
    signal?.addEventListener('abort', onAbort);
    slot.append(frame);
  });
}

export type Mood =
  | 'wave'
  | 'notification'
  | 'happy'
  | 'tiny-hop'
  | 'listening'
  | 'thinking'
  | 'talking'
  | 'blink'
  | 'rest';

const LASTING_MOODS: readonly Mood[] = ['listening', 'thinking', 'talking', 'rest'];

let avatar: Window | null = null;
let lastMood: Mood | null = null;

export function playMood(mood: Mood): void {
  lastMood = mood;
  avatar?.postMessage(mood, '*');
}

export function connectMoods(target: Window | null): void {
  avatar = target;
  if (target) playMood(lastMood && LASTING_MOODS.includes(lastMood) ? lastMood : 'wave');
}

export function moodFor(prev: DemoState, next: DemoState): Mood | null {
  const panes = Object.values(next.panes);
  const entered = (phase: RotationPhase): boolean =>
    panes.some((pane) => pane.phase === phase && prev.panes[pane.id].phase !== phase);
  if (entered('pending')) return 'notification';
  if (entered('rotated')) return 'tiny-hop';
  const isAnswered = panes.some(
    (pane) => prev.panes[pane.id].phase === 'pending' && pane.phase !== 'pending',
  );
  return isAnswered ? 'happy' : null;
}

export function followStory(player: Player, play: (mood: Mood) => void = playMood): () => void {
  let state = player.getState();
  let isPaused = player.status() === 'paused';

  return player.subscribe((next) => {
    const [prev, wasPaused] = [state, isPaused];
    state = next;
    isPaused = player.status() === 'paused';
    if (isPaused) {
      if (!wasPaused) play('rest');
      return;
    }
    if (next.atMs < prev.atMs) {
      play('wave');
      return;
    }
    const mood = moodFor(prev, next) ?? (wasPaused ? 'blink' : null);
    if (mood) play(mood);
  });
}
