import type { JSX } from 'preact';
import { useRef } from 'preact/hooks';
import type { CampaignId } from '../logic/popups';

export type Part = 'home' | 'popups' | 'winston';

const PARTS: readonly { id: Part; label: string }[] = [
  { id: 'home', label: 'Home page' },
  { id: 'popups', label: 'Popups' },
  { id: 'winston', label: 'Starter tasks' },
];

interface StripProps {
  part: Part;
  onPart: (part: Part) => void;
  children: JSX.Element;
}

export function Strip({ part, onPart, children }: StripProps) {
  const tabs = useRef<HTMLDivElement>(null);
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const step = event.key === 'ArrowRight' ? 1 : PARTS.length - 1;
    const next = PARTS[(PARTS.findIndex(({ id }) => id === part) + step) % PARTS.length]!.id;
    onPart(next);
    tabs.current?.querySelector<HTMLElement>(`[data-part="${next}"]`)?.focus();
  };
  return (
    <header class="wa-strip">
      <div ref={tabs} class="wa-strip__tabs" role="tablist" aria-label="Parts of the demo" onKeyDown={onKey}>
        {PARTS.map(({ id, label }, at) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`part-${id}`}
            data-part={id}
            aria-selected={part === id}
            aria-controls="wa-part"
            tabIndex={part === id ? 0 : -1}
            onClick={() => onPart(id)}
          >
            <span class="wa-strip__number">{at + 1}</span>
            {label}
          </button>
        ))}
      </div>
      <div class="wa-strip__side">{children}</div>
    </header>
  );
}

interface SwitchProps {
  isOn: boolean;
  onChange: (isOn: boolean) => void;
}

export const StoreSwitch = ({ isOn, onChange }: SwitchProps) => (
  <label class="wa-switch">
    <input type="checkbox" role="switch" checked={isOn} onChange={(event) => onChange(event.currentTarget.checked)} />
    <span class="wa-switch__track" aria-hidden="true" />
    Online store in the chosen group
  </label>
);

const CAMPAIGNS: readonly { id: CampaignId; label: string }[] = [
  { id: 'recap', label: 'Holiday recap' },
  { id: 'webinar', label: 'Webinar invitation' },
];

export const CampaignPicker = ({ campaign, onChange }: { campaign: CampaignId; onChange: (id: CampaignId) => void }) => (
  <fieldset class="wa-pick">
    <legend class="wa-hidden">Campaign</legend>
    {CAMPAIGNS.map(({ id, label }) => (
      <label key={id}>
        <input type="radio" name="campaign" checked={campaign === id} onChange={() => onChange(id)} />
        <span>{label}</span>
      </label>
    ))}
  </fieldset>
);
