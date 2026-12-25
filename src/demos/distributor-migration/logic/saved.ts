import type { Run } from './run';
import type { Store } from './types';

export interface Saved {
  readonly run: Run;
  readonly stores: Store[];
}

const KEY = 'distributor-migration';
const VERSION = 1;

export function save({ run, stores }: Saved) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ version: VERSION, run, stores }));
    return true;
  } catch (error) {
    clearSaved();
    console.warn('The import can go on, but a reload will not find it again.', error);
    return false;
  }
}

export function loadSaved(): Saved | undefined {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    return saved?.version === VERSION ? { run: saved.run, stores: saved.stores } : undefined;
  } catch (error) {
    console.warn('No saved import can be read, so the demo starts over.', error);
    return undefined;
  }
}

export function clearSaved() {
  try {
    sessionStorage.removeItem(KEY);
  } catch (error) {
    console.warn('The saved import could not be cleared.', error);
  }
}
