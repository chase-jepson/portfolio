export const SPEEDS = [1, 1.25, 1.5, 2] as const;
export type Speed = (typeof SPEEDS)[number];

export const nextSpeed = (speed: Speed): Speed => SPEEDS[SPEEDS.indexOf(speed) + 1] ?? SPEEDS[0];

export function timeText(seconds: number): string {
  const whole = Math.floor(Math.max(0, seconds || 0));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

export type PlayerAction = 'play' | 'mute' | 'captions' | 'fullScreen';

const KEYS: Readonly<Record<string, PlayerAction>> = { ' ': 'play', k: 'play', m: 'mute', c: 'captions', f: 'fullScreen' };

type KeyPress = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'repeat'>;

export function keyAction(press: KeyPress, isOnButton: boolean): PlayerAction | null {
  if (press.ctrlKey || press.metaKey || press.altKey || press.repeat) return null;
  if (press.key === ' ' && isOnButton) return null;
  return KEYS[press.key.toLowerCase()] ?? null;
}

const SEEK_STEP = 5;
const SEEK_KEYS: Readonly<Record<string, number>> = {
  ArrowRight: SEEK_STEP,
  ArrowUp: SEEK_STEP,
  ArrowLeft: -SEEK_STEP,
  ArrowDown: -SEEK_STEP,
};

export function seekTarget(key: string, time: number, duration: number): number | null {
  const step = SEEK_KEYS[key];
  return step === undefined ? null : Math.min(duration, Math.max(0, time + step));
}

type PhoneVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

export function fullScreenKind(video: PhoneVideo): 'player' | 'video' | null {
  if (document.fullscreenEnabled) return 'player';
  return video.webkitEnterFullscreen ? 'video' : null;
}

export async function toggleFullScreen(player: HTMLElement, video: PhoneVideo): Promise<void> {
  if (document.fullscreenElement) await document.exitFullscreen();
  else if (fullScreenKind(video) === 'player') await player.requestFullscreen();
  else video.webkitEnterFullscreen?.();
}
