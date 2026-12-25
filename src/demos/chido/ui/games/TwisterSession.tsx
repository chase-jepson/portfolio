import { useState } from 'preact/hooks';
import {
  TWISTER_XP,
  formatClock,
  twisterSteps,
  withBest,
  wordsToPractice,
  type Rating,
  type Twister,
  type TwisterStep,
} from '../../lib/twisters.ts';
import { DoneIcon } from '../app/app-icons.tsx';
import { ScreenHeader } from '../app/ScreenHeader.tsx';
import type { AppStore } from '../app/useAppStore.ts';
import { SpeakerButton } from '../SpeakerButton.tsx';
import type { Speech } from '../useSpeech.ts';
import { Guide } from './Guide.tsx';
import { RatingButtons } from './RatingButtons.tsx';
import { SpeedRound } from './SpeedRound.tsx';
import { useScreenStart } from './useScreenStart.ts';

function Progress({ steps, index }: { steps: readonly TwisterStep[]; index: number }) {
  const sayCount = steps.filter(({ kind }) => kind !== 'speed').length;
  const parts = [
    { label: 'Say It', start: 0, count: sayCount },
    { label: 'Speed', start: sayCount, count: steps.length - sayCount },
  ];
  const step = index + 1;
  return (
    <div
      class="tt-progress"
      role="progressbar"
      aria-label="Progress"
      aria-valuemin={1}
      aria-valuemax={steps.length}
      aria-valuenow={step}
      aria-valuetext={`Card ${step} of ${steps.length}`}
    >
      {parts.map(({ label, start, count }) => {
        const done = Math.min(Math.max(step - start, 0), count);
        return (
          <span key={label} class={done > 0 && step <= start + count ? 'is-on' : undefined} style={{ flexGrow: count }}>
            <i>
              <i style={{ transform: `scaleX(${done / count})` }} />
            </i>
            {label}
          </span>
        );
      })}
    </div>
  );
}

interface SayCardProps {
  step: Extract<TwisterStep, { kind: 'word' | 'phrase' }>;
  twister: Twister;
  speech: Speech;
  onRate(rating: Rating): void;
}

function SayCard({ step, twister, speech, onRate }: SayCardProps) {
  const heading = useScreenStart();
  const isWord = step.kind === 'word';
  return (
    <section class="card tt-card" data-step={step.kind}>
      <div class="tt-top">
        <p class="tt-kicker">Say it out loud, then rate yourself</p>
        <SpeakerButton text={step.text} speech={speech} />
      </div>
      <h2 ref={heading} tabIndex={-1}>
        <span class={isWord ? 'tt-word' : 'tt-phrase'} lang="es-MX">
          {step.text}
        </span>
      </h2>
      {isWord ? (
        <p class="tt-guide">
          Part of: <span lang="es-MX">{twister.es}</span>
        </p>
      ) : (
        <Guide phonetic={twister.phonetic} />
      )}
      <p class="tt-meaning">{twister.en}</p>
      <RatingButtons onRate={onRate} />
    </section>
  );
}

interface EndProps {
  twister: Twister;
  practiced: number;
  xp: number;
  again: readonly string[];
  best: number | undefined;
  onList(): void;
  onExit(): void;
}

function SessionEnd({ twister, practiced, xp, again, best, onList, onExit }: EndProps) {
  const heading = useScreenStart();
  return (
    <div class="game-end" data-twister-end={twister.id}>
      <span class="end-mark is-good">
        <DoneIcon />
      </span>
      <h2 ref={heading} tabIndex={-1}>
        Session complete
      </h2>
      <p class="end-count number">
        {practiced} {practiced === 1 ? 'item' : 'items'} practiced
      </p>
      <p class="end-xp number">+{xp} XP</p>
      {best !== undefined && <p class="end-meaning">Your best time: {formatClock(best)}</p>}
      {again.length > 0 && (
        <p class="end-meaning" data-practice-more>
          Keep practicing: <span lang="es-MX">{again.join(', ')}</span>
        </p>
      )}
      <div class="end-actions">
        <button type="button" class="primary" onClick={onList}>
          More twisters
        </button>
        <button type="button" class="secondary" onClick={onExit}>
          Back to Games
        </button>
      </div>
    </div>
  );
}

interface Props {
  twister: Twister;
  store: AppStore;
  onList(): void;
  onExit(): void;
}

export function TwisterSession({ twister, store, onList, onExit }: Props) {
  const steps = twisterSteps(twister);
  const best = store.profile.bestTwisterMs[twister.id];
  const [ratings, setRatings] = useState<readonly (Rating | null)[]>([]);
  const [xp, setXp] = useState(0);
  const index = ratings.length;

  const finish = () => {
    const isFirst = !store.profile.finishedTwisters.includes(twister.id);
    const points = isFirst ? TWISTER_XP.first : TWISTER_XP.repeat;
    setXp(points);
    store.updateProfile((profile) => ({
      ...profile,
      xp: profile.xp + points,
      finishedTwisters: isFirst ? [...profile.finishedTwisters, twister.id] : profile.finishedTwisters,
    }));
  };
  const next = (rating: Rating | null) => {
    store.speech.stop();
    setRatings([...ratings, rating]);
    if (index + 1 === steps.length) finish();
  };
  const keepTime = (ms: number) =>
    store.updateProfile((profile) => ({ ...profile, bestTwisterMs: withBest(profile.bestTwisterMs, twister.id, ms) }));

  const step = steps[index];
  return (
    <>
      <ScreenHeader title="Tongue Twisters" back={{ label: 'Choose a tongue twister', onClick: onList }} />
      {step === undefined ? (
        <SessionEnd
          twister={twister}
          practiced={ratings.filter((rating) => rating !== null).length}
          xp={xp}
          again={wordsToPractice(steps, ratings)}
          best={best}
          onList={onList}
          onExit={onExit}
        />
      ) : (
        <div class="tt-session">
          <Progress steps={steps} index={index} />
          {step.kind === 'speed' ? (
            <SpeedRound key={index} twister={twister} round={step.round} best={best} onSpoken={keepTime} onNext={next} />
          ) : (
            <SayCard key={index} step={step} twister={twister} speech={store.speech} onRate={next} />
          )}
        </div>
      )}
    </>
  );
}
