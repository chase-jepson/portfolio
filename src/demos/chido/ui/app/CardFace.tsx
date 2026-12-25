import type { Icon } from './app-icons.tsx';

interface Props {
  icon: Icon;
  title: string;
  subtitle: string;
  progress?: number;
}

export function ProgressRing({ progress }: { progress: number }) {
  const percent = Math.floor(progress * 100);
  return (
    <span class="ring" aria-hidden="true">
      <svg viewBox="0 0 42 42">
        <circle class="ring-track" cx="21" cy="21" r="19" />
        {percent > 0 && <circle class="ring-value" cx="21" cy="21" r="19" pathLength="100" stroke-dasharray={`${percent} 100`} />}
      </svg>
      <span>{percent}%</span>
    </span>
  );
}

export function CardFace({ icon: CardIcon, title, subtitle, progress }: Props) {
  return (
    <>
      <span class="card-top">
        <span class="card-icon">
          <CardIcon />
        </span>
        {progress !== undefined && <ProgressRing progress={progress} />}
      </span>
      <span class="card-title">{title}</span>
      <span class="card-subtitle">{subtitle}</span>
    </>
  );
}
