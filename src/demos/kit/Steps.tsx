import { Fragment } from 'preact';
import './css/base.css';
import './css/steps.css';
import { IconCheck } from './icons-controls';

interface StepsProps {
  steps: readonly string[];
  current: number;
  look?: 'light' | 'dark';
  onStep?: (step: number) => void;
}

export function Steps({ steps, current, look = 'light', onStep }: StepsProps) {
  const isDark = look === 'dark';
  return (
    <ol class={isDark ? 'k-steps k-steps--dark' : 'k-steps'}>
      {steps.map((step, index) => {
        const number = index + 1;
        const isDone = number < current;
        const content = (
          <>
            <span class="k-step-dot">{isDone ? <IconCheck /> : number}</span>
            <span>
              {step}
              {isDone && <span class="k-hidden"> done</span>}
            </span>
          </>
        );
        return (
          <Fragment key={step}>
            {isDark && index > 0 && <li class={index < current ? 'k-step-line is-done' : 'k-step-line'} role="presentation" aria-hidden="true" />}
            <li class={isDone ? 'is-done' : undefined} aria-current={number === current ? 'step' : undefined}>
              {isDone && onStep ? <button type="button" class="k-step-go" onClick={() => onStep(number)}>{content}</button> : content}
            </li>
          </Fragment>
        );
      })}
    </ol>
  );
}
