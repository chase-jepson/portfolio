import type { ComponentChildren } from 'preact';
import { IconButton } from './Button';
import './css/alert.css';
import './css/base.css';
import { IconCheckCircle, IconClose, IconError, IconInfo, IconWarning } from './icons-controls';

const ICONS = { red: IconError, yellow: IconWarning, green: IconCheckCircle, blue: IconInfo };

interface AlertProps {
  color: keyof typeof ICONS;
  title?: string;
  action?: ComponentChildren;
  onDismiss?: () => void;
  children?: ComponentChildren;
}

export function Alert({ color, title, action, onDismiss, children }: AlertProps) {
  const Icon = ICONS[color];
  return (
    <div class={`k-alert k-alert--${color}`} role={color === 'red' ? 'alert' : 'status'}>
      <Icon />
      <div class="k-alert__text">
        {title && <b class="k-alert__title">{title}</b>}
        {children}
      </div>
      {(action || onDismiss) && (
        <div class="k-alert__end">
          {action}
          {onDismiss && (
            <IconButton label="Dismiss" onClick={onDismiss}>
              <IconClose size={18} />
            </IconButton>
          )}
        </div>
      )}
    </div>
  );
}
