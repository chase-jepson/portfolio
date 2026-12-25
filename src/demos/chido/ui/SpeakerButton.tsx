import { SpeakerIcon } from './icons.tsx';
import type { Speech } from './useSpeech.ts';

export function SpeakerButton({ text, speech }: { text: string; speech: Speech }) {
  if (!speech.canPlay) return null;
  return (
    <button type="button" class="speaker" aria-label="Play the Spanish" onClick={() => void speech.play(text, 'tap')}>
      <SpeakerIcon />
    </button>
  );
}
