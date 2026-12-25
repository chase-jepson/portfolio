import { useEffect, useRef, useState } from 'preact/hooks';
import { boxes, rewrites, STORE } from './boxes';
import { clockAfter, morningAfter, OPENS_AT, type Move, type Moves } from './night';
import { Check } from '../lesson/icons.tsx';
import { reveal } from '../reveal';
import './checklist.css';
import { Handoff } from './Handoff.tsx';

const isCheckFirst = (index: number) => index % 3 === 1;
const START: { moves: Moves; done: Move[]; at: number } = { moves: boxes.map(() => undefined), done: [], at: 0 };

function Morning({ moves, onAgain, onNext }: { moves: Moves; onAgain: () => void; onNext: () => void }) {
  const { problems, caught, traps, repeated } = morningAfter(boxes, moves);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return (
    <div class="morning">
      <h2 ref={heading} tabIndex={-1}>
        {problems.length === 0 ? 'The doors open, and nothing goes wrong.' : 'The doors open.'}
      </h2>
      <p>
        {problems.length === 0
          ? `You stopped at all ${traps} boxes that only looked done. A quiet morning is the whole job.`
          : `${problems.length} ${problems.length === 1 ? 'box' : 'boxes'} looked done and ${problems.length === 1 ? 'wasn’t' : 'weren’t'}.${caught > 0 ? ` You caught ${caught}.` : ''}`}
        {repeated > 0 && ' You also redid a box that already had proof.'}
      </p>
      {problems.length > 0 && (
        <ul class="problems">
          {problems.map(({ label, result, proof }) => (
            <li key={label}><b>{result}</b> <span>{`Box: ${label}. Proof it needed: ${proof.charAt(0).toLowerCase()}${proof.slice(1)}.`}</span></li>
          ))}
        </ul>
      )}
      <h3>What I changed</h3>
      <p>I rewrote the boxes to ask for proof. Two, paraphrased:</p>
      <table class="rewrites">
        <thead><tr><th scope="col">First draft</th><th scope="col">What we used</th></tr></thead>
        <tbody>{rewrites.map(({ before, after }) => <tr key={before}><td>{before}</td><td>{after}</td></tr>)}</tbody>
      </table>
      <Handoff />
      <div class="actions">
        <button type="button" class="primary" onClick={onNext}>Next: two lost products</button>
        <button type="button" onClick={onAgain}>Play the night again</button>
      </div>
    </div>
  );
}

export function LaunchNight({ onNext }: { onNext: () => void }) {
  const [{ moves, done, at }, setNight] = useState(START);
  const list = useRef<HTMLOListElement>(null);
  const isMorning = moves.every((move) => move !== undefined);

  const show = () => {
    requestAnimationFrame(() => list.current?.querySelector<HTMLButtonElement>('[data-open] .box')?.focus({ preventScroll: true }));
    reveal(() => list.current?.querySelector('[data-open]'));
  };
  const decide = (index: number, move: Move) => {
    const next = moves.with(index, move);
    const left = next.indexOf(undefined);
    setNight({ moves: next, done: [...done, move], at: left });
    if (left === -1) window.scrollTo(0, 0);
    else show();
  };
  const open = (index: number) => {
    setNight({ moves: moves.with(index, undefined), done, at: index });
    show();
  };
  const again = () => {
    setNight(START);
    window.scrollTo(0, 0);
  };

  return (
    <div class="night" data-morning={isMorning || undefined}>
      <aside class="sky" style={{ '--dawn': `${Math.round((moves.filter(Boolean).length / boxes.length) * 100)}%` }}>
        <p class="sky-time" role="timer" aria-label="Time">{isMorning ? OPENS_AT : clockAfter(done)}</p>
        <p class="sky-line">{isMorning ? `${STORE} is open.` : `${STORE} opens at ${OPENS_AT}.`}</p>
        <p class="sky-rule">A box counts only when you can point at the proof.</p>
      </aside>

      <div class="wiki">
        <h1>Migration checklist</h1>
        {isMorning ? (
          <Morning moves={moves} onAgain={again} onNext={onNext} />
        ) : (
          <>
            <p class="wiki-intro">A store switches systems tonight. Which boxes only look done?</p>
            <ol class="boxes" ref={list}>
              {boxes.map((box, index) => {
                const isOpen = index === at;
                const isTicked = moves[index] !== undefined;
                const answers = [
                  <button key="tick" type="button" onClick={() => decide(index, 'tick')}>{box.tick}</button>,
                  <button key="check" type="button" onClick={() => decide(index, 'check')}>{box.check}</button>,
                ];
                return (
                  <li key={box.id} data-open={isOpen || undefined} data-ticked={isTicked || undefined}>
                    {box.section !== boxes[index - 1]?.section && <h2>{box.section}</h2>}
                    <button
                      type="button"
                      class="box"
                      role="checkbox"
                      aria-checked={isTicked}
                      aria-describedby={isOpen ? `seen-${box.id}` : undefined}
                      onClick={() => (isOpen ? decide(index, 'tick') : open(index))}
                    >
                      <span class="tick" aria-hidden="true">{isTicked && <Check />}</span>
                      <span>{box.label}</span>
                    </button>
                    {isOpen && (
                      <div class="evidence">
                        <p id={`seen-${box.id}`}>{box.seen}</p>
                        <div class="actions">{isCheckFirst(index) ? answers.toReversed() : answers}</div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </div>
      <p class="fine">
        Boxes paraphrased from my checklist and import guide. The store and the night are invented.
      </p>
    </div>
  );
}
