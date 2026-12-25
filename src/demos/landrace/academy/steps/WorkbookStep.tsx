import { useId, type ReactElement } from 'react';
import { Eyebrow, PrimaryButton, StepActions } from '../parts';
import type { StepProps, WorkbookPrompt } from '../types';
import { BookIcon } from './icons';

export function WorkbookStep({ lesson, nextLabel, onNext }: StepProps): ReactElement {
  return (
    <>
      <div className="rounded-[var(--radius-card)] border border-border bg-bg-elevated p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <div className="flex items-center gap-2.5">
            <BookIcon className="size-5 text-mint" />
            <Eyebrow>Workbook</Eyebrow>
          </div>
          <p className="text-xs leading-4 text-pretty text-text-muted">
            Your answers stay in this page. Nothing is saved or sent.
          </p>
        </div>
        <div className="mt-4 grid gap-6 wide:grid-cols-2 wide:gap-8">
          {lesson.workbook.map((prompt) => (
            <Prompt key={prompt.prompt} prompt={prompt} />
          ))}
        </div>
      </div>
      <StepActions>
        <PrimaryButton onClick={onNext} testId="next">
          {nextLabel}
        </PrimaryButton>
      </StepActions>
    </>
  );
}

const PROMPT = 'text-[15px] leading-6 font-medium text-pretty text-text-primary';
const HELPER = 'text-[13px] leading-5 text-pretty text-text-muted';
const FOCUS_RING = 'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-mint';

function Prompt({ prompt }: { prompt: WorkbookPrompt }): ReactElement {
  switch (prompt.kind) {
    case 'scale':
      return <Scale prompt={prompt} />;
    case 'ticks':
      return <Ticks prompt={prompt} />;
    case 'text':
      return <Written prompt={prompt} />;
  }
}

type PromptOf<Kind extends WorkbookPrompt['kind']> = Extract<WorkbookPrompt, { kind: Kind }>;

const RATINGS = [1, 2, 3, 4, 5];

function Scale({ prompt: { prompt, low, high } }: { prompt: PromptOf<'scale'> }): ReactElement {
  const id = useId();
  const meaning = new Map([[RATINGS[0], `${id}-low`], [RATINGS.at(-1), `${id}-high`]]);
  return (
    <fieldset className="min-w-0">
      <legend className={PROMPT}>{prompt}</legend>
      <div className="mt-3 flex gap-1.5 sm:gap-2">
        {RATINGS.map((rating) => (
          <label
            key={rating}
            className={`relative flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-[var(--radius-input)] border border-border-strong bg-bg-base text-sm font-medium text-text-secondary tabular-nums hover:border-mint has-[:checked]:border-mint has-[:checked]:bg-mint has-[:checked]:text-bg-base ${FOCUS_RING}`}
          >
            <input
              type="radio"
              name={id}
              value={rating}
              aria-describedby={meaning.get(rating)}
              className="absolute inset-0 cursor-pointer appearance-none opacity-0"
            />
            {rating}
          </label>
        ))}
      </div>
      <div className={`mt-2 flex justify-between gap-6 ${HELPER}`}>
        <p id={`${id}-low`} className="max-w-[45%]">
          {low}
        </p>
        <p id={`${id}-high`} className="max-w-[45%] text-right">
          {high}
        </p>
      </div>
    </fieldset>
  );
}

function Ticks({ prompt: { prompt, options } }: { prompt: PromptOf<'ticks'> }): ReactElement {
  return (
    <fieldset className="min-w-0">
      <legend className={PROMPT}>{prompt}</legend>
      <div className="mt-3 flex flex-col gap-2">
        {options.map((option) => (
          <label
            key={option}
            className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-[var(--radius-input)] border border-border-active bg-bg-base px-3 py-2.5 text-sm leading-5.5 text-text-secondary hover:border-border-strong has-[:checked]:border-mint has-[:checked]:bg-mint/10 has-[:checked]:text-text-primary ${FOCUS_RING}`}
          >
            <input type="checkbox" className="mt-0.75 size-4 shrink-0 cursor-pointer scroll-my-4 accent-mint outline-none" />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Written({ prompt: { prompt, helper } }: { prompt: PromptOf<'text'> }): ReactElement {
  const id = useId();
  return (
    <div className="flex flex-col">
      <label htmlFor={id} className={PROMPT}>
        {prompt}
      </label>
      {helper ? (
        <p id={`${id}-helper`} className={`mt-1.5 ${HELPER}`}>
          {helper}
        </p>
      ) : null}
      <textarea
        id={id}
        rows={4}
        autoComplete="off"
        placeholder="Your answer"
        aria-describedby={helper ? `${id}-helper` : undefined}
        className="mt-3 w-full resize-y rounded-[var(--radius-input)] border border-border-strong bg-bg-base px-3 py-2.5 text-base leading-6 text-text-primary placeholder:text-text-muted focus:border-mint"
      />
    </div>
  );
}
