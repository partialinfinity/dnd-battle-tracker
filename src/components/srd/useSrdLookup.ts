import { useContext, useEffect, useEffectEvent, useState } from 'react';
import SrdContext from './SrdContext';

/** What came of looking something up in the SRD. */
export type SrdLookup<T> =
  /** Nothing to look up, or this device doesn't read the SRD. */
  | { status: 'none'; value: null }
  | { status: 'loading'; value: null }
  /** The lookup failed: it is tried again on the next mount, or when the key comes back. */
  | { status: 'unavailable'; value: null }
  | { status: 'ready'; value: T };

const NONE = { status: 'none', value: null } as const;
const LOADING = { status: 'loading', value: null } as const;
const UNAVAILABLE = { status: 'unavailable', value: null } as const;

/**
 * Looks `key` up in the SRD, and again whenever the key changes: only what the
 * current key found is ever returned, however late an earlier answer comes.
 * With no key there is nothing to look up. `src/srd` caches the answers.
 */
export default function useSrdLookup<T>(
  key: string | null | undefined,
  lookUp: (key: string) => Promise<T>,
): SrdLookup<T> {
  const loadsSrd = useContext(SrdContext);
  const wanted = loadsSrd && key ? key : null;
  const [found, setFound] = useState<{ key: string; lookup: SrdLookup<T> } | null>(null);
  const start = useEffectEvent(lookUp);

  useEffect(() => {
    if (wanted === null) return undefined;
    let current = true;
    const settle = (lookup: SrdLookup<T>) => current && setFound({ key: wanted, lookup });
    start(wanted).then(
      (value) => settle({ status: 'ready', value }),
      () => settle(UNAVAILABLE),
    );
    return () => {
      current = false;
    };
  }, [wanted]);

  if (wanted === null) return NONE;
  return found?.key === wanted ? found.lookup : LOADING;
}
