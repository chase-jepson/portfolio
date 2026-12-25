import { useState } from 'preact/hooks';
import { CURATED, type CuratedBrand } from '../data/brands';
import { Logo } from '../logos-all';
import { siteAt, summaryOf } from '../logic/sheet';
import { CHECKS, isWrongSite, OPEN_BRAND, toneOf, verify, type Check, type SheetAction, type SheetState } from '../logic/verify';

const HEADS = ['name', 'website', 'brand_ref_id', 'description', 'states', 'Name', 'Website', 'States', 'Description', 'image'];
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'K'];
const LABELS: Record<Check, string> = { name: 'Name', website: 'Website', states: 'States', description: 'Description' };
const DONE: SheetState = { website: '', checks: { name: true, website: true, states: true, description: true }, hasLogo: true };

const ROWS = CURATED.toSorted((a, b) => Number(b.name === OPEN_BRAND) - Number(a.name === OPEN_BRAND));

const refId = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

interface RowProps {
  brand: CuratedBrand;
  number: number;
  state?: SheetState;
  shown: string;
  onSite: (website: string) => void;
  onTick: (check: Check) => void;
}

function Row({ brand: { name, website: finalSite, description, states, logo }, number, state, shown, onSite, onTick }: RowProps) {
  const { checks, hasLogo } = state ?? DONE;
  const website = state?.website ?? finalSite;
  return (
    <tr class={`is-${toneOf(state ?? DONE)}${state ? ' v-open' : ''}`}>
      <th aria-hidden="true">{number}</th>
      <td class="v-name">{name}</td>
      <td class="v-site"><button type="button" aria-pressed={shown === website} onClick={() => onSite(website)}>{website}</button></td>
      <td class="v-ref">{refId(name)}</td>
      <td class="v-text">{description}</td>
      <td class="v-states">{states.join(', ')}</td>
      {CHECKS.map((check) => (
        <td key={check} class="v-check">
          <label>
            <input type="checkbox" checked={checks[check]} disabled={!state} aria-label={`${LABELS[check]} verified: ${name}`} onChange={() => onTick(check)} />
            <span aria-hidden="true">{LABELS[check]}</span>
          </label>
        </td>
      ))}
      <td class="v-logo">{hasLogo && <Logo logo={logo} class="v-logo__image" />}</td>
    </tr>
  );
}

export function Sheet({ state, dispatch }: { state: SheetState; dispatch: (action: SheetAction) => void }) {
  const [shown, setShown] = useState(state.website);
  const site = siteAt(shown)!;
  const canFix = isWrongSite(state) && shown === state.website;

  function fix() {
    const action = { type: 'fix-website' } as const;
    dispatch(action);
    setShown(verify(state, action).website);
  }

  return (
    <main class="v-page">
      <div class="v-grid" tabIndex={0} role="region" aria-label="Brands sheet">
        <table class="v-table">
          <thead>
            <tr class="v-letters" aria-hidden="true"><th />{LETTERS.map((letter) => <th key={letter}>{letter}</th>)}</tr>
            <tr><th aria-hidden="true">1</th>{HEADS.map((label, index) => <th key={index} scope="col">{label}</th>)}</tr>
          </thead>
          <tbody>
            {ROWS.map((brand, index) => (
              <Row
                key={brand.name}
                brand={brand}
                number={index + 2}
                state={brand.name === OPEN_BRAND ? state : undefined}
                shown={shown}
                onSite={setShown}
                onTick={(check) => dispatch({ type: 'tick', check })}
              />
            ))}
          </tbody>
        </table>
      </div>
      <section class="v-browser" aria-label="The brand’s website">
        <p class="v-address">{shown}</p>
        <div class="v-site-page">
          <Logo logo={site.logo} class="v-site-page__logo" />
          <div>
            <h2>{site.name}</h2>
            <p>{site.description}</p>
            <p class="v-site-page__states">Find us in {site.states}</p>
          </div>
        </div>
        {canFix && (
          <div class="v-choice">
            {!state.checks.website && <button type="button" class="s-btn" onClick={() => dispatch({ type: 'tick', check: 'website' })}>That’s {OPEN_BRAND}</button>}
            <button type="button" class="s-btn" onClick={fix}>Find another site</button>
          </div>
        )}
      </section>
      <table class="v-summary">
        <thead><tr><th scope="col">Total Brand Count</th><th scope="col">{CURATED.length}</th><th scope="col"><span>Percent </span>Complete</th></tr></thead>
        <tbody>
          {summaryOf(state).map(({ label, count, percent }) => (
            <tr key={label} class={percent === 100 ? 'is-done' : undefined}><th scope="row">{label}</th><td>{count}</td><td>{percent}%</td></tr>
          ))}
        </tbody>
      </table>
      <p class="v-about">Rebuilt from my working sheet. The brands and websites are invented.</p>
    </main>
  );
}
