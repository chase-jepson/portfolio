import type { ComponentChildren } from 'preact';
import { splitLead } from './lesson';
import type { Exercise, Option } from './types';
import type { Status } from './Worksheet.tsx';

interface Props {
  exercise: Exercise;
  status: Status;
  ran: Option | null;
  missing: string[];
  back: string[];
  children: ComponentChildren;
}

const Names = ({ label, names, isGone }: { label: string; names: string[]; isGone: boolean }) => (
  <p class="names" data-gone={isGone || undefined}>
    {label} {names.map((name) => <span key={name}>{name}</span>)}
  </p>
);

const START: [string, string] = ['Write this flow in SQL.', 'Pick what goes in the blank, then press Run.'];
const LOUD: [string, string] = ['That one failed loudly.', 'An empty blank is the easy kind of mistake. Pick an answer and run it again.'];

export function Coach({ exercise, status, ran, missing, back, children }: Props) {
  const option = status === 'done' ? ran : null;
  const [lead, rest] = option ? splitLead(option.feedback) : status === 'error' ? LOUD : START;
  return (
    <div class="coach" role="status" data-tone={option ? (option.isRight ? 'right' : 'wrong') : undefined}>
      <p class="coach-lead">{lead}</p>
      <p>{rest}</p>
      {option && missing.length > 0 && <Names label="Gone:" names={missing} isGone />}
      {option && back.length > 0 && <Names label="Back:" names={back} isGone={false} />}
      {option && !option.isRight && <p class="hint"><b>Hint.</b> {exercise.hint}</p>}
      {children}
    </div>
  );
}
