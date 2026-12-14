import { EyeOff, Gamepad2, Pause, Send } from 'lucide-react';
import { AWAY } from './controllerMode';
import { iconProps } from '../glyphs/iconProps';
import type { DisplayedCreature } from '../../domain/types';

/**
 * The ribbon on a Creature the Player Controls: Yours, what other Players
 * can't see of it, and what is on its way to the Dungeon Master, or that
 * nothing can be while they're away.
 */
export default function ControlRibbon({
  creature,
  pending,
  away = false,
}: {
  creature: DisplayedCreature;
  /** What was sent and not yet seen applied: "HP", "AC". */
  pending?: readonly string[];
  /** The Dungeon Master is away or Suspended. */
  away?: boolean;
}) {
  const { shownToPlayers, hitPointsShownToPlayers } = creature;
  return (
    <div className="control-ribbon">
      <span className="control-ribbon--yours">
        <Gamepad2 {...iconProps} size={14} />
        Yours
      </span>
      {!shownToPlayers && (
        <span className="control-ribbon--tag">
          <EyeOff {...iconProps} size={12} />
          Hidden from others
        </span>
      )}
      {shownToPlayers && !hitPointsShownToPlayers && (
        <span className="control-ribbon--tag">
          <EyeOff {...iconProps} size={12} />
          HP hidden from others
        </span>
      )}
      {pending && pending.length > 0 && !away && (
        <span className="control-ribbon--status">
          <Send {...iconProps} size={12} />
          Sending {pending.join(', ')}…
        </span>
      )}
      {away && (
        <span className="control-ribbon--status control-ribbon--status__away">
          <Pause {...iconProps} size={12} />
          {AWAY}
        </span>
      )}
    </div>
  );
}
