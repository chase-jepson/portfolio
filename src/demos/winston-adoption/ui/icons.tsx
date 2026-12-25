const PATHS = {
  home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z',
  ask: 'M5 18.5 6 15a7.5 7.5 0 1 1 3 3z',
  work: 'M8 5H6v15h12V5h-2M9 3h6v4H9zM9 12l2 2 4-4',
  findings: 'M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 11a1 1 0 1 0 1 1M12 12l7-7',
  tasks: 'M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M11 6h9M11 12h9M11 18h9',
  scheduled: 'M20 11V6H4v14h7M4 10h16M8 3v4M16 3v4M17 14v3l2 1M21 17a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  library: 'M3 5h6a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H3zM21 5h-6a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h7z',
  marketing: 'M4 10v4h3l8 4V6L7 10zM7 14l1 5h2l-1-4M18 9a3 3 0 0 1 0 6',
  settings: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1',
  team: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M3 20a6 6 0 0 1 12 0M16 4a3.5 3.5 0 0 1 0 7M18 14a5 5 0 0 1 3 6',
  support: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M5.6 5.6l3.6 3.6M14.8 14.8l3.6 3.6M18.4 5.6l-3.6 3.6M9.2 14.8l-3.6 3.6',
  up: 'm6 15 6-6 6 6',
  down: 'm6 9 6 6 6-6',
  right: 'm9 6 6 6-6 6',
  plus: 'M12 5v14M5 12h14',
  send: 'M12 19V5M6 11l6-6 6 6',
  leave: 'M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10',
} as const;

export type IconName = keyof typeof PATHS;

export const Icon = ({ name, class: extra }: { name: IconName; class?: string }) => (
  <svg class={extra ?? 'wa-icon'} viewBox="0 0 24 24" aria-hidden="true">
    <path d={PATHS[name]} />
  </svg>
);
