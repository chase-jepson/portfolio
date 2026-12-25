import { useEffect, useRef, useState } from 'preact/hooks';
import { createListener, matchesSpoken, type ListenResult } from '../lib/speaking.ts';
import { MicIcon } from './app/app-icons.tsx';
import { useIsTabActive } from './app/tabs.ts';
import { ASK_NOTE } from './ask-note.ts';
import { focusQuietly } from './focus.ts';
import './speak.css';

export interface SpokenResult {
  didPass: boolean;
  heard: string | null;
  wasPretend: boolean;
}

type MicState = 'off' | 'asking' | 'on';
type Trouble = Extract<ListenResult['kind'], 'blocked' | 'failed'>;

const MIC_NOTE: Record<MicState, string> = {
  off: ASK_NOTE,
  asking: 'Waiting for your browser. It may ask to use the microphone.',
  on: 'Listening…',
};
const TROUBLE_NOTE: Record<Trouble, string> = {
  blocked: 'The microphone is blocked for this page. You can allow it in your browser, or pretend.',
  failed: 'Your browser couldn’t listen just now. Try again, or pretend.',
};
const NO_MIC_NOTE = 'This browser can’t turn speech into text, so the demo has only this choice here.';

interface Props {
  target: string;
  onResult(r: SpokenResult): void;
  takesFocus?: boolean;
}

export function SpeakChoice({ target, onResult, takesFocus = false }: Props) {
  const [listener] = useState(() => (typeof window === 'undefined' ? null : createListener(window)));
  const [mic, setMic] = useState<MicState>('off');
  const [partial, setPartial] = useState('');
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const isActive = useIsTabActive();
  const choices = useRef<HTMLDivElement>(null);
  const attempt = useRef(0);

  useEffect(() => {
    if (takesFocus) focusQuietly(choices.current?.querySelector('button') ?? null);
  }, []);

  const callOff = () => {
    attempt.current += 1;
    listener?.stop();
    setMic('off');
    setPartial('');
  };
  useEffect(() => {
    const onVisibility = () => document.hidden && callOff();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      callOff();
    };
  }, [isActive, target]);

  const startMicrophone = async () => {
    if (listener === null) return;
    callOff();
    const id = attempt.current;
    const isCurrent = () => attempt.current === id;
    window.speechSynthesis?.cancel();
    setTrouble(null);
    setMic('asking');
    const result = await listener.listen(
      (text) => isCurrent() && setPartial(text),
      () => isCurrent() && setMic('on'),
    );
    if (!isCurrent()) return;
    setMic('off');
    setPartial('');
    if (result.kind === 'blocked' || result.kind === 'failed') {
      setTrouble(result.kind);
      return;
    }
    const heard = result.kind === 'heard' ? result.text : null;
    onResult({ didPass: heard !== null && matchesSpoken(target, heard), heard, wasPretend: false });
  };
  const stopEarly = () => (partial === '' ? callOff() : listener?.stop());
  const pretend = () => {
    callOff();
    setTrouble(null);
    onResult({ didPass: true, heard: null, wasPretend: true });
  };

  const isOff = mic === 'off';
  return (
    <div class="speak-choice" data-mic={mic} ref={choices}>
      {listener !== null && (
        <>
          <button type="button" class="primary" onClick={() => (isOff ? void startMicrophone() : stopEarly())}>
            <MicIcon /> {isOff ? 'Use my microphone' : 'Stop'}
          </button>
          <p class="speak-note" role="status" data-longest={ASK_NOTE}>
            <span>
              {isOff && trouble ? TROUBLE_NOTE[trouble] : MIC_NOTE[mic]}{' '}
              {partial !== '' && (
                <em lang="es-MX" aria-live="off">
                  {partial}
                </em>
              )}
            </span>
          </p>
        </>
      )}
      <button type="button" class="secondary" onClick={pretend}>
        Pretend I said it
      </button>
      {listener === null && <p class="speak-note">{NO_MIC_NOTE}</p>}
    </div>
  );
}
