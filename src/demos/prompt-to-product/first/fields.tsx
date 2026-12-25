import { useId } from 'preact/hooks';
import { Cross } from './icons';
import { Pick } from './parts';

interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  isFaded?: boolean;
  inputMode?: 'decimal' | 'numeric';
}

export function Field({ label, value, onChange, isFaded, inputMode }: FieldProps) {
  const id = useId();
  return (
    <div class={isFaded ? 'f-field is-faded' : 'f-field'}>
      <label for={id}>{label}</label>
      <input id={id} type="text" inputMode={inputMode} value={value} readOnly={isFaded} onInput={(event) => onChange(event.currentTarget.value)} />
    </div>
  );
}

export function LongField({ label, value, onChange }: FieldProps) {
  const id = useId();
  return (
    <div class="f-field f-field--long">
      <label for={id}>{label}</label>
      <textarea id={id} value={value} onInput={(event) => onChange(event.currentTarget.value)} />
    </div>
  );
}

interface ListFieldProps extends Omit<FieldProps, 'inputMode' | 'isFaded'> {
  options: readonly string[];
}

export const ListField = ({ label, value, options, onChange }: ListFieldProps) => (
  <Pick class="f-field f-field--list" label={label} value={value} choices={options.map((option) => ({ value: option, label: option }))} onChange={onChange}>
    <span class="f-field__words"><span>{label}</span><span>{value}</span></span>
  </Pick>
);

interface TileFieldProps {
  label: string;
  options: readonly string[];
  chosen: readonly string[];
  onChange: (chosen: string[]) => void;
}

export const TileField = ({ label, options, chosen, onChange }: TileFieldProps) => (
  <div class="f-field f-field--tiles">
    <span class="f-field__words">
      <span>{label}</span>
      <span class="f-tiles">
        {chosen.map((option) => (
          <button key={option} type="button" aria-label={`Remove ${option}`} onClick={() => onChange(chosen.filter((each) => each !== option))}>{option}<Cross size={12} /></button>
        ))}
      </span>
    </span>
    <Pick class="f-field__open" label={`Add to ${label}`} value="" choices={options.filter((option) => !chosen.includes(option)).map((option) => ({ value: option, label: option }))} onChange={(option) => onChange([...chosen, option])}>
      <span class="k-hidden">Add</span>
    </Pick>
  </div>
);

export const Toggle = ({ isOn, onChange, label }: { isOn: boolean; onChange: (isOn: boolean) => void; label: string }) => (
  <label class="f-toggle"><input type="checkbox" role="switch" checked={isOn} onChange={(event) => onChange(event.currentTarget.checked)} />{label}</label>
);

