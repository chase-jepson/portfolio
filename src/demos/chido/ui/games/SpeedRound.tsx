import { useEffect, useRef, useState } from 'preact/hooks';
import { formatClock, isNewBest, matchesTwister, type Rating, type Twister } from '../../lib/twisters.ts';
import { focusQuietly, revealInTab } from '../focus.ts';
import { SpeakChoice, type SpokenResult } from '../SpeakChoice.tsx';
import { SpokenOutcome } from '../SpokenOutcome.tsx';
import { Guide } from './Guide.tsx';
import { RatingButtons } from './RatingButtons.tsx';
import { useIsSeen } from './useIsSeen.ts';
import { useScreenStart } from './useScreenStart.ts';

const TICK_MS = 100;

type Phase =
  | { kind: 'ready'; takesFocus: boolean }
  | { kind: 'running' }
  | { kind: 'done'; spoken: SpokenResult; ms: number; isBest: boolean };

function RunningClock({ startedAt }: { startedAt: { current: number } }) {
  const [now, setNow] = useState(() => performance.now());
  const [isInView, setInView] = useState(true);
  const text = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => setInView(entries.at(-1)!.isIntersecting));
    observer.observe(text.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!isInView) return;
    setNow(performance.now());
    const timer = setInterval(() => setNow(performance.now()), TICK_MS);
    return () => clearInterval(timer);
  }, [isInView]);
  return <span ref={text}>{formatClock(Math.max(0, now - startedAt.current))}</span>;
}

function BestLine({ phase, best }: { phase: Phase; best: number | undefined }) {
  if (phase.kind === 'done' && phase.isBest) return <strong>New best!</strong>;
  if (phase.kind === 'done' && phase.spoken.wasPretend) return <>A pretended time doesn’t count</>;
  return best === undefined ? null : <>Best: {formatClock(best)}</>;
}

interface Props {
  twister: Twister;
  round: 'Practice' | 'Final';
  best: number | undefined;
  onSpoken(ms: number): void;
  onNext(rating: Rating | null): void;
}

export function SpeedRound({ twister, round, best, onSpoken, onNext }: Props) {
  const [phase, setPhase] = useState<Phase>({ kind: 'ready', takesFocus: false });
  const isSeen = useIsSeen();
  const heading = useScreenStart();
  const card = useRef<HTMLElement>(null);
  const start = useRef<HTMLButtonElement>(null);
  const startedAt = useRef(0);
  const { kind } = phase;

  useEffect(() => {
    if (kind === 'ready' && phase.takesFocus) focusQuietly(start.current);
    if (kind !== 'ready') revealInTab(card.current);
    if (kind !== 'running') return;
    const choice = card.current?.querySelector<HTMLElement>('[data-mic]');
    if (!choice) return;
    const observer = new MutationObserver(() => {
      if (choice.dataset.mic === 'on') startedAt.current = performance.now();
    });
    observer.observe(choice, { attributes: true, attributeFilter: ['data-mic'] });
    return () => observer.disconnect();
  }, [phase]);
  useEffect(() => {
    if (!isSeen) setPhase((current) => (current.kind === 'running' ? { kind: 'ready', takesFocus: true } : current));
  }, [isSeen]);

  const run = () => {
    startedAt.current = performance.now();
    setPhase({ kind: 'running' });
  };
  const finish = (spoken: SpokenResult) => {
    const ms = Math.max(1, Math.round(performance.now() - startedAt.current));
    const didPass = spoken.didPass || (spoken.heard !== null && matchesTwister(twister.es, spoken.heard));
    const counts = didPass && !spoken.wasPretend;
    setPhase({ kind: 'done', spoken: { ...spoken, didPass }, ms, isBest: counts && isNewBest(best, ms) });
    if (counts) onSpoken(ms);
  };

  return (
    <section class="card tt-card" data-step="speed" data-phase={kind} ref={card}>
      <h2 ref={heading} tabIndex={-1}>
        <span class="tt-kicker">Speed challenge: {round.toLowerCase()} round</span>
        <span class="tt-phrase" lang="es-MX">
          {twister.es}
        </span>
      </h2>
      <Guide phonetic={twister.phonetic} isExtra />
      <p class="tt-clock number" role="timer" aria-label="Time">
        {kind === 'running' ? <RunningClock startedAt={startedAt} /> : formatClock(kind === 'done' ? phase.ms : 0)}
      </p>
      <p class="tt-best" role="status">
        <BestLine phase={phase} best={best} />
      </p>
      {kind === 'ready' && (
        <button type="button" class="primary" ref={start} onClick={run}>
          Start
        </button>
      )}
      {kind === 'running' && <SpeakChoice target={twister.es} onResult={finish} takesFocus />}
      {kind === 'done' && (
        <SpokenOutcome
          target={twister.es}
          result={phase.spoken}
          passLabel="Matched!"
          failLabel="Didn’t match — try again"
          onRetry={() => setPhase({ kind: 'ready', takesFocus: true })}
          onSkip={() => onNext(null)}
        />
      )}
      {kind === 'done' && phase.spoken.didPass && <RatingButtons onRate={onNext} />}
    </section>
  );
}
