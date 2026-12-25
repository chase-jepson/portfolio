import { Button } from '../../kit/Button';
import { StorePicker, type StoreChoice } from '../../migration-wizard/StorePicker';
import { WizardCard } from '../../migration-wizard/Wizard';
import type { StoreRun } from '../logic/run';

interface StaleStoresProps {
  entries: readonly StoreRun[];
  choices: readonly StoreChoice[];
  selected: readonly string[];
  onSelect: (selected: string[]) => void;
  onBack: () => void;
}

export function StaleStores({ entries, choices, selected, onSelect, onBack }: StaleStoresProps) {
  return (
    <>
      <WizardCard title="Stores Requiring Review" text="Choose the stores to approve now. Other failed stores and completed results stay in this run." end={<Button look="text" onClick={onBack}>Back to Import</Button>}>
        <StorePicker stores={choices} selected={selected} onChange={onSelect} />
      </WizardCard>
      <WizardCard title="Store data changed after approval">
        <dl class="dm-changes">
          {entries.flatMap(({ storeId, approved, failure }) =>
            (failure?.differences ?? []).map(({ distributor, field, expected, actual }) => (
              <div key={`${storeId} ${distributor} ${field}`}>
                <dt>Store {approved.name} · {distributor} · {field}</dt>
                <dd>Expected: {expected}</dd>
                <dd>Actual: {actual}</dd>
              </div>
            )),
          )}
        </dl>
      </WizardCard>
    </>
  );
}
