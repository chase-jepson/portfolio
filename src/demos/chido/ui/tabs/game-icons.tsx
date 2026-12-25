import { Line, Solid, type Icon } from '../app/app-icons.tsx';

export const TacoIcon: Icon = () => (
  <Solid>
    <path class="soft" d="M2.5 11c0-3 2.6-5 5.4-4.6 1.6-2.4 5.2-2.9 7-.7 1.2-.6 2.5-.5 3.4.2-.9 1.6-1.1 3.4-.6 5.1z" />
    <path
      fill-rule="evenodd"
      d="M1.5 11h15.7a4.9 4.9 0 0 0 2.5 6.8A10.5 10 0 0 1 1.5 11zM7 14a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm4.8 2.6a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm1-4a1 1 0 1 0 0 2 1 1 0 0 0 0-2z"
    />
  </Solid>
);

export const SearchIcon: Icon = () => (
  <Line width={2.6}>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="m15.5 15.5 5 5" />
  </Line>
);

export const LinkedIcon: Icon = () => (
  <Solid>
    <path class="soft" d="M7.5 5.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13z" />
    <path d="M16.5 5.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13z" />
  </Solid>
);

export const MouthIcon: Icon = () => (
  <Solid>
    <path d="M2 10.5C5 7 7.5 5 9.5 5c1 0 1.7.5 2.5 1.2C12.8 5.5 13.5 5 14.5 5c2 0 4.5 2 7.5 5.5-3 6-6 8.5-10 8.5S5 16.5 2 10.5z" class="soft" />
    <path d="M5 10.5c4.5-1 9.5-1 14 0-1.5 2-4 3-7 3s-5.5-1-7-3z" />
  </Solid>
);

export const ChevronIcon: Icon = () => (
  <Line width={2.6}>
    <path d="m9.5 6 6 6-6 6" />
  </Line>
);
