import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import type { Version } from '../state/demo';
import type { Message } from '../state/toast';
import { Lucide, type IconName } from './icons';
import './prototype.css';

const SIDE: readonly IconName[] = ['package', 'user', 'calendar', 'chart', 'message', 'tags', 'folder', 'settings'];
const TOP = ['Products', 'Pricing', 'Price Tiers', 'Collections'];
const SECOND = ['Products', 'Prices', 'Price Update', 'Brands', 'Attributes', 'Classifications', 'Subcategories', 'Categories', 'Job Status'];
const LIVE: Partial<Record<string, Version>> = { Prices: 'october', 'Price Update': 'december' };

interface ShellProps {
  tab: 'Prices' | 'Price Update';
  onVersion: (version: Version) => void;
  children: ComponentChildren;
}

export function Shell({ tab, onVersion, children }: ShellProps) {
  const tabs = useRef<HTMLElement>(null);
  useEffect(() => {
    const open = tabs.current!.querySelector<HTMLElement>('[aria-current]')!;
    tabs.current!.scrollLeft = open.offsetLeft - (tabs.current!.clientWidth - open.offsetWidth) / 2;
  }, [tab]);
  return (
    <div class="p-app">
      <div class="p-side" aria-hidden="true">
        {SIDE.map((name) => <span key={name}><Lucide name={name} size={24} /></span>)}
      </div>
      <div class="p-page">
        <div class="p-top">
          <span class="p-wordmark">Wickerby</span>
          <div class="p-nav">
            {TOP.map((name) => <span key={name}>{name}</span>)}
            <span class="is-on">Manage</span>
          </div>
          <span class="p-org">Wickerby</span>
        </div>
        <nav class="p-tabs" aria-label="Manage" ref={tabs}>
          {SECOND.map((name) => {
            const version = LIVE[name];
            if (!version) return <span key={name}>{name}</span>;
            return <button key={name} type="button" aria-current={name === tab ? 'page' : undefined} onClick={() => onVersion(version)}>{name}</button>;
          })}
        </nav>
        <main class="p-main" tabIndex={0} aria-label={`${tab} page of the prototype`}>{children}</main>
      </div>
    </div>
  );
}

interface SelectProps {
  label: string;
  value: string;
  options: readonly (readonly [value: string, label: string])[];
  onChange: (value: string) => void;
  class?: string;
}

export const Select = ({ label, value, options, onChange, class: extra = '' }: SelectProps) => (
  <span class={`p-select ${extra}`}>
    <select aria-label={label} value={value} onChange={(event) => onChange(event.currentTarget.value)}>
      {options.map(([key, words]) => <option key={key} value={key}>{words}</option>)}
    </select>
    <Lucide name="down" />
  </span>
);

export const SearchBox = ({ label, value, onChange, class: extra = '' }: { label: string; value: string; onChange: (value: string) => void; class?: string }) => (
  <span class={`p-search ${extra}`}>
    <Lucide name="search" />
    <input type="search" class="p-input" placeholder="Search..." aria-label={label} value={value} onInput={(event) => onChange(event.currentTarget.value)} />
  </span>
);

const STAY_MS = 4000;

export function ProtoToast({ message, onClose }: { message?: Message; onClose: () => void }) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onClose, STAY_MS);
    return () => clearTimeout(timer);
  }, [message?.id]);
  return (
    <div class="p-toasts" role="status">
      {message && <div key={message.id} class="p-toast"><Lucide name={message.isError ? 'alert' : 'done'} size={18} />{message.text}</div>}
    </div>
  );
}
