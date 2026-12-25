export const SPEECH_LANG = 'es-MX';
export const VOICE_WAIT_MS = 1500;
export const PREFERRED_VOICE = 'Paulina';
export const START_WAIT_MS = 3000;
export const SPEAK_BASE_MS = 3000;
export const SPEAK_PER_CHAR_MS = 150;

const SETTLING_ERRORS: readonly string[] = ['interrupted', 'canceled'];

export interface VoiceLike {
  lang: string;
  name: string;
  localService: boolean;
}

export function isMexicanSpanish(lang: string): boolean {
  return lang.replace('_', '-').toLowerCase() === 'es-mx';
}

export function pickMexicanVoice<V extends VoiceLike>(voices: readonly V[]): V | null {
  const mexican = voices.filter((voice) => isMexicanSpanish(voice.lang));
  return (
    mexican.find((voice) => voice.name.includes(PREFERRED_VOICE)) ??
    mexican.find((voice) => voice.localService) ??
    mexican[0] ??
    null
  );
}

type VoiceSource = Pick<SpeechSynthesis, 'getVoices' | 'addEventListener' | 'removeEventListener'>;

export function waitForVoices(
  synth: VoiceSource,
  timeoutMs: number = VOICE_WAIT_MS,
): Promise<SpeechSynthesisVoice[]> {
  const ready = synth.getVoices();
  if (ready.length > 0) return Promise.resolve(ready);
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      synth.removeEventListener('voiceschanged', finish);
      resolve(synth.getVoices());
    };
    const timer = setTimeout(finish, timeoutMs);
    synth.addEventListener('voiceschanged', finish);
  });
}

export interface Speaker {
  readonly available: boolean;
  speak(text: string, rate?: number): Promise<void>;
  cancel(): void;
  onAvailabilityChange(callback: (available: boolean) => void): () => void;
  dispose(): void;
}

export function speakTimeoutMs(text: string, rate = 1): number {
  return SPEAK_BASE_MS + (text.length * SPEAK_PER_CHAR_MS) / rate;
}

type SpeechWindow = {
  speechSynthesis?: SpeechSynthesis;
  SpeechSynthesisUtterance?: typeof SpeechSynthesisUtterance;
};

const SILENT_SPEAKER: Speaker = {
  available: false,
  speak: () => Promise.resolve(),
  cancel: () => {},
  onAvailabilityChange: () => () => {},
  dispose: () => {},
};

export async function createSpeaker(win: SpeechWindow): Promise<Speaker> {
  const synth = win.speechSynthesis;
  const Utterance = win.SpeechSynthesisUtterance;
  if (!synth || !Utterance) return SILENT_SPEAKER;

  let voice = pickMexicanVoice(await waitForVoices(synth));
  const subscribers = new Set<(available: boolean) => void>();

  const onVoicesChanged = () => {
    const found = pickMexicanVoice(synth.getVoices());
    if (!found || voice) return;
    voice = found;
    synth.removeEventListener('voiceschanged', onVoicesChanged);
    subscribers.forEach((callback) => callback(true));
  };
  if (!voice) synth.addEventListener('voiceschanged', onVoicesChanged);

  let current: { utterance: SpeechSynthesisUtterance; settle: (error?: Error) => void } | null =
    null;

  const isBusy = () => synth.speaking || synth.pending;

  const cancel = () => {
    const previous = current;
    current = null;
    previous?.settle();
    if (isBusy()) synth.cancel();
  };

  const speak = (text: string, rate = 1): Promise<void> => {
    const chosen = voice;
    if (!chosen || text.trim() === '') return Promise.resolve();
    const mustWait = isBusy();
    cancel();
    return new Promise<void>((resolve, reject) => {
      const utterance = new Utterance(text);
      utterance.lang = SPEECH_LANG;
      utterance.voice = chosen;
      utterance.rate = rate;

      let hasStarted = false;
      let isSettled = false;
      const timers: ReturnType<typeof setTimeout>[] = [];
      const settle = (error?: Error) => {
        isSettled = true;
        timers.forEach(clearTimeout);
        if (current?.utterance === utterance) current = null;
        if (error) reject(error);
        else resolve();
      };

      utterance.onstart = () => {
        hasStarted = true;
      };
      utterance.onend = () => settle();
      utterance.onerror = (event) => {
        if (SETTLING_ERRORS.includes(event.error)) settle();
        else settle(new Error(`speech failed: ${event.error}`));
      };

      const totalMs = speakTimeoutMs(text, rate);
      let startChecks = 0;
      const checkStart = () => {
        if (hasStarted || isSettled) return;
        startChecks += 1;
        if (isBusy()) {
          if (startChecks < 2) timers.push(setTimeout(checkStart, START_WAIT_MS));
          return;
        }
        synth.cancel();
        settle(new Error('speech did not start'));
      };

      current = { utterance, settle };
      const begin = () => {
        if (isSettled) return;
        timers.push(setTimeout(checkStart, Math.min(START_WAIT_MS, totalMs)));
        timers.push(setTimeout(() => settle(), totalMs));
        synth.speak(utterance);
      };
      if (mustWait) setTimeout(begin, 0);
      else begin();
    });
  };

  const dispose = () => {
    cancel();
    synth.removeEventListener('voiceschanged', onVoicesChanged);
    subscribers.clear();
  };

  return {
    get available() {
      return voice !== null;
    },
    speak,
    cancel,
    onAvailabilityChange(callback) {
      subscribers.add(callback);
      return () => subscribers.delete(callback);
    },
    dispose,
  };
}
