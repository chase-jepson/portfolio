import { findRecognizer } from './recognizer.ts';
import { SPEECH_LANG } from './speech.ts';
import { foldAccents } from './text.ts';

export const SILENCE_BEFORE_MS = 3000;
export const SILENCE_AFTER_MS = 1200;
export const HARD_LIMIT_MS = 12_000;
export const START_LIMIT_MS = 30_000;

function normalizeSpoken(text: string): string {
  return foldAccents(text)
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchesSpoken(target: string, heard: string): boolean {
  const wanted = normalizeSpoken(target);
  return wanted !== '' && normalizeSpoken(heard).includes(wanted);
}

export type ListenResult = { kind: 'heard'; text: string } | { kind: 'silence' } | { kind: 'blocked' } | { kind: 'failed' };

export interface Listener {
  listen(onPartial: (text: string) => void, onStart?: () => void): Promise<ListenResult>;
  stop(): void;
}

interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
}
type RecognitionClass = new () => Recognition;

const BLOCKED_ERRORS: readonly string[] = ['not-allowed', 'service-not-allowed'];

const SILENCE: ListenResult = { kind: 'silence' };
const FAILED: ListenResult = { kind: 'failed' };

function resultOfError(error: string): ListenResult {
  if (BLOCKED_ERRORS.includes(error)) return { kind: 'blocked' };
  return error === 'no-speech' ? SILENCE : FAILED;
}

export function createListener(win: Window): Listener | null {
  const Recognizer = findRecognizer<RecognitionClass>(win);
  if (Recognizer === undefined) return null;

  let stopCurrent = () => {};

  const listen: Listener['listen'] = (onPartial, onStart) => {
    stopCurrent();
    return new Promise((resolve) => {
      let text = '';
      let isSettled = false;
      let recognition: Recognition | null = null;
      let quiet: ReturnType<typeof setTimeout> | undefined;
      let limit: ReturnType<typeof setTimeout> | undefined;

      const settle = (outcome: ListenResult) => {
        if (isSettled) return;
        isSettled = true;
        clearTimeout(quiet);
        clearTimeout(limit);
        stopCurrent = () => {};
        try {
          recognition?.abort();
        } catch {
        }
        resolve(text !== '' ? { kind: 'heard', text } : outcome);
      };
      const endAfter = (ms: number) => {
        clearTimeout(quiet);
        quiet = setTimeout(() => settle(SILENCE), ms);
      };

      stopCurrent = () => settle(SILENCE);
      limit = setTimeout(() => settle(FAILED), START_LIMIT_MS);
      try {
        recognition = new Recognizer();
        recognition.lang = SPEECH_LANG;
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.onstart = () => {
          if (isSettled) return;
          clearTimeout(limit);
          limit = setTimeout(() => settle(SILENCE), HARD_LIMIT_MS);
          endAfter(SILENCE_BEFORE_MS);
          onStart?.();
        };
        recognition.onresult = ({ results }) => {
          if (isSettled) return;
          const heard = Array.from(results, (parts) => parts[0].transcript).join(' ').replace(/\s+/g, ' ').trim();
          if (heard === '') return;
          text = heard;
          endAfter(SILENCE_AFTER_MS);
          onPartial(text);
        };
        recognition.onerror = ({ error }) => settle(resultOfError(error));
        recognition.onend = () => settle(SILENCE);
        recognition.start();
      } catch (error) {
        console.warn('Chido demo: the browser could not start listening.', error);
        settle(FAILED);
      }
    });
  };

  return { listen, stop: () => stopCurrent() };
}
