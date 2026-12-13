import { useEffect, useState } from 'react';

/** Skeletons wait this long, so a quick connection never flashes them. */
export const SKELETON_DELAY = 300;

/** While a Player Session connects: shimmering stand-ins for the cards. */
export default function PlayerSkeleton({ cards = 4 }: { cards?: number }) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setShown(true), SKELETON_DELAY);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="player-skeleton" role="status">
      <span className="visually-hidden">Joining the battle…</span>
      {shown &&
        Array.from({ length: cards }, (_, i) => (
          <div
            key={i}
            className="player-skeleton--card"
            data-testid="skeleton-card"
            aria-hidden="true"
            style={{ animationDelay: `${i * 120}ms` }}
          />
        ))}
    </div>
  );
}
