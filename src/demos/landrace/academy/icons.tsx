import type { ReactElement, ReactNode } from 'react';

export function Icon({ className, children }: { className: string; children: ReactNode }): ReactElement {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      {children}
    </svg>
  );
}

export interface IconProps {
  className?: string;
}

const SIZE = 'size-4';

export const ArrowLeftIcon = ({ className = SIZE }: IconProps): ReactElement => (
  <Icon className={className}>
    <path d="M19 12H5M11 18l-6-6 6-6" />
  </Icon>
);

export const ArrowRightIcon = ({ className = SIZE }: IconProps): ReactElement => (
  <Icon className={className}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Icon>
);

export const CheckCircleIcon = ({ className = SIZE }: IconProps): ReactElement => (
  <Icon className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="M8.5 12.5l2.5 2.5 4.5-5" />
  </Icon>
);
