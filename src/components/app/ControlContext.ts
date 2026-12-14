import { createContext } from 'react';
import type { RosterPlayer } from '../../sharing/roster';
import type { PlayerId } from '../../sharing/playerIdentity';
import type { ReleasedControl } from '../../domain/types';

/** Granting and revoking Control, while the Battle is shared (ADR 0004). */
export type ControlManagement = {
  /** Controllers first, then the rest of the Players heard from. */
  players: RosterPlayer[];
  /** How many Creatures a Player Controls. */
  controlledCount: (playerId: PlayerId) => number;
  /** Grants a Player Control of a Creature, moving it from anyone else. */
  grant: (creatureId: number, playerId: PlayerId) => void;
  revoke: (creatureId: number) => void;
  /** Who released Control this turn, by Creature id. */
  releases: Readonly<Record<number, ReleasedControl>>;
  /** Control goes straight back to the Player who released it. */
  giveBack: (creatureId: number) => void;
  dismissRelease: (creatureId: number) => void;
};

/** Null while the Battle isn't shared: there's no one to grant Control to. */
const ControlContext = createContext<ControlManagement | null>(null);

export default ControlContext;
