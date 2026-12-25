import { Line, Solid, type Icon } from '../app/app-icons.tsx';

export const FlameIcon: Icon = () => (
  <Solid>
    <path
      fill-rule="evenodd"
      d="M12.4 2c.5 3.6 6.6 5.8 6.6 12.2A7 7 0 0 1 12 21.5a7 7 0 0 1-7-7.2c0-2.8 1.3-4.8 2.7-6.3.4 1.3 1 2 1.9 2.5C9.3 7 10 4 12.4 2zM12 12.5c-1.2 1.3-2.4 2.5-2.4 4.2A2.4 2.4 0 0 0 12 19.2a2.4 2.4 0 0 0 2.4-2.5c0-1.7-1.2-2.9-2.4-4.2z"
    />
  </Solid>
);

export const LessonsDoneIcon: Icon = () => (
  <Solid>
    <path d="M7.5 2.5H18a1.5 1.5 0 0 1 1.5 1.5v12.5H7.5c-.7 0-1.4.2-2 .5V4.5a2 2 0 0 1 2-2z" />
    <path class="soft" d="M7.5 17.7h12v2.3a1.5 1.5 0 0 1-1.5 1.5H7.5a1.9 1.9 0 0 1 0-3.8z" />
  </Solid>
);

export const WordsIcon: Icon = () => (
  <Solid>
    <path
      fill-rule="evenodd"
      d="M7.5 2.5H18a1.5 1.5 0 0 1 1.5 1.5v12.5H7.5c-.7 0-1.4.2-2 .5V4.5a2 2 0 0 1 2-2zM12.5 5.2 9.3 13.5h1.9l.6-1.7h3l.6 1.7h1.9l-3.2-8.3zm.8 2.4 1 2.7h-2z"
    />
    <path class="soft" d="M7.5 17.7h12v2.3a1.5 1.5 0 0 1-1.5 1.5H7.5a1.9 1.9 0 0 1 0-3.8z" />
  </Solid>
);

export const SpeakerIcon: Icon = () => (
  <Line>
    <path d="M4 9.5v5h3.5l5 4.2V5.3l-5 4.2z" fill="currentColor" />
    <path d="M16 9a4.2 4.2 0 0 1 0 6M18.8 6a8.4 8.4 0 0 1 0 12" />
  </Line>
);

export const TrompoIcon: Icon = () => (
  <Solid>
    <path d="M12 1.5c.9.9 1.2 1.9 1 3 .7-.8 1.7-1.2 3-1-.6 1.5-1.7 2.4-3 2.7h4.5c.6 0 1 .4 1 1v1.3H5.5V7.2c0-.6.4-1 1-1H11C9.7 5.9 8.6 5 8 3.5c1.3-.2 2.3.2 3 1-.2-1.1.1-2.1 1-3z" />
    <path
      fill-rule="evenodd"
      d="M5.5 9.5h13c.3 2.3-.3 4.2-1.3 6.3-1 2.3-2 4.5-4.3 5.3v1.4h-1.8v-1.4c-2.3-.8-3.3-3-4.3-5.3-1-2.1-1.6-4-1.3-6.3zM7.2 11c-.1 2 .8 3.3 2.2 3.3 1.3 0 2-.9 2.2-2.5h.8c.2 1.6.9 2.5 2.2 2.5 1.4 0 2.3-1.3 2.2-3.3z"
    />
  </Solid>
);

export const MoonIcon: Icon = () => (
  <Solid>
    <path d="M10.5 3C9.2 9.5 13.5 14.7 20.3 14.7A9 9 0 1 1 10.5 3z" />
  </Solid>
);

export const SunIcon: Icon = () => (
  <Solid>
    <circle cx="12" cy="12" r="4.6" />
    <path
      d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
    />
  </Solid>
);

export const HalfIcon: Icon = () => (
  <Solid>
    <path fill-rule="evenodd" d="M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19zM12 4.7v14.6a7.3 7.3 0 0 0 0-14.6z" />
  </Solid>
);
