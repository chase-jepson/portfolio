import './css/base.css';

export interface IconProps {
  size?: 14 | 16 | 18 | 20 | 24 | 40;
  class?: string;
}

export const icon = (path: string) =>
  function Icon({ size, class: extra }: IconProps) {
    return (
      <svg
        class={extra ? `k-icon ${extra}` : 'k-icon'}
        style={size && { fontSize: `${size}px` }}
        viewBox="0 -960 960 960"
        aria-hidden="true"
      >
        <path d={path} />
      </svg>
    );
  };
