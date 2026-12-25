import { lineText, matchesStep, queryLines, tokens } from './lesson';
import type { Exercise, Option, Step, Table } from './types';

export type Status = 'idle' | 'running' | 'done' | 'error';

interface Props {
  exercise: Exercise;
  choice: Option | null;
  step: Step;
  status: Status;
  result: Table | null;
  extra: ReadonlySet<number>;
  error: string;
  onChoose: (option: Option) => void;
  onRun: () => void;
}

const LINE_HEIGHT = 18;

const roomFor = (exercise: Exercise) =>
  Math.max(...[null, ...exercise.options].map((option) => queryLines(exercise, option).length)) * LINE_HEIGHT;

function Query({ exercise, choice, step }: Pick<Props, 'exercise' | 'choice' | 'step'>) {
  return (
    <div class="editor" tabIndex={0} role="group" aria-label="SQL query" style={{ minHeight: `${roomFor(exercise) + 16}px` }}>
      {queryLines(exercise, choice).map((line, index) => (
        <div class="line" key={index} data-lit={matchesStep(lineText(line), step) || undefined}>
          <span class="line-number" aria-hidden="true">{index + 1}</span>
          <code>
            {line.map(({ text, isAnswer }) => {
              const indent = isAnswer ? text.match(/^\s*/)![0] : '';
              const words = tokens(text.slice(indent.length)).map((token, i) =>
                token.kind === 'plain' ? token.text : <span key={i} class={token.kind}>{token.text}</span>);
              return isAnswer ? <>{indent}<mark data-empty={!choice || undefined}>{words}</mark></> : words;
            })}
          </code>
        </div>
      ))}
    </div>
  );
}

function Results({ status, result, extra, error }: Pick<Props, 'status' | 'result' | 'extra' | 'error'>) {
  if (status === 'error') return <pre class="sql-error" data-testid="sql-error">{error}</pre>;
  if (status === 'running') return <p class="empty">Running…</p>;
  if (!result) return <p class="empty">Fill the blank, then press Run.</p>;
  return (
    <div class="grid" tabIndex={0} role="group" aria-label="Query result">
      <table>
        <thead>
          <tr>
            <th scope="col"><span class="sr-only">Row</span></th>
            {result.columns.map((column) => <th key={column} scope="col">{column}</th>)}
          </tr>
        </thead>
        <tbody>
          {result.rows.map((row, index) => (
            <tr key={index} data-extra={extra.has(index) || undefined}>
              <td>{index + 1}</td>
              {row.map((cell, column) => <td key={column}>{cell ?? <i>null</i>}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {result.rows.length === 0 && <p class="empty">Query produced no results</p>}
    </div>
  );
}

export function Worksheet({ exercise, choice, step, status, result, extra, error, onChoose, onRun }: Props) {
  return (
    <section class="worksheet" aria-label="SQL worksheet">
      <p class="pane-name">The same steps, in a SQL worksheet</p>
      <div class="sheet-window">
        <div class="query">
          <p class="sheet-tab">SQL course</p>
          <Query exercise={exercise} choice={choice} step={step} />
          <div class="answers" role="group" aria-label="Fill the blank">
            <div class="options">
              {exercise.options.map((option) => (
                <button key={option.label} type="button" class="option" aria-pressed={choice === option} onClick={() => onChoose(option)}>
                  {option.label}
                </button>
              ))}
            </div>
            <button type="button" class="run" data-hot={(choice && status === 'idle') || undefined} aria-disabled={status === 'running'} onClick={onRun}>
              <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2.5 1.2v9.6L10.5 6z" fill="currentColor" /></svg>
              Run
            </button>
          </div>
        </div>
        <div class="results">
          <p class="results-head">
            <span class="results-tab">Results</span>
            <span data-testid="outcome" data-outcome={status}>
              {status === 'done' && result && <>Query succeeded · <b>{result.rows.length}</b> rows</>}
              {status === 'error' && 'Query failed'}
            </span>
          </p>
          <Results status={status} result={result} extra={extra} error={error} />
        </div>
      </div>
    </section>
  );
}
