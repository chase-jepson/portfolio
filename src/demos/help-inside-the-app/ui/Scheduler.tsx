import { useEffect, useRef, useState } from 'preact/hooks';
import { addDays, CLOSE_DELAY_MS, toIso, WINDOW_DAYS, writeEmail } from '../logic/schedule';
import type { Action, DateForm } from '../logic/story';
import { Layer } from './Layer';

const TYPING_MS = 1400;
const TICK_MS = 30;

interface SchedulerProps {
  form: DateForm;
  tell: (action: Action) => void;
}

function useCanClose(): boolean {
  const [canClose, setCanClose] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setCanClose(true), CLOSE_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);
  return canClose;
}

export function Scheduler({ form, tell }: SchedulerProps) {
  const field = useRef<HTMLInputElement>(null);
  const canClose = useCanClose();
  const now = new Date();
  const isPicking = form.stage !== 'offer';

  return (
    <Layer class="k-help hd-help hd-scheduler" label="Schedule your move to the new catalog" canClose={canClose} isCovered={form.stage === 'mail'} onClose={() => tell({ type: 'close' })}>
      <h3>🚨 Action Required: Schedule your Catalog Migration</h3>
      <div class="hd-scheduler__intro" hidden={isPicking}>
        <p>✅ Your Catalog has been successfully staged and is ready for migration.</p>
        <p><strong>🕘 Migration timing</strong><br />• Runs after operating hours<br />• Monday, Tuesday, or Wednesday nights<br />• Scheduled with your CSM</p>
        <p><strong>📅 Action required</strong><br />Email your CSM to schedule the migration.</p>
      </div>
      <button type="button" class="hd-big-button hd-scheduler__open" onClick={() => tell({ type: 'schedule' })}>Schedule Your Migration</button>
      {isPicking && (
        <div class="hd-scheduler__form">
          <label for="hd-date">Pick a migration date</label>
          <p id="hd-date-rule">Migrations run after hours on Monday, Tuesday, or Wednesday nights. Please choose a date in the next 2 weeks.</p>
          <input
            ref={field}
            id="hd-date"
            type="date"
            min={toIso(now)}
            max={toIso(addDays(now, WINDOW_DAYS))}
            value={form.iso}
            aria-describedby="hd-date-rule"
            onInput={({ currentTarget }) => tell({ type: 'pick-date', iso: currentTarget.value })}
          />
          <p class="hd-scheduler__error" role="alert" hidden={!form.hasError}>Please select a Monday, Tuesday, or Wednesday within the next 2 weeks.</p>
          <button type="button" class="hd-big-button hd-scheduler__confirm" onClick={() => tell({ type: 'confirm', now: new Date() })}>Confirm</button>
        </div>
      )}
    </Layer>
  );
}

function useTyped(length: number): number {
  const [typed, setTyped] = useState(0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setTyped(length);
      return;
    }
    const start = performance.now();
    const timer = setInterval(() => {
      const done = Math.min(1, (performance.now() - start) / TYPING_MS);
      setTyped(Math.round(done * length));
      if (done === 1) clearInterval(timer);
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [length]);
  return typed;
}

export function MailWindow({ iso, tell }: { iso: string; tell: (action: Action) => void }) {
  const { to, cc, subject, body } = writeEmail(iso);
  const typed = useTyped(body.length);
  const send = useRef<HTMLButtonElement>(null);
  useEffect(() => send.current!.focus({ preventScroll: true }), []);
  return (
    <div class="hd-mail-layer">
      <section class="hd-mail" aria-label="New email">
        <div class="hd-mail__bar"><i /><i /><i /><b>{subject}</b></div>
        <dl>
          <div><dt>To</dt><dd>{to}</dd></div>
          <div><dt>Cc</dt><dd>{cc}</dd></div>
          <div><dt>Subject</dt><dd>{subject}</dd></div>
        </dl>
        <p class="k-hidden">{body}</p>
        <p class="hd-mail__body" aria-hidden="true">{body.slice(0, typed)}<span>{body.slice(typed)}</span></p>
        <button ref={send} type="button" class="hd-mail__send" onClick={() => tell({ type: 'send' })}>Send</button>
      </section>
    </div>
  );
}
