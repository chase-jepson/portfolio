import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { doublePressCheck } from '../../double-press';
import '../../kit/css/fonts.css';
import { categoryOf, caught, DRAFT, EXCEPTION, FIRST_FILE, NEXT_FILE, TRAP_ID } from './rule';
import './rule.css';

type Stage = 'read' | 'preview' | 'narrowed' | 'saved' | 'next';
const FIELDS = { name: 'product name', sourceCategory: 'source category' } as Record<string, string>;
const OPERATORS = { equals: 'equals', contains: 'contains', notContains: 'does not contain' } as Record<string, string>;

export function TeachRule({ onNext }: { onNext: () => void }) {
  const [stage, setStage] = useState<Stage>('read');
  const [miss, setMiss] = useState('');
  const [isSecondHalf] = useState(doublePressCheck);

  const note = useRef<HTMLDivElement>(null);
  const isPressed = useRef(false);
  useLayoutEffect(() => {
    if (isPressed.current && document.activeElement === document.body) note.current!.focus({ preventScroll: true });
    isPressed.current = false;
  });

  const go = (next: Stage) => {
    isPressed.current = true;
    setStage(next);
    setMiss('');
    window.scrollTo(0, 0);
  };
  const dropSecondHalf = (event: MouseEvent) => {
    if (!isSecondHalf(event)) return;
    event.preventDefault();
    event.stopPropagation();
  };
  const isEditing = stage === 'preview' || stage === 'narrowed';
  const conditions = stage === 'read' || stage === 'preview' ? DRAFT : [...DRAFT, EXCEPTION];
  const file = stage === 'next' ? NEXT_FILE : FIRST_FILE;
  const saved = stage === 'saved' || stage === 'next' ? conditions : null;
  const matched = caught(FIRST_FILE, conditions);
  const sorted = caught(NEXT_FILE, conditions).length;

  const judge = (id: string, name: string) => (id === TRAP_ID ? go('narrowed') : setMiss(`${name} is one of the store’s pre-rolls. Look for the name that isn’t.`));

  const coach = {
    read: { lead: 'This store calls its pre-rolls “twigs”.', text: 'The export files them under Buds, so they arrive as flower.', action: <button type="button" class="primary" onClick={() => go('preview')}>Write the rule</button> },
    preview: { lead: 'Read the names before you save.', text: 'One isn’t a pre-roll. Select it.', action: null },
    narrowed: { lead: 'Caught before it changed anything.', text: '“Twig” also matched Twiggy Lane, a jar of flower.', action: <button type="button" class="primary" onClick={() => go('saved')}>Create the rule</button> },
    saved: { lead: 'Four products fixed with one rule.', text: 'The rule stays with the store.', action: <button type="button" class="primary" onClick={() => go('next')}>Load the next file</button> },
    next: { lead: `${sorted} new pre-rolls arrived sorted.`, text: 'Nobody touched this file, and the new jar stayed flower.', action: null },
  }[stage];

  return (
    <div class="teach" onClickCapture={dropSecondHalf}>
      <h1>Teach it once, and later files follow</h1>
      <p class="lead">For stores coming from other systems. It’s in production, and no customer has migrated through it yet.</p>
      <div class="teach-desk">
        <div ref={note} class="teach-note" tabIndex={-1}>
          <div class="coach" role="status" data-tone={stage === 'narrowed' || stage === 'saved' || stage === 'next' ? 'right' : undefined}>
            <p class="coach-lead">{coach.lead}</p>
            <p>{miss || coach.text}</p>
          </div>
          <div class="actions">
            {coach.action}
            {stage === 'next' && (
              <>
                <a class="primary" href="/work/migration-rules/" target="_top">Open the full demo</a>
                <button type="button" onClick={() => go('read')}>Start over</button>
                <button type="button" onClick={onNext}>Back to the map</button>
              </>
            )}
          </div>
        </div>

        <div class="tz">
          {isEditing ? (
            <section class="tz-card" aria-label="New rule">
              <h2>New rule</h2>
              {conditions.map(({ field, op, value }, at) => (
                <p key={value} class="tz-line" data-new={(stage === 'narrowed' && at === 2) || undefined}>
                  <span class="tz-word">{at === 0 ? 'WHEN' : 'AND'}</span><span class="tz-pill">{FIELDS[field]}</span><span class="tz-pill">{OPERATORS[op]}</span><span class="tz-pill">{value}</span>
                </p>
              ))}
              <p class="tz-line"><span class="tz-word">THEN</span><span class="tz-pill">Preroll</span><span class="tz-pill">Flower</span></p>
              <div class="tz-preview">
                <p><b data-testid="matches">{`${matched.length} rows match · ${matched.length} rows change`}</b></p>
                <ul>
                  {matched.map(({ id, name }) => (
                    <li key={id}>{stage === 'preview' ? <button type="button" onClick={() => judge(id, name)}>{name}</button> : name}</li>
                  ))}
                </ul>
              </div>
            </section>
          ) : (
            <section class="tz-card tz-file" aria-label={stage === 'next' ? 'The next file' : 'The first file'}>
              <h2>{stage === 'next' ? 'The next file' : 'The first file'}</h2>
              <table>
                <thead><tr><th scope="col">Product</th><th scope="col">In the export</th><th scope="col">Category</th></tr></thead>
                <tbody>
                  {file.map((product) => {
                    const category = categoryOf(product, saved);
                    return (
                      <tr key={product.id} data-ruled={category === 'Preroll' || undefined}>
                        <th scope="row">{product.name}</th><td>{product.sourceCategory}</td>
                        <td><span class="tz-chip">{category}</span>{category === 'Preroll' && <small>your rule</small>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          )}
        </div>
      </div>
      <p class="fine">A short version, on invented products. AI agents wrote the code, and I directed them. Platform engineers built and approved the first infrastructure.</p>
    </div>
  );
}
