import { CURATED } from '../data/brands';
import type { Cost } from '../logic/owners';
import { Logo } from '../logos-all';

const SAMPLE: Readonly<Record<string, string>> = { b17: 'Plum Tin Prerolls', b21: 'Pink Grapefruit Gummies' };

export function CostCards({ costs }: { costs: readonly Cost[] }) {
  return (
    <ul class="f-costs" aria-label="What a shopper sees">
      {costs.map(({ owner, gone, products, kept }) => (
        <li key={`${kept.id} ${owner}`}>
          <Logo logo={CURATED.find(({ name }) => name === kept.name)?.logo} class="f-costs__logo" />
          <p>
            <small>On the menu</small>
            <b>{SAMPLE[owner] ?? `${gone} product`}</b>
            <span>by {kept.name}</span>
          </p>
          <p class="f-costs__truth">Made by {gone}. {products} of its products now {products === 1 ? 'says' : 'say'} {kept.name}.</p>
        </li>
      ))}
    </ul>
  );
}
