import { useEffect, useState } from 'preact/hooks';
import type { Message } from '../logic/store';
import { IconButton } from '../../kit/Button';
import { IconClose } from '../../kit/icons';
import '../../kit/css/toast.css';

const STAY_MS = 8000;

export function JobToast({ message, onClose, onJob }: { message?: Message; onClose: () => void; onJob: () => void }) {
  const [isHeld, setHeld] = useState(false);
  useEffect(() => {
    if (!message || isHeld) return;
    const timer = setTimeout(onClose, STAY_MS);
    return () => clearTimeout(timer);
  }, [message?.id, isHeld]);
  const leave = (then: () => void) => () => {
    setHeld(false);
    then();
  };

  return (
    <div role="status">
      {message && (
        <div
          key={message.id}
          class="k-toast b-toast"
          onPointerEnter={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocusCapture={() => setHeld(true)}
          onBlurCapture={() => setHeld(false)}
        >
          <p>{message.text}</p>
          {message.hasJob && <button type="button" class="b-toast-link" onClick={leave(onJob)}>View Job</button>}
          <IconButton label="Dismiss" onClick={leave(onClose)}><IconClose size={18} /></IconButton>
        </div>
      )}
    </div>
  );
}
