import { useId, type ReactElement } from 'react';
import { Eyebrow } from '../parts';
import type { Answer, QuizState } from '../quiz';
import type { QuizQuestion } from '../types';
import { CheckIcon, CrossIcon } from './icons';

const OPTIONS: readonly Answer[] = [0, 1, 2, 3];
const LETTERS = ['A', 'B', 'C', 'D'];

export function QuestionView({
  quiz,
  state: { index, picked, isSubmitted },
  resultId,
  onPick,
}: {
  quiz: readonly QuizQuestion[];
  state: QuizState;
  resultId: string;
  onPick: (option: Answer) => void;
}): ReactElement | null {
  const id = useId();
  const current = quiz[index];
  if (!current) return null;
  const { question, options, correctIndex } = current;
  const done = ((index + (isSubmitted ? 1 : 0)) / quiz.length) * 100;

  function markOf(option: Answer): Mark {
    if (!isSubmitted) return option === picked ? 'picked' : 'open';
    if (option === correctIndex) return 'right';
    return option === picked ? 'wrong' : 'other';
  }

  return (
    <>
      <div data-reveal="top">
        <div className="flex items-baseline justify-between gap-3">
          <Eyebrow>Section quiz</Eyebrow>
          <p id={`${id}-position`} className="text-xs leading-4 whitespace-nowrap text-text-muted tabular-nums">
            Question {index + 1} of {quiz.length}
          </p>
        </div>
        <div aria-hidden="true" className="mt-2 h-0.5 overflow-hidden rounded-full bg-border-active">
          <div className="h-full bg-mint motion-safe:transition-[width] motion-safe:duration-300" style={{ width: `${done}%` }} />
        </div>
      </div>
      {index === 0 ? (
        <p className="mt-3 text-[13px] leading-5 text-text-secondary">Five questions. No timer. Pick the strongest answer.</p>
      ) : null}
      <h2
        id={`${id}-question`}
        tabIndex={-1}
        aria-describedby={`${id}-position`}
        className="mt-3 text-lg leading-6 font-semibold tracking-tight text-pretty text-text-primary sm:text-xl sm:leading-7 tall:mt-5 tall:text-2xl tall:leading-8"
      >
        {question}
      </h2>
      <div role="radiogroup" aria-labelledby={`${id}-question`} className="mt-3 flex flex-col gap-2 tall:mt-4 tall:gap-2.5">
        {OPTIONS.map((option) => (
          <OptionCard
            key={option}
            group={id}
            option={option}
            text={options[option]}
            mark={markOf(option)}
            isPicked={option === picked}
            isLocked={isSubmitted}
            onPick={onPick}
          />
        ))}
      </div>
      <div role="status">
        {isSubmitted ? <Result id={resultId} question={current} isRight={picked === correctIndex} /> : null}
      </div>
    </>
  );
}

type Mark = 'open' | 'picked' | 'right' | 'wrong' | 'other';

const CARD: Readonly<Record<Mark, string>> = {
  open: 'border-border-active bg-bg-elevated text-text-primary hover:border-border-strong',
  picked: 'border-mint bg-mint-dim text-text-primary',
  right: 'border-mint bg-mint-dim text-text-primary',
  wrong: 'border-wrong/60 bg-wrong/10 text-text-primary',
  other: 'border-border bg-bg-elevated text-text-secondary',
};
const BADGE: Readonly<Record<Mark, string>> = {
  open: 'border-border-strong text-text-secondary',
  picked: 'border-mint bg-mint text-bg-base',
  right: 'border-mint bg-mint text-bg-base',
  wrong: 'border-wrong bg-wrong text-white',
  other: 'border-border-active text-text-muted',
};

function OptionCard({
  group, option, text, mark, isPicked, isLocked, onPick,
}: {
  group: string;
  option: Answer;
  text: string;
  mark: Mark;
  isPicked: boolean;
  isLocked: boolean;
  onPick: (option: Answer) => void;
}): ReactElement {
  return (
    <label
      className={`relative flex min-h-11 items-start gap-3 rounded-[var(--radius-card)] border px-3 py-2.5 text-sm leading-6 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-mint sm:px-4 tall:gap-4 tall:py-3 tall:text-base ${
        isLocked ? '' : 'cursor-pointer'
      } ${CARD[mark]}`}
    >
      <input
        type="radio"
        name={group}
        value={option}
        checked={isPicked}
        disabled={isLocked}
        onChange={() => onPick(option)}
        className="absolute inset-0 cursor-[inherit] appearance-none opacity-0"
      />
      <span
        aria-hidden="true"
        className={`flex size-6 shrink-0 items-center justify-center rounded-full border text-xs leading-none font-semibold ${BADGE[mark]}`}
      >
        <Badge mark={mark} letter={LETTERS[option]!} />
      </span>
      <span data-testid="option-text" className="min-w-0 flex-1 text-pretty wrap-break-word">
        {text}
        {mark === 'right' ? <span className="sr-only"> Correct answer</span> : null}
        {mark === 'wrong' ? <span className="sr-only"> Your answer</span> : null}
      </span>
    </label>
  );
}

function Badge({ mark, letter }: { mark: Mark; letter: string }): ReactElement {
  if (mark === 'right') return <CheckIcon className="size-3.5" />;
  if (mark === 'wrong') return <CrossIcon className="size-3.5" />;
  return <>{letter}</>;
}

function Result({ id, question, isRight }: { id: string; question: QuizQuestion; isRight: boolean }): ReactElement {
  return (
    <div
      id={id}
      data-reveal="result"
      className={`mt-3 flex flex-col gap-1.5 rounded-[var(--radius-card)] border px-4 py-3 tall:mt-4 tall:px-5 tall:py-4 ${
        isRight ? 'border-mint/30 bg-mint-dim' : 'border-wrong/30 bg-wrong/5'
      }`}
    >
      <p className={`text-xs leading-4 font-medium tracking-[0.18em] uppercase ${isRight ? 'text-mint' : 'text-wrong'}`}>
        {isRight ? 'Correct' : 'Not quite'}
      </p>
      {isRight ? null : <p className="sr-only">Correct answer: {question.options[question.correctIndex]}</p>}
      <p className="text-sm leading-6 text-pretty text-text-primary tall:text-base">{question.explanation}</p>
    </div>
  );
}
