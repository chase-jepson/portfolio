import { ScreenHeader } from '../app/ScreenHeader.tsx';
import type { TabProps } from '../app/tabs.ts';
import { Appearance } from '../profile/Appearance.tsx';
import styles from '../profile/profile.css?inline';
import { Reminders } from '../profile/Reminders.tsx';
import { Stats } from '../profile/Stats.tsx';
import { VoiceSpeed } from '../profile/VoiceSpeed.tsx';

export function ProfileTab({ store }: TabProps) {
  return (
    <div class="profile">
      <style>{styles}</style>
      <ScreenHeader title="Profile" />
      <Stats profile={store.profile} />
      <VoiceSpeed store={store} />
      <Appearance store={store} />
      <Reminders store={store} />
      {store.device === null && <store.SkipTo store={store} />}
      {!store.canSaveProfile && (
        <p class="small group-note" data-storage-notice>
          This browser won’t let me save your settings, so they last only until you leave.
        </p>
      )}
    </div>
  );
}
