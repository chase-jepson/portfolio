import type { RefObject } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { findRecognizer } from '../../lib/recognizer.ts';
import { withTimeout } from '../../lib/timeout.ts';
import type { DemoItem } from '../../lib/types.ts';
import { MicIcon } from '../app/app-icons.tsx';
import { ASK_NOTE } from '../ask-note.ts';
import { focusQuietly } from '../focus.ts';
import '../speak.css';
import type { SpokenResult } from '../SpeakChoice.tsx';
import type { Speech } from '../useSpeech.ts';
import { useClickGuard } from './useClickGuard.ts';
import { WordPrompt } from './WordPrompt.tsx';

export type Said = 'said' | 'pretended' | 'skipped';

let parts: typeof import('./speak-parts.ts') | null = null;

export async function loadSpeakParts(): Promise<void> {
  parts ??= await import('./speak-parts.ts');
}

type Load = 'waiting' | 'failed' | 'ready';

interface PlaceholderProps {
  load: Exclude<Load, 'ready'>;
  onPretend(): void;
  onRetry(): void;
}

function Placeholder({ load, onPretend, onRetry }: PlaceholderProps) {
  const [canListen] = useState(() => findRecognizer(window) !== undefined);
  const isFailed = load === 'failed';
  const pretend = (
    <button type="button" class="secondary" onClick={onPretend}>
      Pretend I said it
    </button>
  );
  const retry = (
    <button type="button" class={canListen ? 'primary' : 'secondary'} onClick={onRetry}>
      Try again
    </button>
  );
  const waitingMicrophone = (
    <button type="button" class="primary" disabled>
      <MicIcon /> Use my microphone
    </button>
  );
  return (
    <div class="speak-choice">
      {canListen ? (isFailed ? retry : waitingMicrophone) : pretend}
      <p class="speak-note" role="status" data-longest={canListen ? ASK_NOTE : undefined}>
        <span>{isFailed ? 'The microphone part didn’t load.' : 'Loading the microphone part…'}</span>
      </p>
      {canListen ? pretend : isFailed && retry}
    </div>
  );
}

interface Props {
  item: DemoItem;
  speech: Speech;
  heading: RefObject<HTMLHeadingElement | null>;
  isAnswered: boolean;
  onDone: (how: Said) => void;
}

export function SpeakCard({ item, speech, heading, isAnswered, onDone }: Props) {
  const { es, en } = item;
  const [load, setLoad] = useState<Load>(parts ? 'ready' : 'waiting');
  const [result, setResult] = useState<SpokenResult | null>(null);
  const [isRetry, setIsRetry] = useState(false);
  const [isEarly, setIsEarly] = useState(false);
  const guardClick = useClickGuard(result ?? load);

  const loadParts = () => {
    setLoad('waiting');
    withTimeout(loadSpeakParts()).then(
      () => setLoad('ready'),
      (error: unknown) => {
        console.error('Chido demo: the microphone part of the speak card did not load.', error);
        setLoad('failed');
      },
    );
  };
  useEffect(() => {
    if (!parts) loadParts();
  }, []);

  const receive = (given: SpokenResult) => {
    const isOneWay = given.heard !== null && es.split(' / ').some((way) => parts?.matchesSpoken(way, given.heard!));
    const didPass = given.didPass || isOneWay;
    setResult({ ...given, didPass });
    if (didPass) onDone(given.wasPretend ? 'pretended' : 'said');
  };
  const retry = () => {
    setIsRetry(true);
    setResult(null);
  };
  const pretendEarly = () => {
    setIsEarly(true);
    receive({ didPass: true, heard: null, wasPretend: true });
  };
  const loadAgain = () => {
    focusQuietly(heading.current);
    loadParts();
  };

  const loaded = load === 'ready' && !isEarly ? parts : null;
  return (
    <section class="card" data-exercise="speakCompare">
      <div class="stage">
        <WordPrompt item={item} kicker={speech.canPlay ? 'Listen first, then say it' : 'Say it out loud'} speech={speech} heading={heading} />
        <p class="meaning">{en}</p>
      </div>
      <div class={isAnswered ? 'say is-answered' : 'say'} onClickCapture={guardClick}>
        {loaded && result === null && <loaded.SpeakChoice target={es} onResult={receive} takesFocus={isRetry} />}
        {loaded && result !== null && (
          <loaded.SpokenOutcome target={es} result={result} onRetry={retry} onSkip={() => onDone('skipped')} />
        )}
        {!loaded && result === null && load !== 'ready' && (
          <Placeholder load={load} onPretend={pretendEarly} onRetry={loadAgain} />
        )}
      </div>
    </section>
  );
}
