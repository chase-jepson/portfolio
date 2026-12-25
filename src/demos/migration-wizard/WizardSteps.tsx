import { Fragment } from 'preact';
import { IconCheck } from '../kit/icons';

interface StepsProps {
  steps: readonly string[];
  current: number;
  onStep?: (step: number) => void;
}

export function WizardSteps({ steps, current, onStep }: StepsProps) {
  return (
    <ol class="wz-steps" style={{ gridTemplateColumns: steps.map(() => '48px').join(' minmax(0, 1fr) ') }}>
      {steps.map((step, index) => {
        const number = index + 1;
        const isDone = number < current;
        const content = (
          <>
            <span class="wz-dot">{isDone ? <IconCheck /> : number}</span>
            <span class="wz-step__label">
              {step}
              {isDone && <span class="k-hidden">, done</span>}
            </span>
          </>
        );
        return (
          <Fragment key={step}>
            {index > 0 && <li class={number <= current ? 'wz-line is-done' : 'wz-line'} role="presentation" aria-hidden="true" />}
            <li class={isDone ? 'wz-step is-done' : 'wz-step'} aria-current={number === current ? 'step' : undefined}>
              {isDone && onStep ? <button type="button" onClick={() => onStep(number)}>{content}</button> : content}
            </li>
          </Fragment>
        );
      })}
    </ol>
  );
}
