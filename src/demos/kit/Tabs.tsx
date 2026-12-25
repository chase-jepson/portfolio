import './css/base.css';
import './css/tabs.css';
import { focusInBox, movedIndex } from './logic/keys';

export interface Tab {
  id: string;
  label: string;
}

export interface TabsProps {
  label: string;
  tabs: readonly Tab[];
  value: string;
  onChange: (id: string) => void;
  look?: 'line' | 'pill';
  panelId?: string;
}

export function moveTab(event: KeyboardEvent, { tabs, value, onChange }: Pick<TabsProps, 'tabs' | 'value' | 'onChange'>) {
  const to = movedIndex(event.key, tabs.findIndex((tab) => tab.id === value), tabs.length);
  if (to === undefined || event.key === 'ArrowDown' || event.key === 'ArrowUp') return;
  event.preventDefault();
  onChange(tabs[to]!.id);
  const row = event.currentTarget as HTMLElement;
  focusInBox(row.querySelectorAll<HTMLElement>('[role="tab"]')[to]!, row);
}

export function Tabs({ label, tabs, value, onChange, look = 'line', panelId }: TabsProps) {
  return (
    <div class={`k-tabs k-tabs--${look}`} role="tablist" aria-label={label} onKeyDown={(event) => moveTab(event, { tabs, value, onChange })}>
      {tabs.map((tab) => {
        const isOpen = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            class="k-tab"
            aria-selected={isOpen}
            aria-controls={isOpen ? panelId : undefined}
            tabIndex={isOpen ? 0 : -1}
            onClick={() => onChange(tab.id)}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
