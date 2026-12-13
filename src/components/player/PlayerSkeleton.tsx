import { useEffect, useState } from 'react';

/** Skeletons wait this long, so a quick connection never flashes them. */
export const SKELETON_DELAY = 300;

/** While a Player Session connects: shimmering stand-ins for the cards. The notice bar says why. */
export default function PlayerSkeleton({ cards = 4 }: { cards?: number }) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setShown(true), SKELETON_DELAY);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="player-skeleton" aria-hidden="true">
      {shown &&
        Array.from({ length: cards }, (_, i) => (
          <div
            key={i}
            className="player-skeleton--card"
            data-testid="skeleton-card"
            style={{ animationDelay: `${i * 120}ms` }}
          />
        ))}
    </div>
  );
}
