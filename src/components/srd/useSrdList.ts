import { useContext, useEffect, useState } from 'react';
import SrdContext from './SrdContext';

/**
 * An SRD list, loaded on mount, on a device that reads the SRD. One that
 * failed to load is tried again each time a search starts or ends, and never
 * on a timer. `load` must be the same function on every render.
 */
export default function useSrdList<T>(load: () => Promise<T[]>, searching: boolean) {
  const loadsSrd = useContext(SrdContext);
  const [items, setItems] = useState<T[] | null>(null);
  const [failed, setFailed] = useState(false);
  const loaded = items !== null;

  useEffect(() => {
    if (!loadsSrd || loaded) return undefined;
    let stale = false;
    load().then(
      (list) => !stale && setItems(list),
      () => !stale && setFailed(true),
    );
    return () => {
      stale = true;
    };
  }, [load, loadsSrd, loaded, searching]);

  return { items, failed: failed && !loaded, loading: loadsSrd && !loaded && !failed };
}
