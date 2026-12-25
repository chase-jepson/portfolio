import { useId, useRef, useState } from 'preact/hooks';
import './css/base.css';
import './css/fields.css';
import { IconArrowDropDown, IconExpandMore } from './icons-controls';
import { PopList } from './Popover';

interface TextFieldProps {
  label: string;
  value: string;
  onChange?: (value: string) => void;
  type?: 'text' | 'number' | 'email' | 'url';
  inputMode?: 'decimal' | 'numeric';
  isRequired?: boolean;
  isDisabled?: boolean;
  error?: string;
}

export function TextField({ label, value, onChange, type = 'text', inputMode, isRequired, isDisabled, error }: TextFieldProps) {
  const id = useId();
  const kind = { type } as { type: 'text' };
  return (
    <div class="k-field">
      <input
        {...kind}
        id={id}
        inputMode={inputMode}
        placeholder={label}
        value={value}
        required={isRequired}
        disabled={isDisabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onInput={(event) => onChange?.(event.currentTarget.value)}
      />
      <label for={id}>{isRequired ? `${label} *` : label}</label>
      {error && <p id={`${id}-error`} class="k-field__error">{error}</p>}
    </div>
  );
}

interface TextAreaProps {
  label: string;
  value: string;
  onChange?: (value: string) => void;
  rows?: number;
  isDisabled?: boolean;
}

export function TextArea({ label, value, onChange, rows = 2, isDisabled }: TextAreaProps) {
  const id = useId();
  return (
    <div class="k-field">
      <textarea id={id} rows={rows} placeholder={label} value={value} disabled={isDisabled} onInput={(event) => onChange?.(event.currentTarget.value)} />
      <label for={id}>{label}</label>
    </div>
  );
}

export interface Option {
  value: string;
  label: string;
  isDisabled?: boolean;
}

interface SelectProps {
  label: string;
  options: readonly Option[];
  value: string;
  onChange: (value: string) => void;
  isTall?: boolean;
  isDisabled?: boolean;
}

export function Select({ label, options, value, onChange, isTall, isDisabled }: SelectProps) {
  const id = useId();
  const anchor = useRef<HTMLButtonElement>(null);
  const [isOpen, setOpen] = useState(false);
  const chosen = options.find((option) => option.value === value);

  function choose(option: Option) {
    if (option.isDisabled) return;
    anchor.current!.focus({ preventScroll: true });
    setOpen(false);
    onChange(option.value);
  }

  return (
    <div class={isTall ? 'k-field k-field--tall' : 'k-field'}>
      <button
        ref={anchor}
        id={id}
        type="button"
        class={chosen ? 'k-select' : 'k-select is-empty'}
        disabled={isDisabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-labelledby={`${id}-label ${id}`}
        onClick={() => setOpen(!isOpen)}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
          event.preventDefault();
          setOpen(true);
        }}
      >
        {chosen?.label}
      </button>
      <label id={`${id}-label`} for={id}>{label}</label>
      {isTall ? <IconExpandMore /> : <IconArrowDropDown />}
      {isOpen && (
        <PopList anchor={anchor} role="listbox" label={label} isAnchorWide onClose={() => setOpen(false)}>
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={option.value === value}
              aria-disabled={option.isDisabled || undefined}
              onClick={() => choose(option)}
            >
              {option.label}
            </button>
          ))}
        </PopList>
      )}
    </div>
  );
}
