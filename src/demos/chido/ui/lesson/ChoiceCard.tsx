import type { RefObject } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ChoiceExercise } from '../../lib/session.ts';
import { answerKey } from '../../lib/text.ts';
import { useIsTabActive } from '../app/tabs.ts';
import { CheckIcon, CrossIcon, SpeakerIcon } from '../icons.tsx';
import type { Speech } from '../useSpeech.ts';
import { sizeOf } from './sizes.ts';
import { useClickGuard } from './useClickGuard.ts';
import { WordPrompt } from './WordPrompt.tsx';

const AUTO_PLAY_DELAY_MS = 300;
const GAP = '___';

interface PromptProps {
  exercise: ChoiceExercise;
  isAnswered: boolean;
  speech: Speech;
  heading: RefObject<HTMLHeadingElement | null>;
}

function ListeningPrompt(props: PromptProps & Pick<Props, 'prefersText' | 'onShowText' | 'onTextFallback'>) {
  const { exercise, isAnswered, speech, heading, prefersText, onShowText, onTextFallback } = props;
  const { es } = exercise.item;
  const [hasNoSound, setHasNoSound] = useState(!speech.canAutoPlay);
  const isText = hasNoSound || prefersText;
  const isActive = useIsTabActive();
  const hasAutoPlayed = useRef(false);
  const guardClick = useClickGuard(prefersText);

  const play = async (startedBy: 'tap' | 'auto') => {
    const hasPlayed = await speech.play(es, startedBy);
    if (!hasPlayed) setHasNoSound(true);
  };
  useEffect(() => {
    if (isText || !isActive || hasAutoPlayed.current) return;
    const timer = setTimeout(() => {
      hasAutoPlayed.current = true;
      void play('auto');
    }, AUTO_PLAY_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isText, isActive]);
  useEffect(() => {
    if (hasNoSound && !isAnswered) onTextFallback();
  }, [hasNoSound]);

  if (isText) {
    const kicker = prefersText ? 'What does it mean?' : 'Read it aloud. What does it mean?';
    return (
      <div data-listen-fallback onClickCapture={guardClick}>
        <WordPrompt item={exercise.item} kicker={kicker} speech={speech} heading={heading} />
      </div>
    );
  }
  return (
    <>
      <h2 ref={heading} tabIndex={-1}>
        <span class="question">What did you hear?</span>
      </h2>
      <button type="button" class="replay" onClick={() => void play('tap')}>
        <SpeakerIcon /> Play the Spanish again
      </button>
      {isAnswered ? (
        <p class={`reveal ${sizeOf(es)}`} lang="es-MX">
          {es}
        </p>
      ) : (
        <button type="button" class="quiet" onClick={onShowText}>
          Can’t listen? Show the word
        </button>
      )}
    </>
  );
}

function FillPrompt({ exercise, isAnswered, heading }: PromptProps) {
  const { es, en, blank, answer } = exercise.item;
  const [before, after] = (blank ?? GAP).split(GAP);
  return (
    <>
      <h2 ref={heading} tabIndex={-1}>
        <span class="kicker">Fill in the blank</span>
        <span class="sentence" data-sentence lang="es-MX">
          {before}
          {isAnswered ? <strong>{answer}</strong> : <span class="gap">{GAP}</span>}
          {after}
        </span>
      </h2>
      <p class={isAnswered ? 'fill-meaning' : 'fill-meaning is-waiting'} data-fill-meaning>
        <span lang="es-MX">{es}</span> = {en}
      </p>
    </>
  );
}

interface Props extends PromptProps {
  prefersText: boolean;
  onShowText: () => void;
  onAnswer: (option: string) => void;
  onTextFallback: () => void;
}

export function ChoiceCard({ prefersText, onShowText, onAnswer, onTextFallback, ...prompt }: Props) {
  const { exercise, isAnswered } = prompt;
  const [chosen, setChosen] = useState<string | null>(null);
  const stateOf = (option: string): 'default' | 'correct' | 'incorrect' => {
    if (!isAnswered) return 'default';
    if (answerKey(option) === answerKey(exercise.answer)) return 'correct';
    return option === chosen ? 'incorrect' : 'default';
  };
  const choose = (option: string) => {
    setChosen(option);
    onAnswer(option);
  };

  return (
    <section class="card" data-exercise={exercise.type}>
      <div class="stage">
        {exercise.type === 'multipleChoice' && (
          <WordPrompt item={exercise.item} kicker="What does it mean?" speech={prompt.speech} heading={prompt.heading} />
        )}
        {exercise.type === 'listeningMatch' && (
          <ListeningPrompt {...prompt} prefersText={prefersText} onShowText={onShowText} onTextFallback={onTextFallback} />
        )}
        {exercise.type === 'fillBlank' && <FillPrompt {...prompt} />}
      </div>
      <div class="options" data-options lang={exercise.type === 'fillBlank' ? 'es-MX' : undefined}>
        {exercise.options.map((option) => {
          const state = stateOf(option);
          return (
            <button key={option} type="button" data-state={state} disabled={isAnswered} onClick={() => choose(option)}>
              <span>{option}</span>
              {state === 'correct' && <CheckIcon />}
              {state === 'incorrect' && <CrossIcon />}
            </button>
          );
        })}
      </div>
    </section>
  );
}
