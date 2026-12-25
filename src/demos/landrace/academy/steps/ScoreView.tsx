import type { ReactElement } from 'react';
import { Eyebrow } from '../parts';
import { bandFor, countCorrect, type Answer, type Band } from '../quiz';
import type { QuizQuestion } from '../types';
import { CheckIcon, CrossIcon } from './icons';

const BANDS: Readonly<Record<Band, { advice: string; card: string; word: string }>> = {
  Mastered: {
    advice: 'You held the concepts under pressure. Move on when you’re ready.',
    card: 'border-mint/30 bg-mint-dim',
    word: 'text-mint',
  },
  Solid: {
    advice: 'You got most of it. Skim the lesson again if anything in the review surprised you, then move on.',
    card: 'border-mint/30 bg-bg-elevated',
    word: 'text-mint',
  },
  'Needs review': {
    advice: 'Worth another pass before moving on. The review below shows exactly which concepts to re-read.',
    card: 'border-wrong/30 bg-bg-elevated',
    word: 'text-wrong',
  },
};

export function ScoreView({
  quiz,
  answers,
  onRestart,
}: {
  quiz: readonly QuizQuestion[];
  answers: readonly Answer[];
  onRestart: () => void;
}): ReactElement {
  const correct = countCorrect(answers, quiz);
  const band = bandFor(correct);
  const { advice, card, word } = BANDS[band];
  return (
    <>
      <div data-reveal="top">
        <Eyebrow>Section quiz, results</Eyebrow>
        <div
          className={`mt-3 flex flex-col items-start gap-3 rounded-[var(--radius-card)] border p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-8 sm:px-6 sm:py-5 ${card}`}
        >
          <h2 tabIndex={-1} className="shrink-0">
            <span className={`block text-xs leading-4 font-medium tracking-[0.18em] uppercase ${word}`}>{band}</span>{' '}
            <span className="mt-1 block text-2xl leading-8 font-semibold tracking-tight text-text-primary tabular-nums sm:text-3xl sm:leading-9">
              {correct} of {quiz.length} correct{' '}
              <span className="text-base font-normal tracking-normal text-text-secondary">
                ({Math.round((correct / quiz.length) * 100)}%)
              </span>
            </span>
          </h2>
          <p className="max-w-md text-sm leading-6 text-pretty text-text-secondary">{advice}</p>
          <div className="sm:hidden">
            <TryAgainButton onClick={onRestart} />
          </div>
        </div>
      </div>
      <div className="mt-6">
        <Eyebrow>Review</Eyebrow>
        <h2 className="mt-1 text-xl leading-7 font-semibold tracking-tight text-text-primary sm:text-2xl sm:leading-8">
          Every answer, in order.
        </h2>
      </div>
      <ol role="list" className="mt-3 flex flex-col gap-3">
        {quiz.map((question, index) => (
          <ReviewItem key={question.question} question={question} position={index + 1} picked={answers[index]} />
        ))}
      </ol>
    </>
  );
}

export function TryAgainButton({ onClick }: { onClick: () => void }): ReactElement {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-11 cursor-pointer rounded-[var(--radius-pill)] border border-border-strong px-5 py-2 text-sm leading-5 font-medium text-text-primary hover:border-mint"
    >
      Try again
    </button>
  );
}

function ReviewItem({
  question: { question, options, correctIndex, explanation },
  position,
  picked,
}: {
  question: QuizQuestion;
  position: number;
  picked: Answer | undefined;
}): ReactElement {
  const isRight = picked === correctIndex;
  const MarkIcon = isRight ? CheckIcon : CrossIcon;
  return (
    <li className={`rounded-[var(--radius-card)] border bg-bg-elevated p-4 sm:p-5 ${isRight ? 'border-mint/25' : 'border-wrong/30'}`}>
      <div className="flex items-start gap-3">
        <span
          className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full ${
            isRight ? 'bg-mint text-bg-base' : 'bg-wrong text-white'
          }`}
        >
          <MarkIcon className="size-3.5" />
          <span className="sr-only">{isRight ? 'Correct' : 'Not quite'}</span>
        </span>
        <div className="min-w-0">
          <p className="text-xs leading-4 tracking-[0.18em] text-text-muted uppercase tabular-nums">
            Question {String(position).padStart(2, '0')}
          </p>
          <h3 className="mt-1 text-base leading-6 font-medium text-pretty text-text-primary">{question}</h3>
        </div>
      </div>
      <div className="mt-3 sm:pl-9">
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          <AnswerText label="Your answer" color={isRight ? 'text-text-primary' : 'text-wrong'}>
            {picked === undefined ? '' : options[picked]}
          </AnswerText>
          {isRight ? null : (
            <AnswerText label="Correct answer" color="text-mint">
              {options[correctIndex]}
            </AnswerText>
          )}
        </dl>
        <p className="mt-3 rounded-[var(--radius-input)] border border-border bg-surface-1 px-4 py-3 text-sm leading-6 text-pretty text-text-secondary">
          {explanation}
        </p>
      </div>
    </li>
  );
}

function AnswerText({ label, color, children }: { label: string; color: string; children: string }): ReactElement {
  return (
    <div>
      <dt className="text-xs leading-4 tracking-wider text-text-muted uppercase">{label}</dt>
      <dd className={`mt-0.5 text-sm leading-6 text-pretty ${color}`}>{children}</dd>
    </div>
  );
}
