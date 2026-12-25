import { useState } from 'preact/hooks';
import { Icon } from './icons';
import { useTyping } from './useTyping';

export interface Draft {
  id: number;
  title?: string;
  text: string;
}

export interface WayOn {
  label: string;
  go: () => void;
}

export function Chat({ draft, wayOn }: { draft: Draft; wayOn: WayOn }) {
  const shown = useTyping(draft.text, draft.title ? draft.text.length : 0);
  const isTyping = shown < draft.text.length;
  const [edited, setEdited] = useState<string | null>(null);
  const [sent, setSent] = useState('');
  const text = edited ?? draft.text.slice(0, shown);

  const send = () => {
    setSent(isTyping ? draft.text : text.trim());
    setEdited('');
  };

  return (
    <div class="wa-chat">
      <h1 class="wa-chat__title">{draft.title
        ? `${draft.title} · ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
        : 'New chat'}</h1>
      <div class="wa-chat__log" aria-live="polite">
        {sent && (
          <>
            <p class="wa-chat__mine" data-sent>{sent}</p>
            <div class="wa-chat__stop" data-stop>
              <span class="wa-chat__tag">Added for this site</span>
              <p>
                This is where the rebuild stops. In Winston, your words go to Winston, and it answers here. For a starter
                task, it sets up the schedule with you. Nothing has run until then.
              </p>
              <button type="button" onClick={wayOn.go}>{wayOn.label}</button>
            </div>
          </>
        )}
      </div>
      <form
        class="wa-compose"
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <label class="wa-hidden" for="wa-message">Message to Winston</label>
        <textarea
          id="wa-message"
          class="wa-compose__box"
          rows={3}
          placeholder="Ask Winston"
          value={text}
          readOnly={isTyping}
          onInput={(event) => setEdited(event.currentTarget.value)}
        />
        <button type="submit" class="wa-compose__send" aria-label="Send" disabled={!isTyping && text.trim() === ''}>
          <Icon name="send" />
        </button>
      </form>
    </div>
  );
}
