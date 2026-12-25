import type { ReactElement } from 'react';
import { Icon, type IconProps } from '../icons';

export const ChecklistIcon = ({ className = 'size-5' }: IconProps): ReactElement => (
  <Icon className={className}>
    <path d="M3 6l1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17M11 6h10M11 12h10M11 18h10" />
  </Icon>
);

export const BookIcon = ({ className = 'size-5' }: IconProps): ReactElement => (
  <Icon className={className}>
    <path d="M12 7v13M12 7C10.5 5.3 8 4.5 3 4.5v13c5 0 7.5 0.8 9 2.5 1.5-1.7 4-2.5 9-2.5v-13c-5 0-7.5 0.8-9 2.5z" />
  </Icon>
);

export const CheckIcon = ({ className = 'size-4' }: IconProps): ReactElement => (
  <Icon className={className}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Icon>
);

export const CrossIcon = ({ className = 'size-4' }: IconProps): ReactElement => (
  <Icon className={className}>
    <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
  </Icon>
);
