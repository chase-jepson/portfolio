import type { ThemeId } from '../../lib/profile.ts';
import type { Icon } from '../app/app-icons.tsx';
import type { TabProps } from '../app/tabs.ts';
import { HalfIcon, MoonIcon, SunIcon, TrompoIcon } from './profile-icons.tsx';

const CHIPS: readonly { id: ThemeId; label: string; icon: Icon }[] = [
  { id: 'chido', label: 'Chido Guey', icon: TrompoIcon },
  { id: 'forest-dark', label: 'Forest Dark', icon: MoonIcon },
  { id: 'verde-light', label: 'Verde Light', icon: SunIcon },
  { id: 'system', label: 'System', icon: HalfIcon },
];

export function Appearance({ store }: TabProps) {
  return (
    <section>
      <h2 class="group-title" id="theme-title">
        Appearance
      </h2>
      <div class="group chips" role="radiogroup" aria-labelledby="theme-title">
        {CHIPS.map(({ id, label, icon: ChipIcon }) => (
          <label key={id} class="chip">
            <input
              type="radio"
              name="theme"
              checked={id === store.profile.theme}
              onChange={() => store.updateProfile((p) => ({ ...p, theme: id }))}
            />
            <ChipIcon />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </section>
  );
}
