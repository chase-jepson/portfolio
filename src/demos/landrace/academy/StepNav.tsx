import type { ReactElement } from 'react';
import { STEPS, STEP_LABELS } from './route';
import type { Step } from './types';

export function StepNav({ current, onStep }: { current: Step | null; onStep: (step: Step) => void }): ReactElement {
  return (
    <nav aria-label="Lesson steps" className="sticky top-0 z-[var(--z-sticky)] border-b border-border bg-bg-base">
      <ol role="list" className="mx-auto flex max-w-6xl flex-wrap px-2 sm:gap-2 sm:px-6">
        {STEPS.map((step, index) => {
          const isOpen = step === current;
          return (
            <li key={step} className="flex-auto sm:flex-none">
              <button
                type="button"
                onClick={() => onStep(step)}
                aria-current={isOpen ? 'step' : undefined}
                className={`flex min-h-12 w-full min-w-11 cursor-pointer items-center justify-center gap-2 border-b-2 px-1 py-1 text-center text-[13px] leading-4 font-medium -outline-offset-2 sm:px-3 sm:text-sm ${
                  isOpen ? 'border-mint text-text-primary' : 'border-transparent text-text-secondary hover:text-text-primary'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`flex size-5 items-center justify-center rounded-full border text-xs leading-none tabular-nums max-sm:hidden ${
                    isOpen ? 'border-mint bg-mint text-bg-base' : 'border-border-strong'
                  }`}
                >
                  {index + 1}
                </span>
                {STEP_LABELS[step]}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
