import type { ComponentChildren } from 'preact';
import { IconRefresh } from '../icons';

export type Step = 'merge' | 'verify' | 'load';

const STEPS: readonly { id: Step; label: string; number: number }[] = [
  { id: 'merge', number: 1, label: 'Merge' },
  { id: 'verify', number: 2, label: 'Verify' },
  { id: 'load', number: 3, label: 'Load' },
];

interface SiteBarProps {
  step: Step;
  onStep: (step: Step) => void;
  hint: string;
  children?: ComponentChildren;
  onStartOver?: () => void;
}

export function SiteBar({ step, onStep, hint, children, onStartOver }: SiteBarProps) {
  return (
    <header class="s-bar">
      <nav class="s-parts" aria-label="Steps of this demo">
        {STEPS.map(({ id, label, number }) => (
          <button key={id} type="button" aria-current={id === step ? 'step' : undefined} onClick={() => onStep(id)}><i>{number}</i>{label}</button>
        ))}
      </nav>
      <p class="s-hint" role="status"><span>{hint}</span></p>
      <div class="s-bar__end">
        {children}
        <button type="button" class="s-reset" aria-label="Start over" title="Start over" disabled={!onStartOver} onClick={onStartOver}><IconRefresh /></button>
      </div>
    </header>
  );
}
