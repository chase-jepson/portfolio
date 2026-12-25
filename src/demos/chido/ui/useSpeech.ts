import { useEffect, useRef, useState } from 'preact/hooks';
import { createSpeaker, type Speaker } from '../lib/speech.ts';

type Trouble = 'none' | 'auto' | 'tap';

export interface Speech {
  hasVoice: boolean;
  canPlay: boolean;
  canAutoPlay: boolean;
  play(text: string, startedBy: 'tap' | 'auto'): Promise<boolean>;
  stop(): void;
  claimNotice(): boolean;
}

export function useSpeech(rate: number): Speech {
  const speaker = useRef<Speaker | null>(null);
  const [hasVoice, setHasVoice] = useState(false);
  const [trouble, setTrouble] = useState<Trouble>('none');
  const hasShownNotice = useRef(false);

  useEffect(() => {
    let isGone = false;
    createSpeaker(window)
      .then((created) => {
        if (isGone) {
          created.dispose();
          return;
        }
        speaker.current = created;
        setHasVoice(created.available);
        created.onAvailabilityChange(setHasVoice);
      })
      .catch((error: unknown) => console.warn('Chido demo: speech is not available.', error));
    return () => {
      isGone = true;
      speaker.current?.dispose();
    };
  }, []);

  return {
    hasVoice,
    canPlay: hasVoice && trouble !== 'tap',
    canAutoPlay: hasVoice && trouble === 'none',
    async play(text, startedBy) {
      try {
        await speaker.current?.speak(text, rate);
        setTrouble('none');
        return true;
      } catch {
        setTrouble(startedBy);
        return false;
      }
    },
    stop: () => speaker.current?.cancel(),
    claimNotice() {
      const isFirst = !hasShownNotice.current;
      hasShownNotice.current = true;
      return isFirst;
    },
  };
}
