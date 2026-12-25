import type { Mark } from './map/template';

const SHAPES = {
  edit: <><rect x="1" y="1" width="18" height="18" rx="4" fill="#2c8a45" /><path d="M5.5 10.5l3 3 6-7" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></>,
  locked: <><circle cx="10" cy="10" r="7.8" fill="#fff" stroke="#c62f2f" stroke-width="2.8" /><path d="M4.7 15.3L15.3 4.7" stroke="#c62f2f" stroke-width="2.8" /></>,
  check: <path d="M2 9h3.5v9H2zM7 18h7.5c1 0 1.7-.6 2-1.5l1.4-5.2c.3-1.2-.5-2.3-1.7-2.3H12l.7-3.7C12.9 3.9 12 3 10.8 3L7 9z" fill="#e0a21b" stroke="#8a5d00" stroke-width=".8" />,
} as const;

export const MarkIcon = ({ mark }: { mark: Mark }) =>
  mark === 'none' ? null : <svg class="mark" viewBox="0 0 20 20" aria-hidden="true">{SHAPES[mark]}</svg>;
