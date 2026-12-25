import type { HistoryStep, Outcome } from '../logic/types';
import { conditionName, placeName } from '../logic/words';

const TITLES: Record<HistoryStep['by'], string> = {
  file: 'First reading of the export',
  global: 'Set by global rule',
  org: 'Set by org rule',
  state: 'Set by state rule',
  person: 'Changed by hand',
};

export function RowHistory({ outcome: { product, history } }: { outcome: Outcome }) {
  return (
    <div class="mr-history">
      <ol aria-label={`How ${product.name} got its category`}>
        {history.map(({ by, rule, when, category, subCategory }) => (
          <li key={by} class={`is-${by}`}>
            <b>{TITLES[by]}{rule !== undefined && ` ${rule}`}</b>
            <span>{placeName({ category, subCategory })}</span>
            {when && <ul>{when.map((condition) => <li key={conditionName(condition)}>{conditionName(condition)}</li>)}</ul>}
            {by === 'file' && <p>Category “{product.sourceCategory}”, brand “{product.brand}”</p>}
          </li>
        ))}
      </ol>
      {product.label && <p class="mr-label"><b>On the package</b> {product.label} <small>Added for this site</small></p>}
    </div>
  );
}
