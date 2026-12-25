import { html, Html } from './html';

const LINES: Record<string, string> = {
  account: '<path d="M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3M8 12h3M8 16h3"/>',
  back: '<path d="m15 5-7 7 7 7"/>',
  bell: '<path d="M6 16V10a6 6 0 0 1 12 0v6l2 2H4zM10 21h4"/>',
  bigger: '<path d="M13 4h7v7M20 4l-9 9M10 5H5v14h14v-5"/>',
  calendar: '<path d="M4 6h16v14H4zM4 10.5h16M8.5 3v5M15.5 3v5"/>',
  call: '<path d="M6 3.5h3.5l1.5 5L8.5 10a12 12 0 0 0 5.5 5.5l1.5-2.5 5 1.5V18a2.5 2.5 0 0 1-2.5 2.5C10.5 20 4 13.5 3.5 6A2.5 2.5 0 0 1 6 3.5z"/>',
  case: '<path d="M3.5 8h17v12h-17zM9 8V5h6v3M3.5 13h17M12 12v2.5"/>',
  check: '<path d="m4.5 12.5 5 5 10-11"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  contact: '<path d="M4 5h16v14H4zM9 13.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 17c.4-1.700 1.5-2.5 3-2.5s2.600.8 3 2.5M14.5 10H18M14.5 14H18"/>',
  down: '<path d="m5 9 7 7 7-7"/>',
  email: '<path d="M3.5 6h17v12.5h-17zM4 6.5l8 6.5 8-6.5"/>',
  file: '<path d="M6 3h8l4 4v14H6zM14 3v4h4"/>',
  grid: '<path d="M5 5h.01M12 5h.01M19 5h.01M5 12h.01M12 12h.01M19 12h.01M5 19h.01M12 19h.01M19 19h.01" stroke-width="3.6"/>',
  leaf: '<path d="M12 3c2 4 2 7 0 11-2-4-2-7 0-11zM12 14c1-4 4-6.5 8-7.5-.5 4-3 7-8 7.5zM12 14C11 10 8 7.5 4 6.5c.5 4 3 7 8 7.5zM12 14v7"/>',
  minimize: '<path d="M5 18h14"/>',
  note: '<path d="M5 3.5h14v17H5zM8.5 8h7M8.5 12h7M8.5 16h4"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="3.5"/>',
  pencil: '<path d="m4 20 1-4.5L16 4.5l3.5 3.5-11 11zM13.5 7l3.5 3.5"/>',
  play: '<path d="M8 5v14l11-7z" fill="currentColor"/>',
  popout: '<path d="M13 4h7v7M20 4l-9 9M10 5H5v14h14v-5"/>',
  product: '<path d="M12 3 4 7.5v9L12 21l8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"/>',
  search: '<path d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5 21 21"/>',
  task: '<path d="M4 4h16v16H4zM8 12.5l3 3 5.5-6.5"/>',
  updown: '<path d="m8 9.5 4-4 4 4M8 14.5l4 4 4-4"/>',
};

export type IconName = keyof typeof LINES;

export function icon(name: IconName, size = 16): Html {
  return new Html(
    `<svg class="sf-icon" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${LINES[name]}</svg>`,
  );
}

export function tile(name: IconName, kind: string = name, size: 'small' | 'medium' = 'small'): Html {
  return html`<span class="sf-tile sf-tile--${kind} sf-tile--${size}">${icon(name, size === 'small' ? 14 : 22)}</span>`;
}
