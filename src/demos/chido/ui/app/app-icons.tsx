import type { ComponentChildren, JSX } from 'preact';

export type Icon = () => JSX.Element;

export function Solid({ children }: { children: ComponentChildren }) {
  return (
    <svg class="icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      {children}
    </svg>
  );
}

export function Line({ children, width = 2.2 }: { children: ComponentChildren; width?: number }) {
  return (
    <svg
      class="icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width={width}
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const BookIcon: Icon = () => (
  <Solid>
    <path d="M11.2 6.6C9.4 5.2 6.7 4.6 3.6 4.7c-.6 0-1.1.5-1.1 1.1v11.6c0 .6.5 1 1.1 1 3 0 5.6.5 7.6 1.9z" />
    <path d="M12.8 6.6c1.8-1.4 4.5-2 7.6-1.9.6 0 1.1.5 1.1 1.1v11.6c0 .6-.5 1-1.1 1-3 0-5.6.5-7.6 1.9z" />
  </Solid>
);

export const ChatsIcon: Icon = () => (
  <Solid>
    <path class="soft" d="M5 3.5h8.5a3 3 0 0 1 3 3V8H12a4 4 0 0 0-4 4v2.6l-2.4 2c-.4.3-.9 0-.9-.4v-2.3A3 3 0 0 1 2 11V6.5a3 3 0 0 1 3-3z" />
    <path d="M12 9.5h7a3 3 0 0 1 3 3V16a3 3 0 0 1-2.6 3v2c0 .5-.6.8-1 .4L15.8 19H12a3 3 0 0 1-3-3v-3.5a3 3 0 0 1 3-3z" />
  </Solid>
);

export const GamepadIcon: Icon = () => (
  <Solid>
    <path
      fill-rule="evenodd"
      d="M7.4 6h9.2a5 5 0 0 1 4.9 4l1.2 5.7a2.7 2.7 0 0 1-4.7 2.3L15.7 15.5H8.3L6 18a2.7 2.7 0 0 1-4.7-2.3L2.5 10a5 5 0 0 1 4.9-4zM7.3 8.4v1.5H5.8v1.5h1.5v1.5h1.5v-1.5h1.5V9.9H8.8V8.4zM15 11.4a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2zM17.2 8.3a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2z"
    />
  </Solid>
);

export const RepeatIcon: Icon = () => (
  <Line width={2.4}>
    <path d="M4 11V9.5a3.5 3.5 0 0 1 3.5-3.5H19M16 2.8 19.2 6 16 9.2M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H5M8 14.8 4.8 18 8 21.2" />
  </Line>
);

export const PersonIcon: Icon = () => (
  <Solid>
    <circle cx="12" cy="7.8" r="4.3" />
    <path d="M12 13.6c5 0 8 2.7 8 6 0 .8-.6 1.4-1.4 1.4H5.4C4.6 21 4 20.4 4 19.6c0-3.3 3-6 8-6z" />
  </Solid>
);

export const SlangIcon: Icon = () => (
  <Solid>
    <path
      fill-rule="evenodd"
      d="M6.5 3.5h11A4.5 4.5 0 0 1 22 8v5a4.5 4.5 0 0 1-4.5 4.5h-5L8 21.2c-.5.4-1.2 0-1.2-.6v-3.1A4.5 4.5 0 0 1 2 13V8a4.5 4.5 0 0 1 4.5-4.5zM7.5 9a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM12 9a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM16.5 9a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z"
    />
  </Solid>
);

export const WalkerIcon: Icon = () => (
  <Line width={2.6}>
    <circle cx="13.2" cy="3.8" r="1.1" fill="currentColor" />
    <path d="M12.5 8.4 11 14l3.2 2.8 1.2 4.4M11 14.2l-1.6 3.6-2.8 3.2M12.4 8.4 8.8 10l-1.2 3.2M12.8 8.6l2.4 3 3 .8" />
  </Line>
);

export const ForkKnifeIcon: Icon = () => (
  <Solid>
    <path d="M5 2.8c.5 0 .8.4.8.8v4.2h.9V3.6a.8.8 0 0 1 1.6 0v4.2h.9V3.6a.8.8 0 0 1 1.6 0V9c0 1.5-.9 2.6-2.1 3.1v7.7a1.2 1.2 0 0 1-2.4 0v-7.7C5.1 11.6 4.2 10.5 4.2 9V3.6c0-.4.4-.8.8-.8z" />
    <path d="M17.8 2.8c.6 0 1 .5 1 1v16a1.2 1.2 0 0 1-2.4 0V14h-1.7c-.6 0-1-.5-1-1 0-4.7 1.5-9 4.1-10.2z" />
  </Solid>
);

export const BusIcon: Icon = () => (
  <Solid>
    <path
      fill-rule="evenodd"
      d="M7 3h10a3 3 0 0 1 3 3v11a2 2 0 0 1-1 1.7v1.5a1.3 1.3 0 0 1-2.6 0V19H7.6v1.2a1.3 1.3 0 0 1-2.6 0v-1.5A2 2 0 0 1 4 17V6a3 3 0 0 1 3-3zM7.2 6A1.2 1.2 0 0 0 6 7.2v3.6c0 .7.5 1.2 1.2 1.2h9.6c.7 0 1.2-.5 1.2-1.2V7.2c0-.7-.5-1.2-1.2-1.2zM7.5 14a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zM16.5 14a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z"
    />
  </Solid>
);

export const PartyIcon: Icon = () => (
  <Solid>
    <path class="soft" d="m8.3 8.5 7.2 7.2-10.8 5.2c-1 .4-2-.6-1.6-1.6z" />
    <path d="m8.3 8.5 7.2 7.2-3 1.5-5.7-5.7z" />
    <circle cx="19.5" cy="11.5" r="1.3" />
    <circle cx="11.5" cy="4" r="1.3" />
    <circle cx="20" cy="4.2" r="1.5" />
    <path
      d="M14 9.5c0-2 .5-3.5 2-5M15.2 11.5c1.3-1.5 2.6-2.4 4.3-3M18 15.5c1-.3 2-.2 3 .3"
      fill="none"
      stroke="currentColor"
      stroke-width="1.7"
      stroke-linecap="round"
    />
  </Solid>
);

export const BackIcon: Icon = () => (
  <Line width={2.6}>
    <path d="M14.5 5 7.5 12l7 7" />
  </Line>
);

export const OpenIcon: Icon = () => (
  <Line width={2.3}>
    <path d="M7 17 17 7M9 7h8v8" />
  </Line>
);

export const MicIcon: Icon = () => (
  <Solid>
    <rect x="8.5" y="2.5" width="7" height="12" rx="3.5" />
    <path
      d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v3.5M8.5 21h7"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
    />
  </Solid>
);

export const DoneIcon: Icon = () => (
  <Line width={2.8}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Line>
);

export const CloseIcon: Icon = () => (
  <Line width={2.8}>
    <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />
  </Line>
);

export const RetryIcon: Icon = () => (
  <Line width={2.6}>
    <path d="M4.5 4.5V10H10M5 10a7.8 7.8 0 1 1-.6 4.5" />
  </Line>
);

export const PhoneOutline: Icon = () => (
  <Line width={2}>
    <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
    <path d="M11 18.5h2" />
  </Line>
);

export const TabletOutline: Icon = () => (
  <Line width={2}>
    <rect x="4.5" y="3" width="15" height="18" rx="2.5" />
    <path d="M10.5 18h3" />
  </Line>
);

export const WindowOutline: Icon = () => (
  <Line width={2}>
    <rect x="2.5" y="4" width="19" height="16" rx="2.5" />
    <path d="M9 4v16M5.5 8h.5" />
  </Line>
);

export const WifiIcon: Icon = () => (
  <Line width={2.6}>
    <path d="M2.5 9.5a13.5 13.5 0 0 1 19 0M6 13.5a8.5 8.5 0 0 1 12 0" />
    <circle cx="12" cy="18" r="1.2" fill="currentColor" />
  </Line>
);

export const BatteryIcon: Icon = () => (
  <svg class="icon icon-battery" viewBox="0 0 28 14" aria-hidden="true">
    <rect x=".7" y=".7" width="23.6" height="12.6" rx="4" fill="none" stroke="currentColor" stroke-width="1.2" opacity=".5" />
    <rect x="2.6" y="2.6" width="19.8" height="8.8" rx="2.4" fill="currentColor" />
    <path d="M26 4.7v4.6c.9-.3 1.5-1.2 1.5-2.3S26.9 5 26 4.7z" fill="currentColor" opacity=".5" />
  </svg>
);
