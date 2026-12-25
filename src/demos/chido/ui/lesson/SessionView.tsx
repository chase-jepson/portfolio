import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Exercise } from '../../lib/session.ts';
import { SKIPPED, advance, startSession, submitAnswer, type SessionState } from '../../lib/session-state.ts';
import { ScreenHeader } from '../app/ScreenHeader.tsx';
import { isDoubleClick } from '../double-click.ts';
import { focusQuietly, revealInTab, scrollTabToTop } from '../focus.ts';
import type { Run } from '../run.ts';
import type { Speech } from '../useSpeech.ts';
import { ChoiceCard } from './ChoiceCard.tsx';
import { FlashcardCard } from './FlashcardCard.tsx';
import { Progress } from './Progress.tsx';
import { SpeakCard, loadSpeakParts, type Said } from './SpeakCard.tsx';

const VOICE_NOTICE = {
  noVoice: 'No Mexican Spanish voice in this browser, so you’re the voice.',
  notPlayed: 'The sound didn’t play, so you’re the voice.',
};

const SPOKEN_FEEDBACK: Record<Said, string> = {
  said: 'You said it.',
  pretended: 'I’ll take your word for it.',
  skipped: 'Skipped, so it counts as a miss.',
};

function Feedback({ isCorrect, exercise, said }: { isCorrect: boolean; exercise: Exercise; said: Said }) {
  if (exercise.type === 'flashcard') return null;
  const isSpoken = exercise.type === 'speakCompare';
  if (isCorrect) {
    return (
      <>
        <span lang="es-MX">¡Eso!</span> {isSpoken ? SPOKEN_FEEDBACK[said] : 'Correct.'}
      </>
    );
  }
  if (isSpoken) return <>{SPOKEN_FEEDBACK[said]}</>;
  return (
    <>
      Not quite: it’s <strong lang={exercise.type === 'fillBlank' ? 'es-MX' : undefined}>{exercise.answer}</strong>
    </>
  );
}

interface Props {
  run: Run;
  isFinishing: boolean;
  speech: Speech;
  homeLabel: string;
  onMiss: (missed: ReadonlySet<string>) => void;
  onComplete: (final: SessionState) => void;
  onQuit: () => void;
}

export function SessionView({ run, isFinishing, speech, homeLabel, onMiss, onComplete, onQuit }: Props) {
  const [state, setState] = useState(() => startSession(run.exercises));
  const [notice, setNotice] = useState<{ index: number; text: string } | null>(null);
  const [prefersText, setPrefersText] = useState(false);
  const [said, setSaid] = useState<Said>('said');
  const heading = useRef<HTMLHeadingElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const foot = useRef<HTMLElement>(null);
  const shownAt = useRef(0);
  const { index } = state;
  const exercise = state.exercises[index];
  const isAnswered = state.feedback !== 'none';

  useLayoutEffect(() => {
    shownAt.current = performance.now();
    scrollTabToTop(heading.current);
  }, [index]);
  useEffect(() => focusQuietly(heading.current), [index, prefersText]);
  useEffect(() => {
    if (!isAnswered) return;
    focusQuietly(next.current);
    revealInTab(foot.current);
  }, [isAnswered]);
  const isFlashcard = exercise.type === 'flashcard';
  useEffect(() => {
    if (!isFlashcard) loadSpeakParts().catch(() => {});
  }, [isFlashcard]);

  const moveOn = (answered: SessionState) => {
    speech.stop();
    const following = advance(answered);
    if (following.complete) onComplete(following);
    else setState(following);
  };
  const gotIt = (event: MouseEvent) => {
    if (!isDoubleClick(event, shownAt.current)) moveOn(submitAnswer(state, ''));
  };
  const answer = (option: string) => {
    const answered = submitAnswer(state, option);
    setState(answered);
    if (answered.feedback === 'incorrect') onMiss(answered.missed);
  };
  const finishSpeaking = (how: Said) => {
    setSaid(how);
    if (exercise.type === 'speakCompare') answer(how === 'skipped' ? SKIPPED : exercise.answer);
  };
  const explainText = () => {
    if (speech.claimNotice()) setNotice({ index, text: speech.hasVoice ? VOICE_NOTICE.notPlayed : VOICE_NOTICE.noVoice });
  };
  const showText = () => {
    speech.stop();
    setPrefersText(true);
  };
  const quit = () => {
    speech.stop();
    onQuit();
  };

  return (
    <div class="session">
      <ScreenHeader title={run.title} back={{ label: homeLabel, onClick: quit, isDisabled: isFinishing }}>
        <span class="count" aria-hidden="true">
          {index + 1} / {state.exercises.length}
        </span>
      </ScreenHeader>
      <Progress exercises={state.exercises} index={index} />
      <div class="session-card" />
      {exercise.type === 'flashcard' && (
        <FlashcardCard key={index} item={exercise.item} kicker={run.kickerFor(exercise.item)} speech={speech} heading={heading} />
      )}
      {exercise.type === 'speakCompare' && (
        <SpeakCard key={index} item={exercise.item} speech={speech} heading={heading} isAnswered={isAnswered} onDone={finishSpeaking} />
      )}
      {'options' in exercise && (
        <ChoiceCard
          key={index}
          exercise={exercise}
          isAnswered={isAnswered}
          speech={speech}
          heading={heading}
          prefersText={prefersText}
          onShowText={showText}
          onAnswer={answer}
          onTextFallback={explainText}
        />
      )}
      <footer class={isFlashcard ? 'session-foot is-flashcard' : 'session-foot'} ref={foot}>
        <p class={`feedback is-${state.feedback}`} data-feedback role="status">
          {isAnswered && <Feedback isCorrect={state.feedback === 'correct'} exercise={exercise} said={said} />}
        </p>
        {notice?.index === index && !isAnswered && (
          <p class="small voice-notice" data-voice-notice>
            {notice.text}
          </p>
        )}
        {isFlashcard && (
          <button type="button" class="primary" onClick={gotIt}>
            Got it
          </button>
        )}
        {!isFlashcard && isAnswered && (
          <button type="button" class="primary" ref={next} disabled={isFinishing} onClick={() => moveOn(state)}>
            {isFinishing ? 'One moment…' : 'Continue'}
          </button>
        )}
      </footer>
    </div>
  );
}
