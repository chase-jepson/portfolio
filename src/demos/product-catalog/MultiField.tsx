import { useId, useRef, useState } from 'preact/hooks';
import '../kit/css/base.css';
import '../kit/css/fields.css';
import { IconArrowDropDown } from '../kit/icons';
import { PopList } from '../kit/Popover';

interface MultiFieldProps {
  label: string;
  options: readonly string[];
  chosen: readonly string[];
  onChange: (chosen: string[]) => void;
}

export function MultiField({ label, options, chosen, onChange }: MultiFieldProps) {
  const id = useId();
  const anchor = useRef<HTMLButtonElement>(null);
  const [isOpen, setOpen] = useState(false);
  const toggle = (option: string) => onChange(chosen.includes(option) ? chosen.filter((each) => each !== option) : [...chosen, option]);

  return (
    <div class={chosen.length > 0 ? 'pc-multi' : 'pc-multi is-empty'}>
      <span id={id} class="pc-multi__label">{label}</span>
      <button
        ref={anchor}
        type="button"
        class="pc-multi__box"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-labelledby={`${id} ${id}-value`}
        onClick={() => setOpen(!isOpen)}
      >
        <span id={`${id}-value`} class="pc-multi__chips">
          {chosen.map((option) => <span key={option} class="k-token">{option}</span>)}
        </span>
        <IconArrowDropDown size={24} />
      </button>
      {isOpen && (
        <PopList anchor={anchor} role="listbox" label={label} isMulti isAnchorWide onClose={() => setOpen(false)}>
          {options.map((option) => (
            <button key={option} type="button" role="option" tabIndex={-1} aria-selected={chosen.includes(option)} onClick={() => toggle(option)}>
              {option}
            </button>
          ))}
          {options.length === 0 && <span class="k-menu__empty">No values yet</span>}
        </PopList>
      )}
    </div>
  );
}
