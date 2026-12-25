import type { KeyboardEvent, ReactElement } from 'react';
import type { LessonVideo } from '../types';
import { ControlBar } from './ControlBar';
import { PictureCover } from './PictureCover';
import { captionFile, posterFile, videoFile } from './captions';
import { keyAction } from './controls';
import './player.css';
import { usePlayer } from './use-player';

export interface PlayerProps {
  video: LessonVideo;
  isActive: boolean;
  nextLabel: string;
  onNext: () => void;
}

export function Player({ video, isActive, nextLabel, onNext }: PlayerProps): ReactElement {
  const player = usePlayer(video.seconds, isActive);
  const { phase, loads, notice } = player;

  function onKeyDown(event: KeyboardEvent<HTMLElement>): void {
    const isOnButton = event.target instanceof HTMLButtonElement;
    if (event.repeat && (event.key === 'Enter' || (event.key === ' ' && !isOnButton))) event.preventDefault();
    const action = keyAction(event, isOnButton);
    if (!action) return;
    event.preventDefault();
    player.act(action);
  }

  return (
    <div
      ref={player.frame}
      role="region"
      aria-label="Video player"
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className="player flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-border-active bg-black [&:fullscreen]:rounded-none [&:fullscreen]:border-0"
    >
      <div className="picture @container relative in-[:fullscreen]:min-h-0 in-[:fullscreen]:flex-1">
        <video
          ref={player.video}
          src={videoFile(video.file)}
          poster={posterFile(video.file)}
          preload="none"
          playsInline
          onClick={player.press}
          className="block aspect-video w-full in-[:fullscreen]:aspect-auto in-[:fullscreen]:h-full"
        >
          {loads > 0 ? (
            <track key={loads} kind="captions" src={captionFile(video.file)} srcLang="en" label="English" onError={player.onCaptionsFailed} />
          ) : null}
        </video>
        <PictureCover player={player} nextLabel={nextLabel} onNext={onNext} />
        <p role="status" className="absolute top-2 left-2 rounded-md bg-black/80 px-2 text-xs leading-6 text-text-primary">
          {notice}
          {phase === 'ended' ? <span className="sr-only">The video ended.</span> : null}
        </p>
      </div>
      <ControlBar player={player} />
    </div>
  );
}
