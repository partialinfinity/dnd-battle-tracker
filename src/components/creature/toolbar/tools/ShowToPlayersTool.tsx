import { Eye, EyeOff } from 'lucide-react';
import { iconProps } from '../../../glyphs/iconProps';
import type { Creature } from '../../../../domain/types';
import type { CreatureManagement } from '../../../app/creatureManagement';

function ShowToPlayersTool({
  creature,
  showCreature,
  hideCreature,
  active,
}: { creature: Creature; active: boolean } & Pick<
  CreatureManagement,
  'showCreature' | 'hideCreature'
>) {
  const { shownToPlayers, name, id } = creature;
  const disabled = active && shownToPlayers;

  const text = shownToPlayers ? 'Shown to Players' : 'Hidden from Players';
  const buttonAriaLabel = `${name} ${shownToPlayers ? 'shown to' : 'hidden from'} Players`;
  const ariaPressed = shownToPlayers ? 'true' : 'false';
  const ariaDisabled = disabled ? 'true' : 'false';
  const onClick = () => {
    if (disabled) return null;
    return shownToPlayers ? hideCreature(id) : showCreature(id);
  };
  const toolbarClass = 'creature-toolbar';
  const buttonClass = `${toolbarClass}-button`;
  const textButtonClass = `${buttonClass} ${buttonClass}__text`;
  const mediumButtonClass = `${buttonClass}__medium`;

  return (
    <button
      aria-label={buttonAriaLabel}
      aria-pressed={ariaPressed}
      aria-disabled={ariaDisabled}
      className={`${textButtonClass} ${mediumButtonClass}`}
      onClick={onClick}
      type="button"
    >
      {shownToPlayers ? <Eye {...iconProps} /> : <EyeOff {...iconProps} />}
      {text}
    </button>
  );
}

export default ShowToPlayersTool;
