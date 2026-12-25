import type { Guide, GuideAction } from '../guide';
import './guide.css';

interface GuideBarProps {
  guide: Guide;
  isBusy: boolean;
  onAction: (id: GuideAction) => void;
}

export function GuideBar({ guide, isBusy, onAction }: GuideBarProps) {
  return (
    <aside class="guide" aria-label="What to try">
      <p aria-live="polite">{guide.text}</p>
      <div>
        {guide.actions.map(({ id, label }) => (
          <button key={`${id} ${label}`} type="button" aria-disabled={isBusy || undefined} onClick={() => !isBusy && onAction(id)}>{label}</button>
        ))}
      </div>
    </aside>
  );
}
