import type { ReactElement } from 'react';
import { Icon, type IconProps } from '../icons';

const SIZE = 'size-4';

export const PlayIcon = ({ className = SIZE }: IconProps): ReactElement => (
  <Icon className={className}>
    <path d="M7 4.5v15l12-7.5z" fill="currentColor" />
  </Icon>
);

export const PauseIcon = ({ className = SIZE }: IconProps): ReactElement => (
  <Icon className={className}>
    <path d="M8 5v14M16 5v14" strokeWidth="4" />
  </Icon>
);

const SPEAKER = 'M11 5L6.5 9H3v6h3.5l4.5 4z';

export const SoundIcon = ({ className = SIZE }: IconProps): ReactElement => (
  <Icon className={className}>
    <path d={`${SPEAKER}M15 9.5a3.5 3.5 0 0 1 0 5M18 6.5a8 8 0 0 1 0 11`} />
  </Icon>
);

export const MutedIcon = ({ className = SIZE }: IconProps): ReactElement => (
  <Icon className={className}>
    <path d={`${SPEAKER}M16 9.5l5 5M21 9.5l-5 5`} />
  </Icon>
);

export const CaptionsIcon = ({ className = SIZE }: IconProps): ReactElement => (
  <Icon className={className}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M7 15h4M15 15h2M7 11h2M13 11h4" />
  </Icon>
);

export const SpeedIcon = ({ className = SIZE }: IconProps): ReactElement => (
  <Icon className={className}>
    <path d="M12 14l4-4M3.3 19a10 10 0 1 1 17.4 0" />
  </Icon>
);

export const FullScreenIcon = ({ className = SIZE }: IconProps): ReactElement => (
  <Icon className={className}>
    <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
  </Icon>
);

export const ExitFullScreenIcon = ({ className = SIZE }: IconProps): ReactElement => (
  <Icon className={className}>
    <path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" />
  </Icon>
);

export const AgainIcon = ({ className = SIZE }: IconProps): ReactElement => (
  <Icon className={className}>
    <path d="M4 4v5h5M4.6 14.5a8 8 0 1 0 .9-7L4 9" />
  </Icon>
);
