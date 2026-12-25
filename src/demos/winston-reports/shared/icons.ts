const line = (paths: string, width = 1.9) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

export const ICONS = {
  menu: line('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  grid: line('<rect x="4.5" y="6.9" width="15" height="10.2" rx="1"/><path d="M9.5 6.9v10.2M14.5 6.9v10.2M4.5 12h15"/>', 1.8),
  open: line('<path d="M12 4.4H5.4a1 1 0 0 0-1 1v13.2a1 1 0 0 0 1 1h13.2a1 1 0 0 0 1-1V13M15 4.4h4.6V9M19.6 4.4 9.5 14.5"/>', 1.8),
  percent: line('<circle cx="7.5" cy="7.5" r="2.4"/><circle cx="16.5" cy="16.5" r="2.4"/><path d="M18 6 6 18"/>'),
  talk: line('<path d="M6.2 14.2H15.6a1 1 0 0 0 1-1V4.6a1 1 0 0 0-1-1H4.1a1 1 0 0 0-1 1v12.6z"/><path fill="currentColor" d="M19.6 7.8h.4a1 1 0 0 1 1 1v12.2l-3.2-3.2H8.2a1 1 0 0 1-1-1v-.4h12.4z"/>'),
  plug: line('<path d="M6.3 14V7.5a2.9 2.9 0 0 1 5.8 0v9a2.9 2.9 0 0 0 5.8 0V10"/><path fill="currentColor" d="M4 14.5h4.6v3.5l-.8 1.5H4.8L4 18zM15.6 4.5h4.6V9h-4.6zM5.2 20.5h2.2M16.8 3.5h2.2"/>'),
  down: line('<path d="M12 5v13.5M6.5 13.2l5.5 5.5 5.5-5.5"/>'),
  eye: line('<path d="M2.8 12C4.5 8 8 5.6 12 5.6s7.5 2.4 9.2 6.4c-1.7 4-5.2 6.4-9.2 6.4S4.5 16 2.8 12z"/><circle cx="12" cy="12" r="3"/>'),
  eyeOff: line('<path d="M2.8 12C4.5 8 8 5.6 12 5.6s7.5 2.4 9.2 6.4c-1.7 4-5.2 6.4-9.2 6.4S4.5 16 2.8 12z"/><path d="M4 4l16 16"/>'),
  target: line('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/>'),
  check: line('<path d="M12 3l2.3 1.9 3-.1.8 2.9 2.5 1.6-1 2.8 1 2.8-2.5 1.6-.8 2.9-3-.1L12 21l-2.3-1.7-3 .1-.8-2.9-2.5-1.6 1-2.8-1-2.8 2.5-1.6.8-2.9 3 .1z"/><path d="M8.7 12.2l2.3 2.3 4.3-4.6"/>'),
  more: line('<path d="M7 9.7l5 5 5-5"/>'),
  less: line('<path d="M7 14.3l5-5 5 5"/>'),
  download: line('<path d="M12 4.6v9.8M8.5 11l3.5 3.5 3.5-3.5M5.8 16v1.6a1 1 0 0 0 1 1h10.4a1 1 0 0 0 1-1V16"/>'),
} as const;

export const icon = (name: keyof typeof ICONS, size: number) => `<span class="wn-icon" style="width:${size}px;height:${size}px">${ICONS[name]}</span>`;

export const LOGO = `<div class="wn-logo" role="img" aria-label="Team Winston"><span class="wn-logo__disc"><svg viewBox="98 172 209 116" width="17.5" height="9.7" fill="currentColor" aria-hidden="true"><path d="M98 237 179 172v33q1 15 13 8l50-41v33q1 15 13 8l52-41v52l-81 64v-33q-1-15-13-8l-51 41v-33q-1-15-13-8l-51 41z"/></svg></span><svg class="wn-logo__word" viewBox="516 110 788 232" width="65.7" height="19.4" fill="none" stroke="currentColor" aria-hidden="true"><g stroke-width="18.5"><path d="M516 121h70M550.5 112v80M704 121h-52.5v62.5H704M655 151.5h43"/></g><path fill="currentColor" stroke="none" fill-rule="evenodd" d="m751 192 36-80h17l36 80h-21l-7-17h-35l-7 17zm34-33h21l-10.5-24zM874 192v-80h16l28 45 28-45h16v80h-19v-42l-20 34h-10l-20-34v42zM519 229h28l22 75 23-75h28l23 75 22-75h27l-35 107h-27l-24-73-24 73h-27zM704 229h26v107h-26z"/><g stroke-width="26"><path d="M764 336v-55a41 41 0 0 1 82 0v55M957 249c-14-8-27-9-38-9-19 0-29 8-29 18 0 30 61 13 61 46 0 16-13 22-32 22-14 0-26-4-37-11M1006 205v88c0 20 9 31 30 31h18M1208 336v-55a41 41 0 0 1 82 0v55"/><circle cx="1122.5" cy="282.5" r="43.5"/></g><path stroke-width="20" d="M971 241h81"/></svg></div>`;
