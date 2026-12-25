import { useLayoutEffect, useState } from 'preact/hooks';
import type { Flag } from '../logic/types';

interface NumberCellProps {
  label: string;
  value: number | null;
  unit?: string;
  isMoney?: boolean;
  mark?: Flag['kind'];
  onChange: (value: number) => void;
}

const CENTS = 100;

export function readNumber(text: string, isMoney?: boolean): number | undefined {
  const typed = Number(text.replace(',', '.'));
  const next = isMoney ? Math.round(typed * CENTS) / CENTS : typed;
  return text.trim() !== '' && Number.isFinite(next) && next > 0 ? next : undefined;
}

export function NumberCell({ label, value, unit, isMoney, mark, onChange }: NumberCellProps) {
  const shown = value === null ? '' : isMoney ? value.toFixed(2) : String(value);
  const [text, setText] = useState(shown);
  const [isBad, setBad] = useState(false);
  useLayoutEffect(() => {
    setText(shown);
    setBad(false);
  }, [shown]);

  function finish() {
    if (text.trim() === shown) return setBad(false);
    const next = readNumber(text, isMoney);
    setBad(next === undefined);
    if (next === undefined) return;
    if (isMoney) setText(next.toFixed(2));
    onChange(next);
  }

  return (
    <span class={['mr-number', mark && `is-${mark}`, isBad && 'is-bad'].filter(Boolean).join(' ')}>
      <input
        class="mr-control"
        type="text"
        inputMode="decimal"
        autocomplete="off"
        aria-label={label}
        aria-invalid={isBad || mark === 'error' || undefined}
        placeholder="Enter"
        value={text}
        onInput={(event) => setText(event.currentTarget.value)}
        onBlur={finish}
        onKeyDown={(event) => event.key === 'Enter' && finish()}
      />
      {unit && <span aria-hidden="true">{unit}</span>}
      {isBad && <small role="alert">Enter a number above 0.</small>}
    </span>
  );
}
