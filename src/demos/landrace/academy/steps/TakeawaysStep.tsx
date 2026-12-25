import type { ReactElement } from 'react';
import { Eyebrow, PrimaryButton, StepActions } from '../parts';
import type { StepProps } from '../types';
import { splitFirstClause } from './first-clause';
import { ChecklistIcon } from './icons';

export function TakeawaysStep({ lesson, nextLabel, onNext }: StepProps): ReactElement {
  return (
    <>
      <div className="rounded-[var(--radius-card)] border border-mint/30 bg-bg-elevated p-4 sm:p-6 tall:p-8">
        <div className="flex items-center gap-2.5">
          <ChecklistIcon className="size-5 text-mint" />
          <Eyebrow>Key takeaways</Eyebrow>
        </div>
        <ul role="list" className="mt-4 flex max-w-4xl flex-col gap-3 tall:mt-5 tall:gap-4">
          {lesson.takeaways.map((point) => (
            <Takeaway key={point} point={point} />
          ))}
        </ul>
      </div>
      <StepActions>
        <PrimaryButton onClick={onNext} testId="next">
          {nextLabel}
        </PrimaryButton>
      </StepActions>
    </>
  );
}

function Takeaway({ point }: { point: string }): ReactElement {
  const [lead, rest] = splitFirstClause(point);
  return (
    <li className="flex gap-3 text-sm leading-6 text-text-primary tall:text-base tall:leading-7">
      <span aria-hidden="true" className="mt-2.5 size-1 shrink-0 rounded-full bg-mint tall:mt-3" />
      <p className="text-pretty">
        <strong className="font-semibold">{lead}</strong> {rest}
      </p>
    </li>
  );
}
