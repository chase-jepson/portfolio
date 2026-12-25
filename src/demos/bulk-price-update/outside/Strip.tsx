import { useState } from 'preact/hooks';
import { doublePressCheck } from '../../double-press';
import type { Demo, DemoAction } from '../state/demo';
import { PARTS, VERSIONS, guideFor } from './guide';
import './outside.css';

const order = VERSIONS.map(({ id }) => id);

export function Strip({ demo, send }: { demo: Demo; send: (step: DemoAction) => void }) {
  const { text, next } = guideFor(demo);
  const at = order.indexOf(demo.version);
  const [isSecondHalf] = useState(doublePressCheck);
  return (
    <header class="o-strip">
      <div class="o-top">
        <div class="o-switch" role="group" aria-label="Three versions of one page">
          {VERSIONS.map(({ id, when, name }) => (
            <button key={id} type="button" aria-pressed={id === demo.version} onClick={() => send({ on: 'demo', type: 'version', version: id })}>
              <b>{name}</b> <span class="o-when">{when}</span><span class="o-when-short">{when.slice(0, 3)} {when.slice(-4)}</span>
            </button>
          ))}
        </div>
        <ul class="o-parts" aria-label="What this version has">
          {PARTS.map(({ name, since }) => {
            const isIn = order.indexOf(since) <= at;
            return <li key={name} class={isIn ? 'is-in' : undefined}><i aria-hidden="true" />{name}<span class="o-hidden">{isIn ? ': yes' : ': not yet'}</span></li>;
          })}
        </ul>
      </div>
      <div class="o-guide">
        <p role="status">{text}</p>
        <button type="button" class="o-next" aria-disabled={!next || undefined} onClick={(event) => next && !isSecondHalf(event) && send(next.step)}>{next?.label ?? 'One moment…'}</button>
      </div>
    </header>
  );
}
