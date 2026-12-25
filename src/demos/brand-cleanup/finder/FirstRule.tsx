import { useRef, useState } from 'preact/hooks';
import type { Brand } from '../data/brands';
import { erasedByFirstRule, type Erased } from '../logic/rule';
import { Logo } from '../logos-all';
import { SidePanel } from './SidePanel';

const RULES = [{ id: 'first', label: 'My first rule' }, { id: 'released', label: 'The released rule' }] as const;
type RuleId = typeof RULES[number]['id'];

const Value = ({ field, value }: { field: Erased['field']; value: string }) =>
  field === 'logo' ? <Logo logo={value} class="f-rule__logo" /> : <span class="f-rule__site">{value}</span>;

export function FirstRule({ brands, onClose }: { brands: readonly Brand[]; onClose: () => void }) {
  const panel = useRef<HTMLElement>(null);
  const [rule, setRule] = useState<RuleId>('first');
  const isFirst = rule === 'first';
  function seeReleased() {
    setRule('released');
    panel.current!.focus({ preventScroll: true });
  }

  return (
    <SidePanel panel={panel} title="Whose words win?" onClose={onClose}>
      <div class="f-rules" role="group" aria-label="Version of the rule">
        {RULES.map(({ id, label }) => <button key={id} type="button" aria-pressed={id === rule} onClick={() => setRule(id)}>{label}</button>)}
      </div>
      <ul class={isFirst ? 'f-rule is-first' : 'f-rule'}>
        {erasedByFirstRule(brands).map(({ brand, field, own, shared }) => (
          <li key={brand + field}>
            <p><b>{brand}</b> <span>{field}</span></p>
            <div class="f-rule__own"><small>The store’s own</small><Value field={field} value={own} /><i>{isFirst ? 'Erased' : 'Kept'}</i></div>
            <div class="f-rule__shared"><small>The verified list</small><Value field={field} value={shared} /><i>{isFirst ? 'Replaces it' : 'Not used'}</i></div>
          </li>
        ))}
      </ul>
      <div class="f-foot">
        <p role="status">
          {isFirst
            ? 'My first ticket let the list replace both. An engineer asked about it.'
            : 'So I reversed it. A store’s own work stays.'}
        </p>
        {isFirst && <button type="button" class="s-btn s-btn--main" onClick={seeReleased}>See what shipped</button>}
      </div>
    </SidePanel>
  );
}
