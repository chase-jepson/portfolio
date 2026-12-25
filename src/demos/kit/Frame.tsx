import type { ComponentChildren } from 'preact';
import './css/base.css';
import './css/frame.css';
import './css/tabs.css';
import {
  IconDataUsage, IconDomain, IconFeaturedSeasonalAndGiftsFilled, IconFolderCopy, IconHome, IconInventory, IconLoyalty, IconPayments,
  IconPerson, IconQuestionMarkFilled, IconSchool, IconSettings, IconShoppingCart, IconStorefront,
} from './icons-controls';
import type { Tab } from './Tabs';

const RAIL_TOP = {
  reports: { label: 'Reports', Icon: IconDataUsage },
  catalog: { label: 'Catalog', Icon: IconFolderCopy },
  payments: { label: 'Payments', Icon: IconPayments },
  shop: { label: 'Online store', Icon: IconShoppingCart },
  discounts: { label: 'Discounts', Icon: IconLoyalty },
  counts: { label: 'Counts', Icon: IconInventory },
  training: { label: 'Training', Icon: IconSchool },
};
const RAIL_BOTTOM = [IconHome, IconSettings];

export type RailItem = keyof typeof RAIL_TOP;

export interface FrameProps {
  tabs: readonly Tab[];
  tab: string;
  onTab?: (id: string) => void;
  rail?: RailItem | 'none';
  railActions?: Partial<Record<RailItem, () => void>>;
  badges?: readonly ('news' | 'help')[];
  onHelp?: () => void;
  org?: string;
  hasOwnScroll?: boolean;
  onNeedHelp?: () => void;
  hasNeedHelpTab?: boolean;
  label: string;
  children: ComponentChildren;
}

function TopTabs({ tabs, tab, onTab }: Pick<FrameProps, 'tabs' | 'tab' | 'onTab'>) {
  return (
    <nav class="k-tabs k-tabs--line" aria-label="Catalog">
      {tabs.map(({ id, label }) => {
        const current = id === tab ? 'page' : undefined;
        return onTab ? (
          <button key={id} type="button" class="k-tab" aria-current={current} onClick={() => onTab(id)}>{label}</button>
        ) : (
          <span key={id} class="k-tab" aria-current={current}>{label}</span>
        );
      })}
    </nav>
  );
}

const RailPicture = ({ Icon, isPicker, isLit }: { Icon: typeof IconHome; isPicker?: boolean; isLit?: boolean }) => (
  <li aria-hidden="true">
    <span class={isPicker ? 'k-side-item k-side-item--picker' : 'k-side-item'} aria-current={isLit || undefined}><Icon /></span>
  </li>
);

function SideBar({ rail, railActions = {} }: Pick<FrameProps, 'rail' | 'railActions'>) {
  const icons = (
    <>
      <ul>
        <RailPicture Icon={IconDomain} isPicker />
        {Object.entries(RAIL_TOP).map(([id, { label, Icon }]) => {
          const action = railActions[id as RailItem];
          if (!action) return <RailPicture key={id} Icon={Icon} isLit={id === rail} />;
          return (
            <li key={id}>
              <button type="button" class="k-side-item" aria-label={label} aria-current={id === rail ? 'page' : undefined} onClick={action}><Icon /></button>
            </li>
          );
        })}
        <RailPicture Icon={IconStorefront} isPicker />
      </ul>
      <ul aria-hidden="true">{RAIL_BOTTOM.map((Icon, index) => <RailPicture key={index} Icon={Icon} />)}</ul>
    </>
  );
  if (Object.keys(railActions).length === 0) return <div class="k-sidebar" aria-hidden="true">{icons}</div>;
  return <nav class="k-sidebar" aria-label="Side bar">{icons}</nav>;
}

export function Frame({ tabs, tab, onTab, rail = 'catalog', railActions, badges = ['news', 'help'], onHelp, org = 'Wickerby', hasOwnScroll, onNeedHelp, hasNeedHelpTab, label, children }: FrameProps) {
  return (
    <div class="k-app">
      <header class="k-topbar">
        <div class="k-topbar__left">
          <span class="k-wordmark">Wickerby</span>
          <TopTabs tabs={tabs} tab={tab} onTab={onTab} />
        </div>
        <div class="k-topbar__right">
          <span class="k-badge" hidden={!badges.includes('news')} aria-hidden="true"><IconFeaturedSeasonalAndGiftsFilled /></span>
          {onHelp ? (
            <button type="button" class="k-badge" aria-label="Help" onClick={onHelp}><IconQuestionMarkFilled /></button>
          ) : (
            <span class="k-badge" hidden={!badges.includes('help')} aria-hidden="true"><IconQuestionMarkFilled /></span>
          )}
          <span class="k-org">{org}</span>
          <span class="k-avatar" aria-hidden="true"><IconPerson /></span>
        </div>
      </header>
      <SideBar rail={rail} railActions={railActions} />
      {hasOwnScroll ? (
        <main class="k-app__main k-app__main--fixed" aria-label={label}>{children}</main>
      ) : (
        <main class="k-app__main k-scroll" tabIndex={0} aria-label={label}>{children}</main>
      )}
      {onNeedHelp && <button type="button" class="k-help-tab" onClick={onNeedHelp}>Need Help?</button>}
      {!onNeedHelp && hasNeedHelpTab && <span class="k-help-tab" aria-hidden="true">Need Help?</span>}
    </div>
  );
}

export const Band = ({ children }: { children: ComponentChildren }) => <div class="k-band">{children}</div>;
