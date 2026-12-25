import { useRef, useState } from 'preact/hooks';
import { reveal } from '../reveal';
import { Coach } from './Coach.tsx';
import './course.css';
import { exercises } from './exercises';
import { Flow } from './Flow.tsx';
import { Hunt } from './Hunt.tsx';
import { extraRows, blankError, missingNames, rightOption } from './lesson';
import './parabola.css';
import type { Option } from './types';
import { useRun } from './useRun';
import { Worksheet } from './Worksheet.tsx';
import './worksheet.css';
import './lesson-editor.css';

const FIRST = 3;
const LOSSY = exercises[FIRST]!.options.find(({ label }) => label === 'join')!;
const RIGHT = rightOption(exercises[FIRST]!);
const namesIn = ({ result }: Option) => result.rows.map(([name]) => String(name));
const LOST = missingNames(LOSSY.result, RIGHT.result);

export function Lesson({ onNext }: { onNext: () => void }) {
  const [at, setAt] = useState(FIRST);
  const [choice, setChoice] = useState<Option | null>(LOSSY);
  const [selected, setSelected] = useState(exercises[FIRST]!.focus);
  const [solved, setSolved] = useState<ReadonlySet<number>>(new Set());
  const [lost, setLost] = useState<string[]>([]);
  const [isHunting, setHunting] = useState(true);
  const [isOpening, setOpening] = useState(true);
  const note = useRef<HTMLDivElement>(null);
  const exercise = exercises[at]!;
  const { status, steps, changed, arriving, ran, run, reset, wait } = useRun(exercise, LOSSY);

  const open = (index: number) => {
    reset();
    setOpening(false);
    setAt(index);
    setChoice(null);
    setLost([]);
    setHunting(false);
    setSelected(exercises[index]!.focus);
    window.scrollTo(0, 0);
  };

  const start = (option: Option | null) => {
    if (status === 'running') return;
    const lostBefore = ran ? missingNames(ran.result, rightOption(exercise).result) : [];
    setSelected(exercise.focus);
    setHunting(false);
    run(option, () => {
      if (!option) return;
      setLost(lostBefore);
      if (option.isRight) setSolved((before) => new Set([...before, exercise.id]));
      reveal(() => note.current);
    });
  };

  const choose = (option: Option) => {
    setChoice(option);
    setHunting(false);
    wait();
  };
  const found = () => {
    setHunting(false);
    reveal(() => note.current);
  };

  const result = status === 'done' ? ran!.result : null;
  const right = rightOption(exercise).result;
  const missing = result ? missingNames(result, right) : [];
  const isSolved = status === 'done' && ran!.isRight;
  const next = exercises[(at + 1) % exercises.length]!;

  const noteBox = (
    <div class="note" ref={note}>
      {isHunting ? <Hunt sent={namesIn(RIGHT)} lost={LOST} onFound={found} /> : (
        <Coach exercise={exercise} status={status} ran={ran} missing={missing} back={missing.length === 0 ? lost : []}>
          {isSolved && (
            <div class="actions">
              <button type="button" class="primary" onClick={onNext}>Next: teach a rule</button>
              <button type="button" onClick={() => open((at + 1) % exercises.length)}>More from the course: {next.title}</button>
            </div>
          )}
        </Coach>
      )}
    </div>
  );

  return (
    <div class="lesson">
      <header class="lesson-head">
        <h1>One query for stores already on Treez</h1>
        <p>
          A colleague wrote the first version. I extended it and personally moved more than 240 customers. Stores from other systems still used
          Parabola.
        </p>
      </header>
      {!isOpening && <section class="course" aria-label="The exercise">
        <h2>{`${exercise.id}. ${exercise.title}`}</h2>
        <p><span class="story">{`${exercise.story} `}</span>{exercise.task}</p>
      </section>}
      {!isOpening && <nav class="exercises" aria-label="Exercises">
        {exercises.map(({ id, title }, index) => (
          <button key={id} type="button" aria-current={index === at || undefined} data-solved={solved.has(id) || undefined}
            aria-label={`Exercise ${id}: ${title}${solved.has(id) ? ', solved' : ''}`} title={title} onClick={() => open(index)}>
            {id}
          </button>
        ))}
      </nav>}

      <div class="desk" data-first={isOpening || undefined}>
        {isOpening && noteBox}
        <Flow
          title={exercise.title}
          steps={steps}
          selected={selected}
          onSelect={setSelected}
          changed={changed}
          arriving={arriving}
          caption={ran ? 'What the query does, as a flow' : 'The flow, in Parabola'}
        />
        <Worksheet
          exercise={exercise}
          choice={choice}
          step={steps[selected]!}
          status={status}
          result={result}
          extra={new Set(result ? extraRows(result, right) : [])}
          error={blankError(exercise)}
          onChoose={choose}
          onRun={() => start(choice)}
        />
        {!isOpening && noteBox}
      </div>

      <p class="fine">
        {`${exercise.isNew ? 'New for this site: this exercise. Also new' : 'From the SQL course I wrote for our specialist in July 2025. New for this site'}: the side-by-side view. All data is invented.`}
      </p>
    </div>
  );
}
