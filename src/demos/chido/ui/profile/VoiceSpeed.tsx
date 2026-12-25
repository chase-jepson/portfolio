import type { SpeedId } from '../../lib/profile.ts';
import type { TabProps } from '../app/tabs.ts';
import { SpeakerIcon } from './profile-icons.tsx';

const LABEL: Record<SpeedId, string> = { slow: 'Slow', normal: 'Normal', fast: 'Fast' };
const SPEEDS = Object.keys(LABEL) as SpeedId[];
const PREVIEW = '¿Qué onda, cómo estás?';

export function VoiceSpeed({ store }: TabProps) {
  const { profile, updateProfile, speech } = store;
  return (
    <section>
      <h2 class="group-title" id="speed-title">
        Default Speed
      </h2>
      <div class="group">
        <div class="segments" role="radiogroup" aria-labelledby="speed-title">
          {SPEEDS.map((speed) => (
            <label key={speed}>
              <input
                type="radio"
                name="speed"
                checked={speed === profile.speed}
                onChange={() => updateProfile((p) => ({ ...p, speed }))}
              />
              {LABEL[speed]}
            </label>
          ))}
        </div>
        {speech.hasVoice ? (
          <button type="button" class="preview" onClick={() => void speech.play(PREVIEW, 'tap')}>
            <SpeakerIcon /> Preview Speed
          </button>
        ) : (
          <p class="small group-note">No Mexican Spanish voice in this browser, so there’s nothing to preview.</p>
        )}
        <div role="status">
          {speech.hasVoice && !speech.canPlay && <p class="small group-note">The sound didn’t play. Try it again.</p>}
        </div>
      </div>
    </section>
  );
}
