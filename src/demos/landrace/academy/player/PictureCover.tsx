import type { ReactElement, ReactNode } from 'react';
import { PrimaryButton } from '../parts';
import { AgainIcon, PlayIcon } from './icons';
import type { Player } from './use-player';

const COVER = 'absolute inset-0 flex flex-col items-center justify-center gap-2.5 p-2 text-center sm:gap-4';

function QuietButton({ player, children }: { player: Player; children: ReactNode }): ReactElement {
  return (
    <button
      type="button"
      onClick={player.press}
      className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[var(--radius-pill)] border border-border-strong bg-bg-base px-5 py-2 text-sm leading-5 font-medium text-text-primary hover:border-mint"
    >
      <AgainIcon />
      {children}
    </button>
  );
}

export function PictureCover({ player, nextLabel, onNext }: { player: Player; nextLabel: string; onNext: () => void }): ReactElement | null {
  const { phase } = player;
  if (phase === 'playing') return null;
  if (phase === 'loading') {
    return (
      <p className="pointer-events-none absolute inset-0 m-auto h-fit w-fit rounded-[var(--radius-pill)] bg-black/70 px-4 py-2 text-sm leading-5 text-text-primary motion-safe:transition-opacity motion-safe:delay-300 motion-safe:starting:opacity-0">
        Loading
      </p>
    );
  }
  if (phase === 'failed' || phase === 'blocked') {
    return (
      <div className={`${COVER} bg-bg-base/95`}>
        <p role="alert" className="text-sm leading-5 font-medium text-text-primary sm:text-base">
          {phase === 'failed' ? "The video didn't load." : "Your browser didn't start the video."}
        </p>
        <QuietButton player={player}>Try again</QuietButton>
      </div>
    );
  }
  if (phase === 'ended') {
    return (
      <div className={`${COVER} bg-black/75`}>
        <PrimaryButton onClick={onNext}>{nextLabel}</PrimaryButton>
        <QuietButton player={player}>Watch again</QuietButton>
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={player.press}
      aria-label="Play video"
      className="absolute inset-0 m-auto inline-flex size-16 cursor-pointer items-center justify-center rounded-full bg-black/55 text-mint shadow-[0_8px_24px_rgba(0,0,0,0.5)] ring-2 ring-mint/70 backdrop-blur-sm hover:bg-black/70 hover:ring-mint motion-safe:transition motion-safe:hover:scale-105 sm:size-20"
    >
      <PlayIcon className="size-8 translate-x-0.5 sm:size-9" />
    </button>
  );
}
