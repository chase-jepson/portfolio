const base = { width: 20, height: 20, viewBox: '0 0 20 20', fill: 'none', 'aria-hidden': true } as const;
const line = { stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } as const;

export function SpeakerIcon() {
  return (
    <svg {...base} {...line}>
      <path d="M3 8v4h3l4 3.5v-11L6 8H3z" fill="currentColor" />
      <path d="M13 7.5a3.5 3.5 0 0 1 0 5M15.3 5a7 7 0 0 1 0 10" />
    </svg>
  );
}

export function CheckIcon() {
  return (
    <svg {...base} {...line}>
      <path d="M4 10.5l4 4 8-9" />
    </svg>
  );
}

export function CrossIcon() {
  return (
    <svg {...base} {...line}>
      <path d="M5 5l10 10M15 5L5 15" />
    </svg>
  );
}
