import type { JSX } from 'preact';
import { Ring, paletteOf, type RingState } from './Ring';
import { SECTIONS, TIP_ORDER, type SectionId } from './rubric';
import { bandOf, type Result } from './score';

const ROWS = TIP_ORDER.map((id) => SECTIONS.find((section) => section.id === id)!);
const ICONS: Record<SectionId, JSX.Element> = {
  image: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21" />
    </>
  ),
  description: <path d="M3 5h18M3 10h12M3 15h18M3 20h10" />,
  productDetails: (
    <>
      <path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z" />
      <circle cx="7.5" cy="7.5" r="1" />
    </>
  ),
  attributes: <path d="M3 5h18M3 12h18M3 19h18M7 3v4M16 10v4M10 17v4" />,
};

const Icon = ({ section }: { section: SectionId }) => (
  <svg class="chs-card__icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    {ICONS[section]}
  </svg>
);

interface CardProps {
  id: string;
  result: Result;
  ring: RingState;
  sizesCounted: number;
  isPinned: boolean;
  onClose: () => void;
}

export function Card({ id, result, ring, sizesCounted, isPinned, onClose }: CardProps) {
  return (
    <div id={id} class={isPinned ? 'chs-card is-pinned' : 'chs-card'} role="group" aria-label="Health Score details">
      <div class="chs-card__head">
        <Ring state={ring} size="card" isLabelled={false} />
        <div>
          <p class="chs-card__title">Health Score</p>
          <p class="chs-card__band">{result.isScored ? `${bandOf(result.score).label} · ${result.score}/100` : 'Not scored'}</p>
        </div>
        {isPinned && (
          <button type="button" class="chs-card__close" aria-label="Close the Health Score" onClick={onClose}>
            Pinned
          </button>
        )}
      </div>
      {result.isScored ? (
        <div class="chs-card__body">
          <p class="chs-card__caps">Breakdown</p>
          <ul class="chs-card__sections" role="list">
            {ROWS.map(({ id: section, label }) => {
              const value = result.sections[section];
              const palette = paletteOf(value);
              return (
                <li key={section} style={{ '--tint': palette.track, '--primary': bandOf(value).hex, '--ink': palette.ink }}>
                  <Icon section={section} />
                  <span class="chs-card__label">{label}</span>
                  <span class="chs-card__bar" aria-hidden="true"><span style={{ width: `${value}%`, background: `linear-gradient(90deg, ${palette.bar})` }} /></span>
                  <span class="chs-card__value" aria-label={`${value} of 100`}>{value}</span>
                </li>
              );
            })}
          </ul>
          {sizesCounted > 1 && <p class="chs-card__note">The Image and Description scores are based on {sizesCounted} sizes.</p>}
          {result.tips.length > 0 && (
            <div class="chs-card__wins">
              <p class="chs-card__caps">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#f59e0b" stroke-width="2" stroke-linecap="round" aria-hidden="true">
                  <path d="M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9zM10 21h4" />
                </svg>
                Quick Wins <span class="chs-card__count">{result.tips.length}</span>
              </p>
              <ul role="list">
                {result.tips.map(({ check, text }) => <li key={check} data-check={check}>{text}</li>)}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <p class="chs-card__note">{result.reason === 'inactive' ? 'Inactive products get no score.' : 'Store supplies aren’t inventory, so they get no score.'}</p>
      )}
    </div>
  );
}
