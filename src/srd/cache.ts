// SRD data barely changes. What has been loaded is shared in memory and saved in
// localStorage, so it is used at once on the next load, offline included, and
// refreshed behind it at most once per load.

// Change the version when a saved value's shape changes.
const PREFIX = 'srd:v4:';

const memory = new Map<string, Promise<unknown>>();

function read<T>(key: string): T | null {
  try {
    const saved = localStorage.getItem(PREFIX + key);
    return saved === null ? null : (JSON.parse(saved) as T);
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Storage is full or blocked: memory alone holds the value.
  }
}

/** The value for `key`, loading it only when neither cache has it. */
export function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const held = memory.get(key);
  if (held) return held as Promise<T>;

  const fetched = () =>
    load().then((value) => {
      write(key, value);
      return value;
    });

  const saved = read<T>(key);
  if (saved !== null) {
    const value = Promise.resolve(saved);
    memory.set(key, value);
    fetched().then(
      (fresh) => memory.set(key, Promise.resolve(fresh)),
      // Offline, or the API is down: the saved value stands.
      () => {},
    );
    return value;
  }

  // Callers share the one request. A failed one is dropped, to be tried again.
  const request = fetched().catch((error) => {
    memory.delete(key);
    throw error;
  });
  memory.set(key, request);
  return request;
}

/** Forgets what is held in memory, as a reload would. */
export function clearMemoryCache() {
  memory.clear();
}
