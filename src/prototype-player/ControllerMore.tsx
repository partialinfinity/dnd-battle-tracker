// PROTOTYPE (throwaway, branch prototype/player-control): variant A's More
// menu on a Controlled Creature. Nothing Battle-wide: no Alias, Lock, Shown
// to Players, HP shown, or Remove. Only Release Control, confirmed in place.
import { createContext, useContext, useState } from 'react';
import { Hand } from 'lucide-react';
import type { Creature } from '../domain/types';

export const ControllerContext = createContext<{
  release: (id: number) => void;
  away: boolean;
} | null>(null);

export function useController() {
  return useContext(ControllerContext);
}

export function ControllerMoreMenu({ creature }: { creature: Creature }) {
  const ctx = useController()!;
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="creature-toolbar--grid creature-toolbar--entrance pc-more">
      {!creature.shownToPlayers && (
        <p className="pc-hint">Hidden from other Players: only you and the Dungeon Master see it.</p>
      )}
      {creature.shownToPlayers && !creature.hitPointsShownToPlayers && (
        <p className="pc-hint">Its HP is hidden from other Players.</p>
      )}
      {confirming ? (
        <div className="pc-confirm" role="alertdialog" aria-label="Release Control?">
          <p>
            <b>Release Control of {creature.name}?</b> You can&apos;t take it back: only the
            Dungeon Master can give it to you again.
          </p>
          <div className="pc-row">
            <button
              type="button"
              className="pc-btn pc-btn__danger"
              disabled={ctx.away}
              onClick={() => ctx.release(creature.id)}
            >
              Release Control
            </button>
            <button type="button" className="pc-btn" onClick={() => setConfirming(false)}>
              Keep it
            </button>
          </div>
          {ctx.away && <p className="pc-hint">The Dungeon Master is away: try again when they’re back.</p>}
        </div>
      ) : (
        <button type="button" className="pc-btn" onClick={() => setConfirming(true)}>
          <Hand size={16} aria-hidden="true" /> Release Control…
        </button>
      )}
    </div>
  );
}
