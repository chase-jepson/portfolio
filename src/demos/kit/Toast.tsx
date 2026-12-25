import { useEffect, useState } from 'preact/hooks';
import { IconButton } from './Button';
import './css/base.css';
import './css/toast.css';
import { IconClose } from './icons-controls';

const STAY_MS = 6000;

interface ToastProps {
  message?: { id: number; text: string };
  onClose: () => void;
}

export function Toast({ message, onClose }: ToastProps) {
  const [isHeld, setHeld] = useState(false);
  useEffect(() => {
    if (!message || isHeld) return;
    const timer = setTimeout(onClose, STAY_MS);
    return () => clearTimeout(timer);
  }, [message?.id, isHeld]);

  return (
    <div role="status">
      {message && (
        <div
          key={message.id}
          class="k-toast"
          onPointerEnter={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocusCapture={() => setHeld(true)}
          onBlurCapture={() => setHeld(false)}
        >
          <p>{message.text}</p>
          <IconButton
            label="Dismiss"
            onClick={() => {
              setHeld(false);
              onClose();
            }}
          >
            <IconClose size={18} />
          </IconButton>
        </div>
      )}
    </div>
  );
}
