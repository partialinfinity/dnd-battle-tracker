// SRD data barely changes. What has been loaded is shared in memory and saved in
// localStorage, so it is used at once on the next load, offline included, and
// refreshed behind it at most once per load.
//
// Whatever is read back passes its schema first (ADR 0009): a saved value
// that doesn't is deleted, so it is fetched again. Nothing is written that
// wouldn't pass.

import * as v from 'valibot';

// Change the version when a saved value's shape changes.
const PREFIX = 'srd:v7:';

const memory = new Map<string, Promise<unknown>>();

function forget(key: string) {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    // Storage is blocked: there is nothing to forget.
  }
}

function read<S extends v.GenericSchema>(key: string, schema: S): v.InferOutput<S> | null {
  let saved: string | null;
  try {
    saved = localStorage.getItem(PREFIX + key);
  } catch {
    return null;
  }
  if (saved === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(saved);
  } catch {
    parsed = undefined;
  }
  const checked = v.safeParse(schema, parsed);
  if (checked.success) return checked.output;
  forget(key);
  return null;
}

function write(key: string, schema: v.GenericSchema, value: unknown) {
  if (!v.is(schema, value)) return;
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Storage is full or blocked: memory alone holds the value.
  }
}

/** The value for `key`, as `schema` checks it, loading it only when neither cache has it. */
export function cached<S extends v.GenericSchema>(
  key: string,
  schema: S,
  load: () => Promise<v.InferOutput<S>>,
): Promise<v.InferOutput<S>> {
  type T = v.InferOutput<S>;
  const held = memory.get(key);
  if (held) return held as Promise<T>;

  const fetched = () =>
    load().then((value) => {
      write(key, schema, value);
      return value;
    });

  const saved = read(key, schema);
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
