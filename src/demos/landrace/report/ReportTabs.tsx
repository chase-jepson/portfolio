import type { KeyboardEvent, ReactElement } from 'react';

export const DEMO_TABS = [
  { id: 'summary', label: 'Summary' },
  { id: 'leaderboard', label: 'Leaderboard' },
  { id: 'pricing', label: 'Pricing' },
  { id: 'descriptions', label: 'Descriptions' },
  { id: 'freshness', label: 'Freshness' },
  { id: 'improvements', label: 'Improvements' },
] as const;
export type DemoTabId = (typeof DEMO_TABS)[number]['id'];

export const tabElementId = (idPrefix: string, id: DemoTabId) => `${idPrefix}-tab-${id}`;
export const panelElementId = (idPrefix: string) => `${idPrefix}-panel`;

export function nextTabIndex(key: string, index: number, count: number): number | null {
  switch (key) {
    case 'ArrowRight':
      return (index + 1) % count;
    case 'ArrowLeft':
      return (index - 1 + count) % count;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}

export interface ReportTabsProps {
  tabs: typeof DEMO_TABS;
  active: DemoTabId;
  onSelect: (id: DemoTabId) => void;
  idPrefix: string;
}

export function ReportTabs({ tabs, active, onSelect, idPrefix }: ReportTabsProps): ReactElement {
  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number): void {
    const next = nextTabIndex(event.key, index, tabs.length);
    const target = next === null ? undefined : tabs[next];
    if (!target) return;
    event.preventDefault();
    document.getElementById(tabElementId(idPrefix, target.id))?.focus();
    onSelect(target.id);
  }

  return (
    <div
      role="tablist"
      aria-label="Report sections"
      className="flex h-full items-center gap-1 overflow-x-auto px-1"
      data-testid="tabbar"
    >
      {tabs.map((tab, index) => {
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={tabElementId(idPrefix, tab.id)}
            aria-selected={isActive}
            aria-controls={panelElementId(idPrefix)}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onSelect(tab.id)}
            onKeyDown={(event) => onKeyDown(event, index)}
            data-testid={`tab-${tab.id}`}
            className={`inline-flex min-h-9 shrink-0 cursor-pointer items-center rounded-[var(--radius-pill)] border px-3 text-sm font-medium max-sm:min-h-11 ${
              isActive
                ? 'border-mint-glow bg-mint-soft text-mint'
                : 'border-transparent text-text-secondary hover:bg-bg-elevated hover:text-text-primary'
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
