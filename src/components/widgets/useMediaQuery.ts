import { useSyncExternalStore } from 'react';

/** The phone layout's breakpoint, as the stylesheets have it. */
export const PHONE_QUERY = '(max-width: 620px)';

const supported = () => typeof window.matchMedia === 'function';

/** Whether a media query matches now, following it as it changes. */
export default function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      if (!supported()) return () => {};
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => supported() && window.matchMedia(query).matches,
    () => false,
  );
}
