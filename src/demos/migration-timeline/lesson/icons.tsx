import type { StepKind } from './types';

const PATHS: Record<StepKind, string> = {
  source: 'M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5',
  columns: 'M4 5h16v14H4zM9.3 5v14M14.7 5v14',
  filter: 'M4 5h16l-6 7.5V19l-4-2v-4.5z',
  ifelse: 'M4 12h5M9 12l4-5h6M9 12l4 5h6M17 5l2 2-2 2M17 15l2 2-2 2',
  join: 'M9.5 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM14.5 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z',
  stack: 'M12 4l8 4-8 4-8-4zM4 12l8 4 8-4M4 16l8 4 8-4',
  dedupe: 'M4 4h11v11H4zM9 18v2h11V9h-2M7.5 7.5l4 4M11.5 7.5l-4 4',
  sort: 'M5 6h14M5 12h9M5 18h5',
};

export const StepIcon = ({ kind }: { kind: StepKind }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <path d={PATHS[kind]} fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" />
  </svg>
);

export const Check = () => (
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
    <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
  </svg>
);
