import type { ReactElement } from 'react';
import { Eyebrow, PrimaryButton } from '../parts';
import { Player } from '../player/Player';
import type { StepProps } from '../types';
import './video-step.css';

export function VideoStep({ lesson, isActive, nextLabel, onNext }: StepProps): ReactElement {
  const { section, position } = lesson.video;
  return (
    <div className="video-step">
      <Player video={lesson.video} isActive={isActive} nextLabel={nextLabel} onNext={onNext} />
      <div className="words">
        <Eyebrow>{position}</Eyebrow>
        <h2 className="mt-1 text-base leading-6 font-semibold tracking-tight text-balance text-text-primary sm:text-lg">{section}</h2>
        <p className="mt-0.5 text-[13px] leading-5 text-text-secondary">AI voice</p>
        <p className="summary mt-4 max-w-prose border-t border-border pt-4 text-[13px] leading-5 text-pretty text-text-secondary">
          {lesson.summary}
        </p>
      </div>
      <div className="way-on">
        <PrimaryButton onClick={onNext} testId="next">
          {nextLabel}
        </PrimaryButton>
      </div>
    </div>
  );
}
