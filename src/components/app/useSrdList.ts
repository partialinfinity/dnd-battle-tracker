import { useEffect, useState } from 'react';

/**
 * An SRD list, loaded on mount. One that failed to load is tried again each time
 * a search starts or ends, and never on a timer. `load` is null on a device that
 * loads no SRD, and must otherwise be the same function on every render.
 */
export default function useSrdList<T>(load: (() => Promise<T[]>) | null, searching: boolean) {
  const [items, setItems] = useState<T[] | null>(null);
  const [failed, setFailed] = useState(false);
  const loaded = items !== null;

  useEffect(() => {
    if (!load || loaded) return undefined;
    let stale = false;
    load().then(
      (list) => !stale && setItems(list),
      () => !stale && setFailed(true),
    );
    return () => {
      stale = true;
    };
  }, [load, loaded, searching]);

  return { items, failed: failed && !loaded, loading: !!load && !loaded && !failed };
}
