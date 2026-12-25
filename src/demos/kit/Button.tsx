import type { ButtonHTMLAttributes, ComponentChildren } from 'preact';
import './css/base.css';
import './css/buttons.css';

type NativeButton = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'size' | 'icon' | 'label'>;

interface ButtonProps extends NativeButton {
  look?: 'main' | 'outline' | 'text' | 'danger';
  size?: 'short' | 'small' | 'save';
}

const LOOKS = { main: '', outline: 'k-btn--outline', text: 'k-btn--text', danger: 'k-btn--text k-btn--danger' };

export function Button({ look = 'main', size, class: extra, type = 'button', ...rest }: ButtonProps) {
  const classes = ['k-btn', LOOKS[look], size && `k-btn--${size}`, extra].filter(Boolean).join(' ');
  return <button type={type} class={classes} {...rest} />;
}

interface IconButtonProps extends NativeButton {
  label: string;
  children: ComponentChildren;
  isGreen?: boolean;
  size?: 28 | 36 | 40;
}

export function IconButton({ label, isGreen, size = 28, class: extra, type = 'button', ...rest }: IconButtonProps) {
  const classes = ['k-icon-btn', isGreen && 'k-icon-btn--green', size !== 28 && `k-icon-btn--${size}`, extra].filter(Boolean).join(' ');
  return <button type={type} class={classes} aria-label={label} {...rest} />;
}
