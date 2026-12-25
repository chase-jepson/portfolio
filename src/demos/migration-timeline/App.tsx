import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentType } from 'preact';
import { addressFor, CHAPTERS, nextPart, openFrom, partOf, PARTS, REVIEW, type PartId } from './exercises';
import { MapPart } from './map/MapPart.tsx';

export interface PartProps { onNext: () => void }

const LOADERS: Readonly<Record<Exclude<PartId, 'map'>, () => Promise<ComponentType<PartProps>>>> = {
  clearance: () => import('./clearance/Clearance.tsx').then(({ Clearance }) => Clearance),
  'launch-night': () => import('./night/LaunchNight.tsx').then(({ LaunchNight }) => LaunchNight),
  'lost-products': () => import('./lesson/Lesson.tsx').then(({ Lesson }) => Lesson),
  'teach-a-rule': () => import('./rule/TeachRule.tsx').then(({ TeachRule }) => TeachRule),
};
const warmUp = (id: PartId) => {
  if (id !== 'map') LOADERS[id]().catch(() => undefined);
};

function LatePart({ id, onNext }: PartProps & { id: Exclude<PartId, 'map'> }) {
  const [Part, setPart] = useState<ComponentType<PartProps> | null>(null);
  const [hasFailed, setFailed] = useState(false);
  const load = () => {
    setFailed(false);
    LOADERS[id]().then((loaded) => setPart(() => loaded), () => setFailed(true));
  };
  useEffect(load, []);
  if (Part) return <Part onNext={onNext} />;
  return (
    <div class="late" role="status">
      {hasFailed ? <><p>This part didn’t load.</p><div class="actions"><button type="button" onClick={load}>Try again</button></div></> : <p>Loading…</p>}
    </div>
  );
}

const outer = () => window.parent;

export function App() {
  const [isReady, setIsReady] = useState(false);
  const [open, setOpen] = useState<PartId>('map');
  const [opensOnReview, setOpensOnReview] = useState(false);
  const [visited, setVisited] = useState<ReadonlySet<PartId>>(new Set(['map']));
  const current = useRef<HTMLButtonElement>(null);
  const chapter = PARTS.find(({ id }) => id === open)!.chapter;
  const siblings = PARTS.filter((part) => part.chapter === chapter);

  const visit = (id: PartId) => {
    setOpen(id);
    setVisited((before) => new Set([...before, id]));
  };
  useEffect(() => {
    const asked = openFrom(window.location.search, outer().location.search);
    if (asked) visit(partOf(asked));
    if (asked === REVIEW) setOpensOnReview(true);
    setIsReady(true);
  }, []);

  const show = (id: PartId) => {
    visit(id);
    window.scrollTo(0, 0);
    outer().history.replaceState(outer().history.state, '', addressFor(id, outer().location.href));
  };
  const showNext = (id: PartId) => {
    show(nextPart(id)?.id ?? 'map');
    requestAnimationFrame(() => current.current?.focus({ preventScroll: true }));
  };

  const partButton = ({ id, name }: (typeof PARTS)[number]) => (
    <button key={id} type="button" ref={open === id ? current : undefined} aria-current={open === id ? 'page' : undefined}
      onPointerEnter={() => warmUp(id)} onFocus={() => warmUp(id)} onClick={() => show(id)}>
      {name}
    </button>
  );

  return (
    <main data-ready={isReady}>
      <nav class="chapters" aria-label="Chapters">
        {CHAPTERS.map(({ id, number, name, tool }) => {
          const parts = PARTS.filter((part) => part.chapter === id);
          const isOnly = chapter === id && siblings.length === 1;
          return (
            <div key={id} class="chapter" data-open={chapter === id || undefined}>
              <button type="button" class="chapter-name" ref={isOnly ? current : undefined} aria-current={chapter === id ? 'true' : undefined}
                onPointerEnter={() => warmUp(parts[0]!.id)} onFocus={() => warmUp(parts[0]!.id)} onClick={() => show(parts[0]!.id)}>
                <b>{number}</b><span>{name}<small>{tool}</small></span>
              </button>
            </div>
          );
        })}
        {siblings.length > 1 && <div class="parts" role="group" aria-label="In this chapter">{siblings.map(partButton)}</div>}
      </nav>
      {PARTS.map(({ id, name }) => (
        <section key={id} class="part" id={`part-${id}`} aria-label={name} hidden={open !== id}>
          {id === 'map'
            ? <MapPart key={String(opensOnReview)} opensOnReview={opensOnReview} onNext={() => showNext('map')} />
            : visited.has(id) && <LatePart id={id} onNext={() => showNext(id)} />}
        </section>
      ))}
    </main>
  );
}
