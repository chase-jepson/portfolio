import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type RefObject } from 'react';
import { isSamePress, type Press } from '../same-press';
import { showCaptions } from './captions';
import { fullScreenKind, nextSpeed, seekTarget, toggleFullScreen, type PlayerAction, type Speed } from './controls';

export type Phase = 'idle' | 'loading' | 'playing' | 'paused' | 'ended' | 'failed' | 'blocked';

export interface PlayerState {
  phase: Phase;
  isOn: boolean;
  time: number;
  duration: number;
  speed: Speed;
  isMuted: boolean;
  hasCaptions: boolean;
  isFullScreen: boolean;
  canFillScreen: boolean;
  loads: number;
  notice: string;
}

export interface Player extends PlayerState {
  frame: RefObject<HTMLDivElement | null>;
  video: RefObject<HTMLVideoElement | null>;
  playButton: RefObject<HTMLButtonElement | null>;
  press: (event: MouseEvent) => void;
  act: (action: PlayerAction) => void;
  changeSpeed: () => void;
  seek: (time: number) => void;
  seekByKey: (key: string) => boolean;
  onCaptionsFailed: () => void;
}

type Values = Omit<PlayerState, 'isOn' | 'canFillScreen'> & {  hasLength: boolean };
type SetValues = (change: (now: Values) => Values) => void;

function useVideoEvents(video: RefObject<HTMLVideoElement | null>, setValues: SetValues): void {
  useEffect(() => {
    const el = video.current;
    if (!el) return;
    const update = (change: Partial<Values>) => setValues((now) => ({ ...now, ...change }));
    const move = (from: readonly Phase[], phase: Phase) =>
      setValues((now) => (from.includes(now.phase) ? { ...now, phase } : now));
    const handlers: Readonly<Record<string, () => void>> = {
      timeupdate: () => update({ time: el.currentTime }),
      durationchange: () => {
        if (Number.isFinite(el.duration)) update({ duration: el.duration, hasLength: true });
      },
      volumechange: () => update({ isMuted: el.muted }),
      play: () => update({ phase: 'loading' }),
      playing: () => update({ phase: 'playing' }),
      waiting: () => move(['playing'], 'loading'),
      pause: () => move(['loading', 'playing'], 'paused'),
      seeking: () => move(['ended'], 'paused'),
      ended: () => update({ phase: 'ended' }),
      error: () => update({ phase: 'failed' }),
    };
    const all = Object.entries(handlers);
    for (const [name, handler] of all) el.addEventListener(name, handler);
    return () => all.forEach(([name, handler]) => el.removeEventListener(name, handler));
  }, []);
}

const isCalledOff = (error: unknown) => error instanceof DOMException && error.name === 'AbortError';

interface Refs {
  frame: RefObject<HTMLDivElement | null>;
  video: RefObject<HTMLVideoElement | null>;
  lastPress: { current: Press | null };
  isFocusDue: { current: boolean };
}
type Actions = Pick<Player, 'press' | 'act' | 'changeSpeed' | 'seek' | 'seekByKey'>;

const isRunning = (el: HTMLVideoElement) => !el.paused && el.error === null;

function actionsOf({ frame, video, lastPress, isFocusDue }: Refs, values: Values, setValues: SetValues): Actions {
  const update = (change: Partial<Values>) => setValues((now) => ({ ...now, ...change }));

  function start(el: HTMLVideoElement): void {
    const isReload = el.error !== null;
    if (isReload) {
      el.load();
      el.currentTime = values.time;
    }
    update({ phase: 'loading', ...(isReload || values.loads === 0 ? { loads: values.loads + 1, notice: '' } : {}) });
    el.play().catch((error: unknown) => {
      if (!isCalledOff(error)) update({ phase: el.error ? 'failed' : 'blocked' });
    });
  }

  function togglePlay(): void {
    if (!video.current) return;
    if (isRunning(video.current)) video.current.pause();
    else start(video.current);
  }

  function press(event: MouseEvent): void {
    const now = event.detail === 0 ? null : { at: event.timeStamp, x: event.clientX, y: event.clientY };
    if (now && isSamePress(lastPress.current, now)) return;
    lastPress.current = now;
    isFocusDue.current = video.current !== null && !isRunning(video.current);
    togglePlay();
  }

  function act(action: PlayerAction): void {
    if (action === 'play') togglePlay();
    if (action === 'mute' && video.current) video.current.muted = !video.current.muted;
    if (action === 'captions') update({ hasCaptions: !values.hasCaptions, notice: '' });
    if (action === 'fullScreen' && frame.current && video.current) {
      toggleFullScreen(frame.current, video.current).catch(() => update({ notice: "This browser didn't open the full screen." }));
    }
  }

  function changeSpeed(): void {
    const speed = nextSpeed(values.speed);
    if (video.current) Object.assign(video.current, { playbackRate: speed, defaultPlaybackRate: speed });
    update({ speed });
  }

  function seek(time: number): void {
    if (video.current) video.current.currentTime = time;
    update({ time });
  }

  function seekByKey(key: string): boolean {
    const target = seekTarget(key, video.current?.currentTime ?? 0, values.duration);
    if (target !== null) seek(target);
    return target !== null;
  }

  return { press, act, changeSpeed, seek, seekByKey };
}

export function usePlayer(seconds: number, isActive: boolean): Player {
  const frame = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const playButton = useRef<HTMLButtonElement>(null);
  const lastPress = useRef<Press | null>(null);
  const isFocusDue = useRef(false);
  const [values, setValues] = useState<Values>({
    phase: 'idle', time: 0, duration: seconds, hasLength: false, speed: 1, isMuted: false, hasCaptions: true,
    isFullScreen: false, loads: 0, notice: '',
  });
  const isOn = values.phase === 'loading' || values.phase === 'playing';

  useVideoEvents(video, setValues);

  useEffect(() => {
    const onChange = () => setValues((now) => ({ ...now, isFullScreen: document.fullscreenElement === frame.current }));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  useEffect(() => {
    if (video.current) showCaptions(video.current, values.hasCaptions);
  }, [values.hasCaptions, values.loads]);

  useEffect(() => {
    if (isActive) return;
    video.current?.pause();
    if (document.fullscreenElement === frame.current) void document.exitFullscreen();
  }, [isActive]);

  useLayoutEffect(() => {
    if (isOn && isFocusDue.current) playButton.current?.focus();
    if (isOn) isFocusDue.current = false;
  }, [isOn]);

  const kind = video.current ? fullScreenKind(video.current) : 'player';
  return {
    ...values,
    isOn,
    canFillScreen: kind === 'player' || (kind === 'video' && values.hasLength),
    frame,
    video,
    playButton,
    ...actionsOf({ frame, video, lastPress, isFocusDue }, values, setValues),
    onCaptionsFailed: () => setValues((now) => ({ ...now, notice: "The captions didn't load." })),
  };
}
