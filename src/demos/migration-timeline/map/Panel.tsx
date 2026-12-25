import { MarkIcon } from '../marks.tsx';
import { STOPS, type Fix, type Row } from './drink';
import { KIND_INFO, MARK_INFO } from './kinds';
import type { Look } from './MapPart.tsx';
import { CARDS, STEPS } from './world';

interface Props {
  look: Look;
  reached: number | null;
  fix: Fix | null;
  fixes: readonly Fix[];
  onFix: (fix: Fix) => void;
  onStop: (at: number) => void;
  onCard: (card: number) => void;
  onHome: () => void;
  onNext: () => void;
}

const MarkLine = ({ card }: { card: number }) => {
  const { mark, title } = CARDS[card]!;
  return <p class="map-where"><MarkIcon mark={mark} /><span>{`Card ${card + 1}. ${title}`}</span></p>;
};

function RowTable({ name, row, changed = [] }: { name?: string; row: Row; changed?: readonly string[] }) {
  return (
    <table class="map-row">
      {name && <caption>{name}</caption>}
      <tbody>
        {Object.entries(row).map(([field, value]) => (
          <tr key={field} data-changed={changed.includes(field) || undefined}>
            <th scope="row">{field}</th>
            <td>{value}{changed.includes(field) && <span class="sr-only"> (changed)</span>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function StopPanel({ at, fix, fixes, onFix, onStop, onNext }: Props & { at: number }) {
  const stop = STOPS[at]!;
  const isReview = stop.id === 'review';
  const isLast = at === STOPS.length - 1;
  return (
    <>
      <MarkLine card={STEPS[stop.at]!.card} />
      <h1 tabIndex={-1}>{stop.title}</h1>
      <p>{stop.text}</p>
      {isReview && (
        <>
          <div class="map-fixes" role="group" aria-label="Where do you fix it?">
            {fixes.map((option) => (
              <button key={option.id} type="button" aria-pressed={fix?.id === option.id} data-wrong={fix?.id === option.id && !option.isRight ? '' : undefined} onClick={() => onFix(option)}>
                {option.label}
              </button>
            ))}
          </div>
          <p class="map-result" role="status">{fix && !fix.isRight ? fix.result : ''}</p>
        </>
      )}
      {stop.tables.map((table, index) => <RowTable key={index} {...table} />)}
      <div class="map-steps">
        <button type="button" disabled={at === 0} onClick={() => onStop(at - 1)}>Back</button>
        <span aria-label={`Stop ${at + 1} of ${STOPS.length}`}>{`${at + 1} / ${STOPS.length}`}</span>
        {isLast
          ? <button type="button" class="primary" onClick={onNext}>Next: a discount</button>
          : isReview
            ? <button type="button" onClick={() => onFix(fixes.find(({ isRight }) => isRight)!)}>Show the answer</button>
            : <button type="button" class="primary" onClick={() => onStop(at + 1)}>Next</button>}
      </div>
    </>
  );
}

export function Panel(props: Props) {
  const { look, reached, onStop, onHome, onCard } = props;
  if (look.kind === 'stop') return <StopPanel {...props} at={look.at} />;

  const follow = reached === null
    ? <button type="button" class="primary" onClick={() => onStop(0)}>Follow one drink</button>
    : <button type="button" class="primary" onClick={() => onStop(reached)}>Back to the drink</button>;

  if (look.kind === 'start') {
    return (
      <>
        <h1>{`${STEPS.length} steps in ${CARDS.length} cards`}</h1>
        <p>Can my template move one seltzer from another system into Treez?</p>
        <div class="actions">{follow}</div>
      </>
    );
  }
  if (look.kind === 'card') {
    const { mark, title, help, steps } = CARDS[look.card]!;
    return (
      <>
        <p class="map-where"><MarkIcon mark={mark} /><span>{`Card ${look.card + 1} of ${CARDS.length}`}</span></p>
        <h1>{title}</h1>
        <p>{MARK_INFO[mark].means}</p>
        {help && <p class="map-quote">{help}</p>}
        <p class="map-count">{`${steps.length} ${steps.length === 1 ? 'step' : 'steps'}. Select one.`}</p>
        <div class="actions">{follow}<button type="button" onClick={onHome}>Whole map</button></div>
      </>
    );
  }
  const { label, kind, card } = STEPS[look.step]!;
  return (
    <>
      <MarkLine card={card} />
      <h1>{label}</h1>
      <p aria-live="polite">{label === kind ? KIND_INFO[kind].does : <><b>{kind}.</b> {KIND_INFO[kind].does}</>}</p>
      <div class="actions">{follow}<button type="button" onClick={() => onCard(card)}>Whole card</button></div>
    </>
  );
}

