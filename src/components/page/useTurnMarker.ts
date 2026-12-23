import { useLayoutEffect, useRef } from 'react';
import { prefersReducedMotion } from './prefersReducedMotion';

/**
 * Keeps the active marker level with the Active Creature's banner. When the
 * turn moves on (`turnKey` changes) it travels there; under reduced motion it
 * jumps and fades in. Put `listRef` on the list, around the marker and the
 * banner, and `markerRef` on the marker, there only while a turn is shown.
 */
export default function useTurnMarker(turnKey: string) {
  const listRef = useRef<HTMLDivElement>(null);
  const markerRef = useRef<HTMLSpanElement>(null);
  const placedTurn = useRef<string | null>(null);

  // After every render: any change to a card can move the banner.
  useLayoutEffect(() => {
    const marker = markerRef.current;
    const list = listRef.current;
    if (!marker || !list) {
      placedTurn.current = null;
      return undefined;
    }
    const place = (instant: boolean) => {
      const banner = list.querySelector<HTMLElement>('.turn-banner');
      // An unselected Active Creature, while some are selected, has no banner.
      marker.hidden = !banner;
      if (!banner) return;
      const bannerBox = banner.getBoundingClientRect();
      const y = bannerBox.top + bannerBox.height / 2 - list.getBoundingClientRect().top;
      if (instant) marker.style.transition = 'none';
      marker.style.transform = `translateY(${y}px)`;
      if (instant) {
        // Commit the jump before the transition comes back.
        void marker.offsetHeight;
        marker.style.transition = '';
      }
    };
    const firstPlacement = placedTurn.current === null;
    const turnChanged = placedTurn.current !== turnKey;
    const reduced = prefersReducedMotion();
    place(firstPlacement || reduced);
    if (turnChanged && !firstPlacement && reduced) {
      marker.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' });
    }
    placedTurn.current = turnKey;

    if (typeof ResizeObserver !== 'function') return undefined;
    const observer = new ResizeObserver(() => place(prefersReducedMotion()));
    observer.observe(list);
    return () => observer.disconnect();
  });

  return { listRef, markerRef };
}
