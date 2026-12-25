import { useRef, useState } from 'preact/hooks';
import { SAMPLE_PROFILE, readProfile, saveProfile, type Profile } from '../../lib/profile.ts';
import { safeStorage } from '../../lib/storage.ts';
import { countPractice, withStreakToday } from '../../lib/streak.ts';

interface Shown {
  profile: Profile;
  canSave: boolean;
}

export interface SavedProfile extends Shown {
  open(): void;
  update(change: (profile: Profile) => Profile): void;
}

export function useProfile(): SavedProfile {
  const [shown, setShown] = useState<Shown>({ profile: SAMPLE_PROFILE, canSave: true });
  const latest = useRef(shown);
  const storage = useRef<Storage | null>(null);
  const commit = (next: Shown) => {
    latest.current = next;
    setShown(next);
  };
  return {
    ...shown,
    open() {
      storage.current = safeStorage();
      commit({ profile: withStreakToday(readProfile(storage.current), new Date()), canSave: storage.current !== null });
    },
    update(change) {
      const { profile, canSave } = latest.current;
      const now = new Date();
      const before = withStreakToday(readProfile(canSave ? storage.current : null, profile), now);
      const next = countPractice(before, change(before), now);
      commit({ profile: next, canSave: saveProfile(storage.current, next) });
    },
  };
}
