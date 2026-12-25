import { SQL_WORD } from './exercises';
import type { Step } from './types';
import { Check, StepIcon } from './icons.tsx';

const HEIGHT = 190;
const TOP_ROW = 53;
const ROW_GAP = 94;
const MIN_COLUMN = 56;

type FlowStep = Step & { off?: boolean };

interface Props {
  title: string;
  steps: FlowStep[];
  selected: number;
  onSelect: (index: number) => void;
  changed: ReadonlySet<number>;
  arriving: ReadonlySet<number>;
  caption: string;
}

const count = (rows: number) => `${rows} ${rows === 1 ? 'row' : 'rows'}`;

export function Flow({ title, steps, selected, onSelect, changed, arriving, caption }: Props) {
  const columns = Math.max(...steps.map(({ at }) => at[0])) + 1;
  const xOf = ({ at }: Step) => ((at[0] + 0.5) / columns) * 100;
  const yOf = ({ at }: Step) => TOP_ROW + at[1] * ROW_GAP;
  const wire = (from: Step, to: Step) => {
    const [x1, y1, x2, y2] = [xOf(from), yOf(from), xOf(to), yOf(to)];
    const middle = (x1 + x2) / 2;
    return `M${x1} ${y1} C${middle} ${y1} ${middle} ${y2} ${x2} ${y2}`;
  };
  const current = steps[selected]!;
  const word = current.word ?? SQL_WORD[current.kind];

  return (
    <section class="parabola" aria-label="Parabola flow">
      <p class="pane-name">{caption}</p>
      <div class="canvas">
        <div class="card">
          <p class="card-title"><span class="card-check"><Check /></span>{title}</p>
          <p class="card-help">Click a step to see what it does.</p>
          <div class="steps-window">
            <div class="steps" style={{ height: `${HEIGHT}px`, minWidth: `${columns * MIN_COLUMN}px` }}>
              <svg class="wires" viewBox={`0 0 100 ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
                {steps.flatMap((step, index) =>
                  step.from.map((from) => (
                    <g key={`${from}-${index}`}>
                      <path d={wire(steps[from]!, step)} />
                      {arriving.has(index) && <path class="pulse" d={wire(steps[from]!, step)} />}
                    </g>
                  )),
                )}
              </svg>
              {steps.map((step, index) => (
                <button
                  key={`${title}-${index}`}
                  type="button"
                  class={`step ${step.kind}`}
                  data-off={step.off || undefined}
                  data-fed={step.from.length > 0 || undefined}
                  aria-pressed={selected === index}
                  style={{ left: `${xOf(step)}%`, top: `${yOf(step)}px`, width: `${100 / columns}%` }}
                  onClick={() => onSelect(index)}
                >
                  <span class="step-name">{step.name}</span>
                  <span class="tile"><StepIcon kind={step.kind} /></span>
                  <span class="step-count" data-testid="step-count" data-changed={changed.has(index) || undefined}>
                    {step.off ? 'left out' : count(step.rows)}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <p class="setting" data-testid="setting">
            <b>{current.name}</b>
            <span>{` ${current.off ? 'This query has no such step.' : current.setting}`}</span>
            {word && <span class="in-sql">{'In SQL: '}<code>{word}</code></span>}
          </p>
        </div>
      </div>
    </section>
  );
}
