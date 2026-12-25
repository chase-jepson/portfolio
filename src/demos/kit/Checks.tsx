import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import './css/base.css';
import './css/checks.css';

interface CheckProps {
  label: string;
  isOn: boolean;
  isMixed?: boolean;
  isDisabled?: boolean;
  onChange: (isOn: boolean) => void;
}

export function RowCheck({ label, isOn, isMixed = false, isDisabled, onChange }: CheckProps) {
  const box = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    box.current!.indeterminate = isMixed;
  }, [isMixed, isOn]);
  return (
    <input
      ref={box}
      type="checkbox"
      class="k-check"
      aria-label={label}
      checked={isOn}
      disabled={isDisabled}
      onChange={(event) => onChange(event.currentTarget.checked)}
    />
  );
}

interface OptionProps {
  isOn: boolean;
  isDisabled?: boolean;
  onChange: (isOn: boolean) => void;
  children: ComponentChildren;
}

export const Checkbox = ({ isOn, isDisabled, onChange, children }: OptionProps) => (
  <label class="k-option">
    <input type="checkbox" class="k-box" checked={isOn} disabled={isDisabled} onChange={(event) => onChange(event.currentTarget.checked)} />
    {children}
  </label>
);

export const Switch = ({ isOn, isDisabled, onChange, children }: OptionProps) => (
  <label class="k-option">
    <input type="checkbox" role="switch" class="k-switch" checked={isOn} disabled={isDisabled} onChange={(event) => onChange(event.currentTarget.checked)} />
    {children}
  </label>
);
