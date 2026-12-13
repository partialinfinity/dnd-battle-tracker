import { Eye, EyeOff } from 'lucide-react';
import { iconProps } from '../../../glyphs/iconProps';
import type { Creature } from '../../../../domain/types';
import type { CreatureManagement } from '../../../app/creatureManagement';

function CreatureSharer({
  creature,
  shareCreature,
  unshareCreature,
  active,
}: { creature: Creature; active: boolean } & Pick<
  CreatureManagement,
  'shareCreature' | 'unshareCreature'
>) {
  const { shared, name, id } = creature;
  const disabled = active && shared;

  const text = shared ? 'Shown to Players' : 'Hidden from Players';
  const buttonAriaLabel = `${name} ${shared ? 'shown to' : 'hidden from'} Players`;
  const ariaPressed = shared ? 'true' : 'false';
  const ariaDisabled = disabled ? 'true' : 'false';
  const onClick = () => {
    if (disabled) return null;
    return shared ? unshareCreature(id) : shareCreature(id);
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
      {shared ? <Eye {...iconProps} /> : <EyeOff {...iconProps} />}
      {text}
    </button>
  );
}

export default CreatureSharer;
