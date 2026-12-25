import { useEffect, useState } from 'preact/hooks';

export function later<T>(load: () => Promise<T>) {
  let loaded: T | undefined;
  let pending: Promise<T> | undefined;

  function start(): Promise<T> {
    pending ??= load().then(
      (module) => (loaded = module),
      (error: unknown) => {
        pending = undefined;
        throw error;
      },
    );
    return pending;
  }

  function useModule(isNeeded: boolean, onFail: (error: unknown) => void): T | undefined {
    const [, setModule] = useState(loaded);
    useEffect(() => {
      if (!isNeeded || loaded) return;
      let isHere = true;
      start().then(
        (module) => isHere && setModule(module),
        (error: unknown) => isHere && onFail(error),
      );
      return () => {
        isHere = false;
      };
    }, [isNeeded]);
    return loaded;
  }

  return { start, useModule };
}
