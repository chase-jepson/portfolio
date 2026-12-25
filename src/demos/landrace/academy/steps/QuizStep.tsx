import {
  useId, useLayoutEffect, useReducer, useRef, type KeyboardEvent, type MouseEvent, type ReactElement, type ReactNode,
} from 'react';
import { prefersReducedMotion } from '../../app/visitor';
import { ArrowRightIcon } from '../icons';
import { PrimaryButton, StepActions } from '../parts';
import { QUIZ_START, isFinished, quizReducer, type QuizEvent, type QuizState } from '../quiz';
import { isSamePress, type Press } from '../same-press';
import type { StepProps } from '../types';
import { QuestionView } from './QuestionView';
import { ScoreView, TryAgainButton } from './ScoreView';
import { reveal } from './reveal';

const pressOf = ({ detail, timeStamp, clientX, clientY }: MouseEvent<HTMLElement>): Press =>
  detail === 0 ? { at: timeStamp, x: 0, y: 0 } : { at: timeStamp, x: clientX, y: clientY };

export function QuizStep({ lesson: { quiz }, nextLabel, onNext }: StepProps): ReactElement {
  const [state, send] = useReducer((now: QuizState, event: QuizEvent) => quizReducer(now, event, quiz), QUIZ_START);
  const resultId = useId();
  const root = useRef<HTMLFormElement>(null);
  const isFirstView = useRef(true);
  const lastPress = useRef<Press | null>(null);
  const ledHere = useRef<Press | null>(null);

  function onPress(event: MouseEvent<HTMLElement>): void {
    const isOnButton = event.target instanceof Element && event.target.closest('button') !== null;
    if (!isOnButton && event.detail === 0) return;
    const press = pressOf(event);
    if (isSamePress(ledHere.current, press)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    lastPress.current = press;
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>): void {
    if (event.key === 'Enter' && event.repeat) event.preventDefault();
  }

  function advance(event: QuizEvent): void {
    ledHere.current = event.type === 'pick' ? null : lastPress.current;
    send(event);
  }

  useLayoutEffect(() => {
    if (isFirstView.current) {
      isFirstView.current = false;
      return;
    }
    const find = (selector: string) => root.current?.querySelector<HTMLElement>(selector) ?? null;
    if (state.isSubmitted) {
      reveal(find('[data-reveal="result"]'), prefersReducedMotion() ? 'instant' : 'smooth');
      find('button')?.focus({ preventScroll: true });
    } else {
      reveal(find('[data-reveal="top"]'), 'instant');
      find('h2')?.focus({ preventScroll: true });
    }
  }, [state.index, state.isSubmitted]);

  const answered = state.answers.length;
  return (
    <form ref={root} onSubmit={(event) => event.preventDefault()} onClickCapture={onPress} onKeyDown={onKeyDown}>
      {isFinished(state, quiz) ? (
        <>
          <ScoreView quiz={quiz} answers={state.answers} onRestart={() => advance({ type: 'restart' })} />
          <StepActions>
            <div className="max-sm:hidden">
              <TryAgainButton onClick={() => advance({ type: 'restart' })} />
            </div>
            <PrimaryButton onClick={onNext} testId="next">
              {nextLabel}
            </PrimaryButton>
          </StepActions>
        </>
      ) : (
        <>
          <QuestionView quiz={quiz} state={state} resultId={resultId} onPick={(option) => advance({ type: 'pick', option })} />
          <StepActions>
            <p className="flex-1 text-xs leading-4 text-text-muted tabular-nums">
              <span className="whitespace-nowrap">{answered} answered,</span>{' '}
              <span className="whitespace-nowrap">{quiz.length - answered} to go</span>
            </p>
            {state.isSubmitted ? (
              <QuizButton describedBy={resultId} onClick={() => advance({ type: 'next' })}>
                {answered === quiz.length ? 'See your score' : 'Next question'}
                <ArrowRightIcon />
              </QuizButton>
            ) : (
              <QuizButton isDisabled={state.picked === null} onClick={() => advance({ type: 'submit' })}>
                Submit answer
              </QuizButton>
            )}
          </StepActions>
        </>
      )}
    </form>
  );
}

function QuizButton({
  children,
  onClick,
  isDisabled = false,
  describedBy,
}: {
  children: ReactNode;
  onClick: () => void;
  isDisabled?: boolean;
  describedBy?: string;
}): ReactElement {
  return (
    <button
      type="submit"
      disabled={isDisabled}
      onClick={onClick}
      aria-describedby={describedBy}
      className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[var(--radius-pill)] border border-transparent bg-mint px-5 py-2 text-sm leading-5 font-medium text-bg-base shadow-[var(--shadow-button)] hover:bg-mint/90 disabled:cursor-not-allowed disabled:border-border-active disabled:bg-bg-elevated disabled:text-text-muted disabled:shadow-none"
    >
      {children}
    </button>
  );
}
