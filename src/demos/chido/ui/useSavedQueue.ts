import { useRef, useState } from 'preact/hooks';
import { EMPTY_STATE, STORAGE_KEY, readState, safeStorage, saveState, type SavedState } from '../lib/storage.ts';

interface Shown {
  saved: SavedState;
  canSave: boolean;
  clearCount: number;
}

export interface SavedQueue extends Shown {
  open(): void;
  current(): SavedState;
  update(change: (current: SavedState) => SavedState): { before: SavedState; after: SavedState };
  clear(): void;
  clears(): number;
}

export function useSavedQueue(): SavedQueue {
  const [shown, setShown] = useState<Shown>({ saved: EMPTY_STATE, canSave: true, clearCount: 0 });
  const latest = useRef(shown);
  const storage = useRef<Storage | null>(null);
  const commit = (next: Shown) => {
    latest.current = next;
    setShown(next);
  };

  const readCurrent = () => {
    const { saved, canSave } = latest.current;
    return readState(canSave ? storage.current : null, saved);
  };

  return {
    ...shown,
    open() {
      storage.current = safeStorage();
      commit({ ...latest.current, saved: readState(storage.current, EMPTY_STATE), canSave: storage.current !== null });
    },
    current: readCurrent,
    update(change) {
      const before = readCurrent();
      const after = change(before);
      commit({ ...latest.current, saved: after, canSave: saveState(storage.current, after) });
      return { before, after };
    },
    clear() {
      storage.current?.removeItem(STORAGE_KEY);
      commit({ ...latest.current, saved: EMPTY_STATE, clearCount: latest.current.clearCount + 1 });
    },
    clears: () => latest.current.clearCount,
  };
}
