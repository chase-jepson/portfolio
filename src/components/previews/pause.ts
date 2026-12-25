const KEY = 'previews-paused';

function isRemembered(): boolean {
  try {
    return sessionStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}

function remember(isPaused: boolean) {
  try {
    if (isPaused) sessionStorage.setItem(KEY, '1');
    else sessionStorage.removeItem(KEY);
  } catch {
  }
}

export function onPause(change: (isPaused: boolean) => void): void {
  const button = document.querySelector<HTMLButtonElement>('.pause')!;
  const word = button.querySelector('.pause-word')!;
  const isPausedNow = () => word.textContent === 'Play';
  const set = (isPaused: boolean) => {
    if (isPaused === isPausedNow()) return;
    word.textContent = isPaused ? 'Play' : 'Pause';
    change(isPaused);
  };
  button.addEventListener('click', () => {
    remember(!isPausedNow());
    set(!isPausedNow());
  });
  window.addEventListener('pageshow', ({ persisted }) => {
    if (persisted) set(isRemembered());
  });
  set(isRemembered());
}
