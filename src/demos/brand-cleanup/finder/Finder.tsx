import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { NOTES, SELLS, type Brand } from '../data/brands';
import type { Job } from '../data/jobs';
import { costOf, FINDER_START, viewOf, type FinderState } from '../logic/finder';
import { LEVELS, planFor, type Pile, type Plan } from '../logic/match';
import { companyOf } from '../logic/owners';
import { plural } from '../logic/store';
import { CostCards } from './CostCards';
import { SidePanel } from './SidePanel';
import { useFlip } from './useFlip';

const CHECK_MS = 1000;
interface NameProps {
  brand: Brand;
  isMixed: boolean;
  isPulled: boolean;
  onPull: () => void;
}

function Name({ brand: { id, name, products }, isMixed, isPulled, onPull }: NameProps) {
  const content = <>{name} <small>{products}</small></>;
  if (!isMixed && !isPulled) return <span class="f-name" data-flip={id}>{content}</span>;
  return (
    <button type="button" class="f-name f-name--button" data-flip={id} onClick={onPull}>
      <span class="k-hidden">{isPulled ? 'Put back' : 'Pull out'} </span>{content}
    </button>
  );
}

interface FinderProps {
  brands: readonly Brand[];
  jobs: readonly Job[];
  onClose: () => void;
  onRun: (plan: Plan) => void;
}

export function Finder({ brands, jobs, onClose, onRun }: FinderProps) {
  const [state, setState] = useState<FinderState>(FINDER_START);
  const [isChecked, setChecked] = useState(true);
  const [isForced, setForced] = useState(false);
  const slider = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const panel = useRef<HTMLElement>(null);
  const { level, pulled, isPersonal } = state;
  const { piles, mixed, left, text, next } = viewOf(brands, state, isChecked);
  const plan = planFor(piles);
  const costs = isForced ? costOf(piles, { brands, jobs }) : [];
  const lost = costs.reduce((sum, { products }) => sum + products, 0);
  useFlip(list, piles.map((pile) => pile[0]!.id).join());

  useEffect(() => {
    if (list.current) list.current.scrollTop = 0;
  }, [mixed.length, left.length]);

  useEffect(() => {
    if (isChecked) return;
    const timer = setTimeout(() => setChecked(true), CHECK_MS);
    return () => clearTimeout(timer);
  }, [level, isChecked]);

  useLayoutEffect(() => {
    const box = panel.current!;
    if (box.contains(document.activeElement)) return;
    (box.querySelector<HTMLElement>('.f-pile--mixed button, .f-foot button') ?? box).focus({ preventScroll: true });
  }, [state, isForced]);

  function moveTo(to: number) {
    setState({ ...FINDER_START, level: to });
    setChecked(to === 0);
    setForced(false);
  }

  function togglePull(id: string) {
    const names = new Set(pulled);
    if (!names.delete(id)) names.add(id);
    setState({ ...state, pulled: names });
  }

  const noteOf = (brand: Brand) => NOTES[brand.id] ?? `belongs with ${companyOf(brand)}`;

  function pileClass(pile: Pile) {
    if (mixed.includes(pile)) return 'f-pile f-pile--mixed';
    if (left.includes(pile[0]!)) return 'f-pile f-pile--left';
    return pile.length > 1 ? 'f-pile f-pile--many' : 'f-pile';
  }

  return (
    <SidePanel
      panel={panel}
      first={slider}
      title="Group lookalikes"
      aside={<p class="f-count"><b>{piles.length}</b> brands<span> from {brands.length} names</span></p>}
      onClose={onClose}
    >
      <div class="f-slider">
        <input
          ref={slider}
          type="range"
          min={0}
          max={LEVELS.length - 1}
          step={1}
          value={level}
          aria-label="How different the names may be"
          aria-valuetext={LEVELS[level]!.name}
          onInput={(event) => moveTo(event.currentTarget.valueAsNumber)}
        />
        <ol aria-hidden="true">
          {LEVELS.map(({ name }, index) => <li key={name} class={index === level ? 'is-on' : undefined}>{name}</li>)}
        </ol>
      </div>
      {isForced && <CostCards costs={costs} />}
      <ul class="f-piles" ref={list} hidden={isForced} tabIndex={0} aria-label="Piles of names">
        {piles.map((pile) => {
          const isMixed = mixed.includes(pile);
          const [first] = pile;
          return (
            <li key={first!.id} class={pileClass(pile)}>
              {pile.map((brand) => (
                <Name key={brand.id} brand={brand} isMixed={isMixed} isPulled={!isPersonal && pulled.has(brand.id)} onPull={() => togglePull(brand.id)} />
              ))}
              {isMixed && <p class="f-sites">{pile.filter(({ id }) => SELLS[id]).map(({ id, name }) => `${name}, ${SELLS[id]}`).join(' ≠ ')}</p>}
              {left.includes(first!) && <p class="f-note">{noteOf(first!)}</p>}
            </li>
          );
        })}
      </ul>
      <div class="f-foot">
        <p role="status">{isForced ? `${plural(lost, 'product')} now ${lost === 1 ? 'carries' : 'carry'} the wrong name, and Reassign has no undo.` : text}</p>
        {mixed.length > 0 && (
          <button type="button" class={isForced ? 's-btn s-btn--main' : 's-btn'} onClick={() => setForced(!isForced)}>{isForced ? 'Go back' : 'Merge anyway'}</button>
        )}
        {next === 'place' && <button type="button" class="s-btn s-btn--main" onClick={() => setState({ ...state, isPersonal: true })}>Place the last {left.length}</button>}
        {next === 'run' && plan.moves.length > 0 && (
          <button type="button" class="s-btn s-btn--main" onClick={() => onRun(plan)}>Reassign all {plan.moves.length}</button>
        )}
      </div>
    </SidePanel>
  );
}
