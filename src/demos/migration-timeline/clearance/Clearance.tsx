import { useRef, useState } from 'preact/hooks';
import { reveal } from '../reveal';
import './clearance.css';
import { CALLS, hitByAccident, newPrice, OFFER, oldPrice, PACKAGES, type Call } from './tags';

const money = (amount: number) => `$${amount}`;

export function Clearance({ onNext }: { onNext: () => void }) {
  const [isMoved, setMoved] = useState(false);
  const [call, setCall] = useState<Call | null>(null);
  const note = useRef<HTMLDivElement>(null);
  const hit = hitByAccident(PACKAGES);

  const move = () => {
    setMoved(true);
    reveal(() => note.current);
  };
  const decide = (next: Call) => {
    setCall(next);
    reveal(() => note.current);
  };
  const again = () => {
    setMoved(false);
    setCall(null);
    window.scrollTo(0, 0);
  };

  return (
    <div class="clearance">
      <h1>Can this discount move?</h1>
      <p class="lead">{money(OFFER.price)} for any package tagged “{OFFER.name}”.</p>

      <ul class="shelf" data-moved={isMoved || undefined}>
        {PACKAGES.map((each) => {
          const [before, after] = [oldPrice(each), newPrice(each, PACKAGES)];
          const isWrong = isMoved && after < before;
          return (
            <li key={each.id} data-wrong={isWrong || undefined}>
              <div class="pouch" aria-hidden="true">
                <span class="pouch-name">Plum<br />Gummies</span>
                {each.tag && <span class="pouch-tag">{each.tag}</span>}
              </div>
              <div class="pouch-facts">
                <p><b>{each.product}</b>{each.note}{each.tag && <span class="sr-only">, tagged {each.tag}</span>}</p>
                <dl>
                  <div><dt>Old system</dt><dd>{money(before)}</dd></div>
                  <div><dt>Treez</dt><dd class="after">{isMoved ? money(after) : '–'}{isWrong && <span class="sr-only"> (should be {money(before)})</span>}</dd></div>
                </dl>
              </div>
            </li>
          );
        })}
      </ul>

      <div class="clearance-note" ref={note}>
        <div class="coach" role="status" data-tone={call ? (call.isRight ? 'right' : 'wrong') : isMoved ? 'wrong' : undefined}>
          {call ? <><p class="coach-lead">{call.lead}</p><p>{call.result}</p></>
            : isMoved ? (
              <>
                <p class="coach-lead">{`${hit.length} fresh packages are ${money(OFFER.price)} too.`}</p>
                <p>A Treez discount points at products, not packages. What do you do?</p>
              </>
            ) : <><p class="coach-lead">It looks easy.</p><p>Move it and check the shelf.</p></>}
        </div>
        <div class="actions">
          {!isMoved && <button type="button" class="primary" onClick={move}>Move the discount</button>}
          {isMoved && !call?.isRight && CALLS.map((option) => (
            <button key={option.id} type="button" aria-pressed={call?.id === option.id} onClick={() => decide(option)}>{option.label}</button>
          ))}
          {call?.isRight && (
            <>
              <button type="button" class="primary" onClick={onNext}>Next: launch night</button>
              <button type="button" onClick={again}>Start over</button>
            </>
          )}
        </div>
      </div>
      <p class="fine">Our onboarding lead worked with the store. AI helped me write the scripts that moved its discounts. The store here is invented.</p>
    </div>
  );
}
