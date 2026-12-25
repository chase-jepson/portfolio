import type { ComponentChildren } from 'preact';
import { Icon, type IconName } from './icons';

export type WinstonPage = 'scheduled' | 'chat';

interface Item {
  label: string;
  icon: IconName;
  page?: WinstonPage;
  badge?: string;
  isSub?: boolean;
  chevron?: 'up' | 'down';
}

const ITEMS: readonly (Item | 'line')[] = [
  { label: 'Home', icon: 'home' },
  { label: 'Ask', icon: 'ask', page: 'chat' },
  { label: 'Work', icon: 'work', chevron: 'up' },
  { label: 'Findings', icon: 'findings', badge: '11', isSub: true },
  { label: 'Tasks', icon: 'tasks', badge: '1', isSub: true },
  { label: 'Scheduled', icon: 'scheduled', page: 'scheduled' },
  { label: 'Library', icon: 'library', badge: '5' },
  { label: 'Marketing', icon: 'marketing', chevron: 'down' },
  'line',
  { label: 'Settings', icon: 'settings', chevron: 'up' },
  { label: 'Team', icon: 'team', isSub: true },
  { label: 'Support', icon: 'support', badge: '4' },
];

function MenuItem({ item, page, onPage }: { item: Item; page: WinstonPage; onPage: (page: WinstonPage) => void }) {
  const isLit = item.page === page;
  const inside = (
    <>
      <Icon name={item.icon} />
      <span class="wa-menu__label">{item.label}</span>
      {item.label === 'Team' && <span class="wa-menu__team" aria-hidden="true"><i /><b>R</b><b>M</b><b>A</b><em>+3</em></span>}
      {item.badge && <span class="wa-menu__badge">{item.badge}</span>}
      {item.chevron && <Icon name={item.chevron} class="wa-icon wa-menu__chevron" />}
    </>
  );
  const classes = `wa-menu__item${item.isSub ? ' wa-menu__item--sub' : ''}`;
  if (!item.page) return <span class={classes} aria-hidden="true">{inside}</span>;
  return (
    <button type="button" class={classes} aria-current={isLit ? 'page' : undefined} onClick={() => onPage(item.page!)}>
      {inside}
    </button>
  );
}

interface WinstonProps {
  page: WinstonPage;
  onPage: (page: WinstonPage) => void;
  label: string;
  children: ComponentChildren;
}

export function Winston({ page, onPage, label, children }: WinstonProps) {
  return (
    <div class="wa-winston">
      <aside class="wa-side">
        <div class="wa-side__logo">Winston</div>
        <nav class="wa-menu" aria-label="Winston">
          <ul>
            {ITEMS.map((item, at) =>
              item === 'line' ? (
                <li key={at} class="wa-menu__line" aria-hidden="true" />
              ) : (
                <li key={item.label}><MenuItem item={item} page={page} onPage={onPage} /></li>
              ),
            )}
          </ul>
        </nav>
        <div class="wa-side__foot" aria-hidden="true">
          <div class="wa-card wa-card--credits">
            <p class="wa-card__label">Credits earned <Icon name="right" /></p>
            <p class="wa-card__credits"><b>2,500</b> 3 of 9 steps</p>
            <span class="wa-card__bar"><i /></span>
          </div>
          <div class="wa-card">
            <p class="wa-card__label">Workspace</p>
            <p class="wa-card__workspace">Wickerby <Icon name="down" /></p>
          </div>
          <div class="wa-person">
            <span class="wa-person__avatar">R</span>
            <span class="wa-person__name">Robin<small>Admin</small></span>
            <Icon name="leave" />
          </div>
        </div>
      </aside>
      <main class="wa-winston__main" aria-label={label} tabIndex={0}>{children}</main>
    </div>
  );
}
