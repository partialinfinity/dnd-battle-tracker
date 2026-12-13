import { EyeOff, Gamepad2 } from 'lucide-react';
import { iconProps } from '../glyphs/iconProps';
import type { DisplayedCreature } from '../../domain/types';

/**
 * The ribbon on a Creature the Player Controls: Yours, and what other Players
 * can't see of it.
 */
export default function ControlRibbon({ creature }: { creature: DisplayedCreature }) {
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
    </div>
  );
}
