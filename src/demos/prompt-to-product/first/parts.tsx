import type { ButtonHTMLAttributes, ComponentChildren } from 'preact';
import { useId, useRef, useState } from 'preact/hooks';
import { PopList } from '../../kit/Popover';
import '../../kit/css/checks.css';
import './first.css';
import { Check, Cross, Down } from './icons';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { look?: 'main' | 'outline' | 'plain'; isSmall?: boolean };

export const Button = ({ look = 'main', isSmall, class: extra, ...rest }: ButtonProps) => (
  <button type="button" class={['f-button', `f-button--${look}`, isSmall && 'f-button--small', extra].filter(Boolean).join(' ')} {...rest} />
);

interface CheckProps {
  isOn: boolean;
  isLocked?: boolean;
  onChange: (isOn: boolean) => void;
  label?: string;
  children?: ComponentChildren;
}

export const CheckBox = ({ isOn, isLocked, onChange, label, children }: CheckProps) => (
  <label class="f-check">
    <input type="checkbox" aria-label={label} checked={isOn} disabled={isLocked} onChange={(event) => onChange(event.currentTarget.checked)} />
    <Check size={14} />
    {children}
  </label>
);

export interface Choice {
  value: string;
  label: string;
}

interface PickProps {
  label: string;
  choices: readonly Choice[];
  value: string;
  onChange: (value: string) => void;
  class?: string;
  children?: ComponentChildren;
}

export function Pick({ label, choices, value, onChange, class: look = 'f-pick', children }: PickProps) {
  const id = useId();
  const anchor = useRef<HTMLButtonElement>(null);
  const [isOpen, setOpen] = useState(false);
  const chosen = choices.find((choice) => choice.value === value)?.label ?? value;
  return (
    <>
      <button ref={anchor} id={id} type="button" class={look} aria-haspopup="listbox" aria-expanded={isOpen} aria-label={`${label}: ${chosen || 'empty'}`} onClick={() => setOpen(!isOpen)}>
        {children ?? <span>{chosen}</span>}
        <Down />
      </button>
      {isOpen && (
        <PopList anchor={anchor} role="listbox" label={label} isAnchorWide onClose={() => setOpen(false)}>
          {choices.map((choice) => (
            <button
              key={choice.value}
              type="button"
              role="option"
              class="f-option"
              tabIndex={-1}
              aria-selected={choice.value === value}
              onClick={() => {
                anchor.current!.focus();
                setOpen(false);
                onChange(choice.value);
              }}
            >
              <Check />{choice.label}
            </button>
          ))}
        </PopList>
      )}
    </>
  );
}

interface FilterProps {
  label: string;
  options: readonly string[];
  chosen: readonly string[];
  onChange: (options: string[]) => void;
}

export function FirstFilter({ label, options, chosen, onChange }: FilterProps) {
  const anchor = useRef<HTMLButtonElement>(null);
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <button ref={anchor} type="button" class={chosen.length > 0 ? 'f-filter is-on' : 'f-filter'} aria-haspopup="listbox" aria-expanded={isOpen} onClick={() => setOpen(!isOpen)}>
        {chosen.length > 0 && <span class="f-filter__count">{chosen.length}</span>}
        {label}
        <Down />
      </button>
      {isOpen && (
        <PopList anchor={anchor} role="listbox" label={label} isMulti onClose={() => setOpen(false)}>
          {options.map((option) => (
            <button
              key={option}
              type="button"
              role="option"
              class="f-option"
              tabIndex={-1}
              aria-selected={chosen.includes(option)}
              onClick={() => onChange(chosen.includes(option) ? chosen.filter((each) => each !== option) : [...chosen, option])}
            >
              <Check />{option}
            </button>
          ))}
        </PopList>
      )}
    </>
  );
}

export const CloseX = ({ onClose }: { onClose: () => void }) => (
  <button type="button" class="f-close" aria-label="Close" onClick={onClose}><Cross /></button>
);

interface PagerProps {
  page: number;
  count: number;
  onPage: (page: number) => void;
  previous?: ComponentChildren;
  next: ComponentChildren;
}

export const Pager = ({ page, count, onPage, previous, next }: PagerProps) => (
  <nav class="f-pager" aria-label="Pages">
    {previous && <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)}>{previous}</button>}
    {Array.from({ length: count }, (_, index) => index + 1).map((number) => (
      <button key={number} type="button" aria-label={`Page ${number}`} aria-current={number === page ? 'page' : undefined} onClick={() => onPage(number)}>{number}</button>
    ))}
    <button type="button" aria-label="Next page" disabled={page >= count} onClick={() => onPage(page + 1)}>{next}</button>
  </nav>
);
