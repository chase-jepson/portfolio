import type { ComponentChildren, ComponentType } from 'preact';

interface RailProps {
  icons: readonly ComponentType<{ size?: number }>[];
  lit: number;
  bottom?: readonly ComponentType<{ size?: number }>[];
}

export const Rail = ({ icons, lit, bottom = [] }: RailProps) => (
  <div class="f-rail" aria-hidden="true">
    <div>{icons.map((Icon, index) => <span key={index} class={index === lit ? 'is-lit' : undefined}><Icon size={20} /></span>)}</div>
    <div>{bottom.map((Icon, index) => <span key={index}><Icon size={20} /></span>)}</div>
  </div>
);

interface TopProps {
  tabs: readonly string[];
  children?: ComponentChildren;
}

export const Top = ({ tabs, children }: TopProps) => (
  <header class="f-top">
    <span class="f-wordmark">Wickerby</span>
    <div class="f-tabs">{tabs.map((tab, index) => <span key={tab} class={index === 0 ? 'is-lit' : undefined}>{tab}</span>)}</div>
    {children}
  </header>
);
