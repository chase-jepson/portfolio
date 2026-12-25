import type { ComponentChildren } from 'preact';
import './css/base.css';
import './css/chips.css';
import './css/filters.css';
import { IconCheck } from './icons-controls';

export const Sizes = ({ sizes }: { sizes: readonly string[] }) => (
  <div class="k-size-list">
    {sizes.map((size) => (
      <span key={size} class="k-size">{size}</span>
    ))}
  </div>
);

export const Chip = ({ color, children }: { color?: 'yellow' | 'pink'; children: ComponentChildren }) => (
  <span class={color ? `k-size k-size--${color}` : 'k-size'}>{children}</span>
);

export const Tag = ({ count, children }: { count?: number; children: ComponentChildren }) => (
  <span class="k-tag">
    {count !== undefined && <span class="k-count">{count}</span>}
    <span>{children}</span>
  </span>
);

export const Pill = ({ color, children }: { color?: 'green' | 'blue' | 'orange' | 'peach'; children: ComponentChildren }) => (
  <span class={color ? `k-pill k-pill--${color}` : 'k-pill'}>{children}</span>
);

export const Status = ({ children }: { children: ComponentChildren }) => (
  <span class="k-status">
    <IconCheck />
    {children}
  </span>
);
