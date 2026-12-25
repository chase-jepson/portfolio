export interface MemoryStorageOptions {
  throwOnSet?: 'QuotaExceededError';
}

export function memoryStorage(options: MemoryStorageOptions = {}): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key) => map.get(key) ?? null,
    key: (index) => [...map.keys()][index] ?? null,
    removeItem: (key) => {
      map.delete(key);
    },
    setItem: (key, value) => {
      if (options.throwOnSet) throw new DOMException('The quota has been exceeded.', options.throwOnSet);
      map.set(key, value);
    },
  };
}
